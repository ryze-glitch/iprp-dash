import { ICON_PNG_B64, THUMB_PNG_B64 } from "./immagini.js";
import { CRON_PROVA, sincronizzaProva } from "./prova.js";

const CONFIG = {
  GIORNI_OBBLIGATORI: 5,     
  ORE_OBBLIGATORIE: 5,       
  GIORNI_SCADENZA: 15,       
  AGGIORNA_SEMPRE: true,     
  VERSIONE_LAYOUT: 15,        
  RIPUBBLICA_SE_NUOVO_TAG: true, 
  COLORE: 4829944,           
  COLORE_SCADUTO: 0xe74c3c,  
  COLORE_PROMOSSO: 0x2ecc71, 
  RUOLO_LICENZIAMENTI: "1092475755746828318", 
  FIRMA: "Sistema di Gestione Scuola Allievi Agenti  |  by Ryze", 
  AUTHOR_ICON_URL: "https://i.imgur.com/6UB4lHp.png", 
  DURATA_AVVISO_ORE: 12,     
  TIMEZONE: "Europe/Rome",
  MAX_CHIAMATE_DISCORD: 45,  
  KV_KEY: "allievi-messaggi",
  KV_META: "allievi-meta",
  DISTANZA_POST_MIN: 8,      
};

const COLONNE = {
  nome: ["NOME E COGNOME"],
  matricola: ["MATRICOLA"],
  dataIngresso: ["DATA DI INGRESSO"],
  ore: ["ORE DI PATTUGLIAMENTO"],
  corso: ["CORSO DI FORMAZIONE"],
  esame: ["ESAME FINALE SCUOLA ALLIEVI", "ESAME FINALE"], 
  discordId: ["DISCORD ID", "ID DISCORD"],                
};
const BLANK = "⠀"; 
const FATTO = "eliminato"; 

export default {
  async scheduled(event, env, ctx) {
    // Agenti in Prova: orario e limiti propri, così un loro errore non tocca gli allievi
    if (event.cron === CRON_PROVA) {
      ctx.waitUntil(sincronizzaProva(env, event.scheduledTime).then((r) => console.log(JSON.stringify(r))));
      return;
    }
    ctx.waitUntil(sincronizza(env).then((r) => console.log(JSON.stringify(r))));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/run") {
      if (env.RUN_TOKEN && url.searchParams.get("token") !== env.RUN_TOKEN) {
        return new Response("Non autorizzato", { status: 401 });
      }
      return Response.json(await sincronizza(env));
    }
    return new Response("Worker Allievi attivo.");
  },
};

export async function sincronizza(env) {
  const webhook = (env.DISCORD_WEBHOOK || "").replace(/\/+$/, "");
  if (!webhook) throw new Error("DISCORD_WEBHOOK non impostato");

  const righe = await leggiFoglio(env.SHEET_ID, env.SHEET_GID ?? "0");
  const col = trovaColonne(righe.shift() || []);
  if (col.nome < 0 || col.matricola < 0) throw new Error("Colonne NOME E COGNOME / MATRICOLA non trovate");

  const stato = (await env.ALLIEVI_KV.get(CONFIG.KV_KEY, "json")) || {};
  const report = { inviati: 0, aggiornati: 0, invariati: 0, rinviati: 0, tagNonTrovati: [], errori: [] };

  let db = null;
  try {
    db = caricaDbDiscord(await leggiFoglio(env.SHEET_ID, env.LISTA_GID ?? "1756401659"));
  } catch (e) {
    report.errori.push(`Lista_Matricole non leggibile: ${e.message}`);
  }

  const allievi = [];
  const viste = new Set();
  for (const r of righe) {
    const a = leggiAllievo(r, col);
    if (!a || viste.has(a.matricola)) continue;
    viste.add(a.matricola);
    if (!a.discordId) {
      a.discordId = db ? cercaDiscordId(db, a.nome, a.matricola) : (stato[a.matricola]?.did || "");
      if (!a.discordId && db) report.tagNonTrovati.push(`${a.nome} (${a.matricola})`);
    }
    allievi.push(a);
  }

  const perDid = new Map();
  for (const [k, v] of Object.entries(stato)) if (v.did && !perDid.has(v.did)) perDid.set(v.did, k);
  const didNelFoglio = new Set(allievi.map((a) => a.discordId).filter(Boolean));
  const usate = new Set();
  const lavori = [];
  for (const a of allievi) {
    let chiave = null;
    const kDid = a.discordId ? perDid.get(a.discordId) : null;
    if (kDid && !usate.has(kDid)) chiave = kDid;
    else {
      const s0 = stato[a.matricola];
      const diAltri = s0 && s0.did && s0.did !== a.discordId && didNelFoglio.has(s0.did);
      if (s0 && !usate.has(a.matricola) && !diAltri) chiave = a.matricola;
    }
    if (chiave) usate.add(chiave);
    const dati = calcolaRequisiti(a);
    const fp = await sha1(JSON.stringify([CONFIG.VERSIONE_LAYOUT, dati]));
    lavori.push({ a, dati, fp, s: chiave ? stato[chiave] : null });
  }

  const nuovoStato = {};
  let chiamate = 0;

  const orfani = Object.keys(stato).filter((k) => !usate.has(k));
  const cancellaOrfani = allievi.length > 0 && orfani.length <= Math.max(3, Math.floor(allievi.length / 2));
  for (const k of orfani) {
    if (!cancellaOrfani || chiamate >= CONFIG.MAX_CHIAMATE_DISCORD) { nuovoStato[k] = stato[k]; continue; }
    if (stato[k].lic && stato[k].lic !== FATTO) { await conRetry(() => fetch(`${webhook}/messages/${stato[k].lic}`, { method: "DELETE" })); chiamate++; }
    const res = await conRetry(() => fetch(`${webhook}/messages/${stato[k].id}`, { method: "DELETE" }));
    chiamate++;
    if (res.ok || res.status === 404) report.eliminati = (report.eliminati || 0) + 1;
    else { nuovoStato[k] = stato[k]; report.errori.push(`elimina ${k}: HTTP ${res.status}`); }
  }
  if (orfani.length && !cancellaOrfani) report.errori.push(`${orfani.length} messaggi orfani non cancellati (limite di sicurezza)`);

  const meta = (await env.ALLIEVI_KV.get(CONFIG.KV_META, "json")) || {};
  let metaCambiato = false;
  const daPubblicare = lavori.filter((l) => !l.s || !l.s.id).length;
  if (daPubblicare >= 2 && !meta.inCoda) { meta.inCoda = true; metaCambiato = true; }
  if (daPubblicare === 0 && meta.inCoda) { meta.inCoda = false; metaCambiato = true; }
  const puoPubblicare = () => !meta.inCoda || !meta.ultimoPost || Date.now() - meta.ultimoPost >= CONFIG.DISTANZA_POST_MIN * 60000;
  const segnaPost = () => { meta.ultimoPost = Date.now(); metaCambiato = true; };
  const numMat = (m) => parseInt(String(m).replace(/\D/g, ""), 10) || 0;
  const fatti = [];
  lavori.sort((x, y) => numMat(x.a.matricola) - numMat(y.a.matricola) || x.a.matricola.localeCompare(y.a.matricola));
  for (const { a, dati, fp, s } of lavori) {
    if (s && s.id && !CONFIG.AGGIORNA_SEMPRE && s.fp === fp) { report.invariati++; nuovoStato[a.matricola] = s; continue; }
    if (chiamate >= CONFIG.MAX_CHIAMATE_DISCORD) { report.rinviati++; if (s) nuovoStato[a.matricola] = s; continue; }
    try {
      let res = null;
      let idEsistente = s && s.id;
      let didSalvato = dati.discordId || "";
      if (idEsistente && CONFIG.RIPUBBLICA_SE_NUOVO_TAG && dati.discordId && s.did !== dati.discordId) {
        if (puoPubblicare()) {
          await conRetry(() => fetch(`${webhook}/messages/${idEsistente}`, { method: "DELETE" }));
          chiamate++;
          idEsistente = null;
        } else didSalvato = s.did || ""; 
      }
      if (idEsistente) {
        res = await discordJson("PATCH", `${webhook}/messages/${idEsistente}`, creaMessaggio(dati, false));
        chiamate++;
        if (res.status === 404) res = null; 
      }
      if (!res) {
        if (!puoPubblicare()) {
          report.inAttesa = (report.inAttesa || 0) + 1;
          if (s) nuovoStato[a.matricola] = s;
          continue;
        }
        res = await discordConImmagini(`${webhook}?wait=true`, creaMessaggio(dati, true));
        chiamate++;
        if (res.ok) segnaPost();
      }
      if (!res.ok) {
        report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`);
        if (s) nuovoStato[a.matricola] = s;
        continue;
      }
      const msg = await res.json();
      if (idEsistente === msg.id) report.aggiornati++; else report.inviati++;
      nuovoStato[a.matricola] = { id: msg.id, fp, ts: Date.now(), did: didSalvato, ch: msg.channel_id };
      if (s && s.lic) Object.assign(nuovoStato[a.matricola], { lic: s.lic, licCard: s.licCard, licFine: s.licFine });
      fatti.push({ k: a.matricola, dati });
    } catch (e) {
      report.errori.push(`${a.matricola}: ${e.message}`);
      if (s) nuovoStato[a.matricola] = s;
    }
  }

  let guildId = null;
  for (const { k, dati } of fatti) {
    const e = nuovoStato[k];
    const daLicenziare = !dati.esame && dati.scadenzaTs && Date.now() >= dati.scadenzaTs * 1000;
    if (chiamate >= CONFIG.MAX_CHIAMATE_DISCORD) break;
    try {
      const attivo = e.lic && e.lic !== FATTO;
      if (!daLicenziare && e.lic) {
        if (attivo) { await conRetry(() => fetch(`${webhook}/messages/${e.lic}`, { method: "DELETE" })); chiamate++; report.avvisiRimossi = (report.avvisiRimossi || 0) + 1; }
        delete e.lic; delete e.licCard; delete e.licFine;
      } else if (attivo && Date.now() >= e.licFine) {
        await conRetry(() => fetch(`${webhook}/messages/${e.lic}`, { method: "DELETE" }));
        chiamate++;
        e.lic = FATTO; delete e.licCard;
        report.avvisiScaduti = (report.avvisiScaduti || 0) + 1;
      } else if (attivo && e.licCard !== e.id) {
        if (!guildId) { guildId = (await (await fetch(webhook)).json()).guild_id; chiamate++; }
        const link = `https://discord.com/channels/${guildId}/${e.ch}/${e.id}`;
        const r = await discordJson("PATCH", `${webhook}/messages/${e.lic}`, creaAvvisoLicenziamento(dati, link, e.licFine));
        chiamate++;
        if (r.ok) e.licCard = e.id;
        else if (r.status === 404) { e.lic = FATTO; delete e.licCard; }
      }
      if (daLicenziare && !e.lic) {
        if (!guildId) { guildId = (await (await fetch(webhook)).json()).guild_id; chiamate++; }
        const link = `https://discord.com/channels/${guildId}/${e.ch}/${e.id}`;
        const fine = Date.now() + CONFIG.DURATA_AVVISO_ORE * 3600 * 1000;
        const res = await discordJson("POST", `${webhook}?wait=true`, creaAvvisoLicenziamento(dati, link, fine));
        chiamate++;
        if (res.ok) {
          e.lic = (await res.json()).id; e.licCard = e.id; e.licFine = fine;
          report.avvisiInviati = (report.avvisiInviati || 0) + 1;
        } else report.errori.push(`avviso ${k}: HTTP ${res.status} ${await res.text()}`);
      }
    } catch (err) {
      report.errori.push(`avviso ${k}: ${err.message}`);
    }
  }

  if (metaCambiato) await env.ALLIEVI_KV.put(CONFIG.KV_META, JSON.stringify(meta));

  const firma = (st) => JSON.stringify(Object.keys(st).sort().map((k) => [k, st[k].id, st[k].did || "", st[k].lic || ""]));
  if (firma(nuovoStato) !== firma(stato)) {
    await env.ALLIEVI_KV.put(CONFIG.KV_KEY, JSON.stringify(nuovoStato));
  }
  return report;
}

function normNome(s) {
  return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}
function normMatricola(s) {
  return String(s || "").toUpperCase().replace(/\s+/g, "");
}

export function caricaDbDiscord(righe) {
  const h = (righe.shift() || []).map((x) => String(x).trim().toUpperCase());
  const cNome = h.findIndex((x) => x === "NOMINATIVO" || x === "NOME E COGNOME");
  const cMat = h.findIndex((x) => x === "MATRICOLE" || x === "MATRICOLA");
  const cId = h.findIndex((x) => x === "ID DISCORD" || x === "DISCORD ID");
  if (cNome < 0 || cId < 0) throw new Error("colonne NOMINATIVO / ID DISCORD non trovate");
  const voci = [];
  for (const r of righe) {
    const id = String(r[cId] || "").replace(/\D/g, "");
    const nome = normNome(r[cNome]);
    if (id.length >= 17 && nome) voci.push({ nome, matricola: cMat >= 0 ? normMatricola(r[cMat]) : "", id });
  }
  return voci;
}

export function cercaDiscordId(db, nome, matricola) {
  const n = normNome(nome), m = normMatricola(matricola);
  let candidati = db.filter((v) => v.nome === n);
  if (!candidati.length) {
    const soglia = n.length >= 12 ? 2 : 1;
    candidati = db.filter((v) => levenshtein(v.nome, n) <= soglia);
  }
  if (candidati.length > 1) candidati = candidati.filter((v) => v.matricola === m);
  return candidati.length === 1 ? candidati[0].id : "";
}

function levenshtein(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 99;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function creaAvvisoLicenziamento(d, link, fineMs) {
  const ruolo = CONFIG.RUOLO_LICENZIAMENTI;
  return {
    content: [
      `<@&${ruolo}>`,
      `**${d.matricola} (${d.nome}) __NON HA SVOLTO__ l'Esame Finale entro i ${CONFIG.GIORNI_SCADENZA} Giorni Fissati dalla Scuola Allievi Agenti. Si Richiede di __CONGEDARE__ il Seguente Operatore.**`,
      "",
      `> **Il Seguente Messaggio si Elimina Tra: <t:${Math.floor(fineMs / 1000)}:R>**`,
      `-# **${CONFIG.FIRMA}**`,
    ].join("\n"),
    allowed_mentions: { roles: [ruolo] }, 
  };
}

function creaMessaggio(d, nuovo) {
  const V = "🟢", R = "🔴", SI = "✅", NO = "❌";
  const menzione = d.discordId ? ` | <@${d.discordId}>` : "";
  const adesso = Math.floor(Date.now() / 1000);
  const tempo = d.scadenzaTs ? `<t:${d.scadenzaTs}:R>` : "—";

  const descrizione = [
    `- ${d.nome}${menzione}`,
    `- Data Entrata: **${d.dataIngresso}**`,
    `- Ore di Squadra Volante: **${d.oreTesto}**`,
    `- 1° Corso di Formazione: ${d.corso ? V : R}`,
    `- Esame Finale Scuola Allievi: ${d.esame ? SI : NO}`,
    BLANK,
    `> -# **Ultimo Aggiornamento: <t:${adesso}:R>**`,
    `> -# **Tempo Rimanente per Svolgere i Requisiti: ${tempo}**`,
    BLANK,
  ].join("\n");

  const footer = [
    "Requisiti Esame Finale Scuola Allievi:",
    `- 📅 Giorni Obbligatori: ${d.okGiorni ? V : R}`,
    `- 🕐 Ore Obbligatorie:   ${d.okOre ? V : R}`,
    `- 🏫 Corsi Obbligatori:  ${d.okCorso ? V : R}`,
    `- 🎓 Accesso all'Esame Finale Scuola Allievi: ${d.accessoEsame ? V : R}`,
  ].join("\n");

  const msg = {
    content: d.discordId ? `<@${d.discordId}>` : "",
    embeds: [{
      author: { name: CONFIG.FIRMA, icon_url: CONFIG.AUTHOR_ICON_URL },
      title: `${d.nome}  |  ${d.matricola}`,
      description: descrizione,
      color: d.esame ? CONFIG.COLORE_PROMOSSO : (d.scadenzaTs && adesso >= d.scadenzaTs ? CONFIG.COLORE_SCADUTO : CONFIG.COLORE),
      thumbnail: { url: "attachment://thumb.png" },
      footer: { text: footer },
    }],
    allowed_mentions: nuovo && d.discordId ? { users: [d.discordId] } : { parse: [] },
  };
  return msg;
}

function calcolaRequisiti(a) {
  const data = parseData(a.dataIngresso);
  const oggi = oggiRoma();
  let giorni = null, scadenzaTs = null;
  if (data) {
    giorni = Math.floor((Date.UTC(oggi.y, oggi.m - 1, oggi.d) - Date.UTC(data.y, data.m - 1, data.d)) / 86400000);
    scadenzaTs = Math.floor(mezzanotteRomaUtc(data.y, data.m, data.d + CONFIG.GIORNI_SCADENZA) / 1000);
  }
  const minuti = parseOre(a.ore);
  const okGiorni = giorni !== null && giorni >= CONFIG.GIORNI_OBBLIGATORI;
  const okOre = minuti >= CONFIG.ORE_OBBLIGATORIE * 60;
  const okCorso = a.corso;
  return {
    nome: a.nome,
    matricola: a.matricola,
    discordId: a.discordId,
    dataIngresso: data ? `${pad(data.d)}/${pad(data.m)}/${data.y}` : a.dataIngresso || "—",
    oreTesto: `${Math.floor(minuti / 60)}h ${pad(minuti % 60)}m`,
    scadenzaTs,
    corso: a.corso,
    esame: a.esame,
    okGiorni, okOre, okCorso,
    accessoEsame: okGiorni && okOre && okCorso,
  };
}

export async function leggiFoglio(sheetId, gid) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}&t=${Date.now()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Impossibile leggere il foglio (HTTP ${res.status}). È condiviso con il link?`);
  return parseCSV(await res.text());
}

function parseCSV(testo) {
  const righe = [];
  let riga = [], campo = "", q = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (q) {
      if (c === '"') { if (testo[i + 1] === '"') { campo += '"'; i++; } else q = false; }
      else campo += c;
    } else if (c === '"') q = true;
    else if (c === ",") { riga.push(campo); campo = ""; }
    else if (c === "\n") { riga.push(campo); righe.push(riga); riga = []; campo = ""; }
    else if (c !== "\r") campo += c;
  }
  if (campo !== "" || riga.length) { riga.push(campo); righe.push(riga); }
  return righe;
}

export function trovaColonne(intestazioni) {
  const norm = intestazioni.map((h) => String(h).trim().toUpperCase());
  const out = {};
  for (const [k, nomi] of Object.entries(COLONNE)) out[k] = norm.findIndex((h) => nomi.includes(h));
  return out;
}

function leggiAllievo(r, col) {
  const val = (i) => (i >= 0 && r[i] != null ? String(r[i]).replace(/\s+/g, " ").trim() : "");
  const nome = val(col.nome), matricola = val(col.matricola);
  if (!nome || !matricola) return null;
  return {
    nome, matricola,
    dataIngresso: val(col.dataIngresso),
    ore: val(col.ore),
    corso: isSpuntato(val(col.corso)),
    esame: isSpuntato(val(col.esame)),
    discordId: val(col.discordId).replace(/\D/g, ""),
  };
}

let IMMAGINI = null;
function immagini() {
  if (!IMMAGINI) {
    const dec = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    IMMAGINI = { icon: dec(ICON_PNG_B64), thumb: dec(THUMB_PNG_B64) };
  }
  return IMMAGINI;
}

export function discordConImmagini(url, payload) {
  return conRetry(() => {
    const fd = new FormData();
    fd.append("payload_json", JSON.stringify(payload));
    fd.append("files[0]", new Blob([immagini().thumb], { type: "image/png" }), "thumb.png");
    return fetch(url, { method: "POST", body: fd });
  });
}

export function discordJson(method, url, payload) {
  return conRetry(() => fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }));
}

export async function conRetry(fn) {
  for (let t = 0; t < 4; t++) {
    const res = await fn();
    if (res.status === 429) {
      const j = await res.json().catch(() => ({}));
      await sleep((j.retry_after ?? 2) * 1000 + 250);
      continue;
    }
    if (res.headers.get("X-RateLimit-Remaining") === "0") {
      await sleep(parseFloat(res.headers.get("X-RateLimit-Reset-After") || "1") * 1000 + 100);
    }
    return res;
  }
  throw new Error("Rate limit Discord: troppi tentativi");
}

export function isSpuntato(v) {
  return /^(true|vero|si|sì|x|1|✅|✔|✔️)$/i.test(String(v).trim());
}

export function parseData(v) {
  const m = String(v || "").trim().match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/);
  if (!m) return null;
  let y = +m[3];
  if (y < 100) y += 2000;
  return { d: +m[1], m: +m[2], y };
}

export function parseOre(v) {
  const s = String(v || "").trim();
  if (!s) return 0;
  const hm = s.match(/^(\d+):(\d{1,2})/);
  if (hm) return +hm[1] * 60 + +hm[2];
  const h = s.match(/(\d+(?:[.,]\d+)?)\s*h/i), min = s.match(/(\d+)\s*m/i);
  if (h || min) return Math.round((h ? parseFloat(h[1].replace(",", ".")) * 60 : 0) + (min ? +min[1] : 0));
  const n = parseFloat(s.replace(",", "."));
  return isNaN(n) ? 0 : Math.round(n * 60);
}

export function pad(n) { return String(n).padStart(2, "0"); }

function partiRoma(ms) {
  const o = {};
  for (const x of new Intl.DateTimeFormat("en-GB", {
    timeZone: CONFIG.TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ms))) if (x.type !== "literal") o[x.type] = +x.value;
  return o;
}

function oggiRoma() {
  const p = partiRoma(Date.now());
  return { y: p.year, m: p.month, d: p.day };
}

function mezzanotteRomaUtc(y, m, d) {
  const guess = Date.UTC(y, m - 1, d);
  const p = partiRoma(guess);
  return guess - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - guess);
}

export async function sha1(testo) {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(testo));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

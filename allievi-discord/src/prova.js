// Agenti in Prova: secondo foglio, stesso webhook, messaggi dentro un thread.
// Una scheda per agente: si crea una volta; a ogni giro si riscrive l'ultimo aggiornamento (come per gli allievi)
// e la foto si ridisegna nello stesso messaggio solo quando il foglio cambia.
import {
  caricaDbDiscord, cercaDiscordId, conRetry, discordJson,
  leggiFoglio, pad, parseData, parseOre, sha1, sleep, trovaColonne,
} from "./worker.js";
import { fotoScheda } from "./foto.js";

export const CRON_PROVA = "*/1 * * * *";

const VERSIONE = 4;
const KV_PROVA = "prova-messaggi";
const DISTANZA_POST_MIN = 8; // oltre 7 minuti Discord mostra di nuovo nome e icona su ogni scheda
const ORE_PUNTINO = 6;       // ogni quante ore il "." che tiene vivo il thread
const MAX_CHIAMATE = 40;
const ORE_FOTO = 6;          // ogni quante ore la foto si ricarica comunque: il suo indirizzo Discord non dura per sempre
const MAX_FOTO = 3;          // foto disegnate per giro: il piano gratuito dà poco tempo di calcolo, le altre al minuto dopo
const MINUTI_VUOTO = 10;     // foglio vuoto da tanto: è voluto, non qualcuno che lo sta sistemando
const NOME_WEBHOOK = "Gestionario Agenti in Prova - PDS XI";

export async function sincronizzaProva(env, quando = Date.now()) {
  const webhook = (env.DISCORD_WEBHOOK || "").replace(/\/+$/, "");
  if (!webhook) throw new Error("DISCORD_WEBHOOK non impostato");
  const thread = env.PROVA_THREAD || "";
  const url = (coda = "", altri = "") => {
    const q = [altri, thread && `thread_id=${thread}`].filter(Boolean).join("&");
    return `${webhook}${coda}${q ? `?${q}` : ""}`;
  };
  if (!env.PROVA_SENZA_ATTESA) await sleep(20_000); // non insieme agli allievi: il webhook è lo stesso

  const report = { prova: true, inviati: 0, aggiornati: 0, invariati: 0, eliminati: 0, inAttesa: 0, errori: [] };
  const salvato = await env.ALLIEVI_KV.get(KV_PROVA, "json");
  const stato = salvato || { schede: {}, ultimoPost: 0 };
  const prima = JSON.stringify(stato);

  // Il puntino: al primo avvio (controlla anche che il thread risponda) e poi ogni ORE_PUNTINO ore
  const ora = new Date(quando);
  const giroPieno = ora.getUTCMinutes() === 0 && ora.getUTCHours() % ORE_PUNTINO === 0;
  if (!salvato || giroPieno || stato.puntino) await puntino(url, stato, report);

  const righe = await leggiFoglio(env.SHEET_ID, env.PROVA_GID);
  const col = trovaColonne(righe[0] || []);
  const testa = (righe.shift() || []).map((h) => String(h).trim().toUpperCase());
  col.stato = testa.indexOf("STATUS");
  if (col.nome < 0 || col.matricola < 0) throw new Error("Colonne NOME E COGNOME / MATRICOLA non trovate");
  const db = caricaDbDiscord(await leggiFoglio(env.SHEET_ID, env.LISTA_GID ?? "1756401659"));

  const agenti = new Map();
  for (const r of righe) {
    const a = leggi(r, col);
    if (!a || agenti.has(a.matricola)) continue;
    a.discordId = cercaDiscordId(db, a.nome, a.matricola);
    agenti.set(a.matricola, a);
  }

  let chiamate = 0, foto = 0;
  // Chi non è più nel foglio: la scheda si toglie. Se mancano quasi tutti si aspetta, può essere una modifica a metà
  const orfani = Object.keys(stato.schede).filter((k) => !agenti.has(k));
  const sospetto = orfani.length > 0 && (!agenti.size || orfani.length > Math.max(3, Math.floor(agenti.size / 2)));
  if (sospetto) stato.mancanoDa ||= quando;
  else delete stato.mancanoDa;
  if (!sospetto || quando - stato.mancanoDa >= MINUTI_VUOTO * 60_000) {
    for (const k of orfani) {
      const res = await conRetry(() => fetch(url(`/messages/${stato.schede[k].id}`), { method: "DELETE" }));
      chiamate++;
      if (res.ok || res.status === 404) { delete stato.schede[k]; report.eliminati++; }
      else report.errori.push(`elimina ${k}: HTTP ${res.status}`);
    }
  } else report.errori.push(`${orfani.length} schede da togliere: aspetto ${MINUTI_VUOTO} minuti per sicurezza`);

  const numero = (a) => parseInt(a.matricola.replace(/\D/g, ""), 10) || 0;
  for (const a of [...agenti.values()].sort((x, y) => numero(x) - numero(y))) {
    if (chiamate >= MAX_CHIAMATE) break;
    const fp = await sha1(JSON.stringify([VERSIONE, a]));
    let s = stato.schede[a.matricola];
    const distanzaOk = Date.now() - stato.ultimoPost >= DISTANZA_POST_MIN * 60_000;
    // Il nome di un messaggio già mandato non si modifica, e una scheda vecchio tipo non diventa Components V2: si rimanda.
    const vecchia = s && (s.nome !== NOME_WEBHOOK || !s.agg);
    const daRimandare = vecchia && distanzaOk;
    if (vecchia && !daRimandare) { report.invariati++; continue; }
    if (s && !daRimandare && s.fp === fp && Date.now() - (s.caricata || 0) < ORE_FOTO * 3_600_000) { // solo l'orario
      try {
        if (!s.foto) { // scheda mandata prima che si tenesse l'indirizzo della foto: si legge una volta
          const res = await conRetry(() => fetch(url(`/messages/${s.id}`)));
          chiamate++;
          if (res.status === 404) { delete stato.schede[a.matricola]; continue; } // tolta a mano: al giro dopo si rimanda
          if (!res.ok) { report.errori.push(`${a.matricola}: HTTP ${res.status}`); continue; }
          s.foto = indirizzoFoto(await res.json());
          if (!s.foto) { delete s.caricata; report.errori.push(`${a.matricola}: foto non trovata nel messaggio`); continue; }
        }
        const res = await mandaScheda("PATCH", url(`/messages/${s.id}`, "with_components=true"), a, Math.floor(Date.now() / 1000), s.foto);
        chiamate++;
        if (res.ok) report.invariati++;
        else if (res.status === 404) delete stato.schede[a.matricola];
        else { delete s.foto; delete s.caricata; report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`); }
      } catch (e) {
        report.errori.push(`${a.matricola}: ${e.message}`);
      }
      continue;
    }
    if (foto >= MAX_FOTO) { report.inAttesa++; continue; }
    try {
      if (daRimandare) {
        const res = await conRetry(() => fetch(url(`/messages/${s.id}`), { method: "DELETE" }));
        chiamate++;
        if (!res.ok && res.status !== 404) { report.errori.push(`${a.matricola}: HTTP ${res.status}`); continue; }
        delete stato.schede[a.matricola];
        s = null;
      }
      if (s) {
        const agg = Math.floor(Date.now() / 1000);
        foto++;
        const res = await mandaScheda("PATCH", url(`/messages/${s.id}`, "with_components=true"), a, agg);
        chiamate++;
        if (res.ok) { Object.assign(s, { fp, agg, foto: indirizzoFoto(await res.json()), caricata: Date.now() }); report.aggiornati++; continue; }
        if (res.status !== 404) { report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`); continue; }
        delete stato.schede[a.matricola]; // tolta a mano su Discord: si rimanda
      }
      if (!distanzaOk) { report.inAttesa++; continue; }
      const agg = Math.floor(Date.now() / 1000);
      foto++;
      const res = await mandaScheda("POST", url("", "wait=true&with_components=true"), a, agg);
      chiamate++;
      if (!res.ok) { report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`); continue; }
      const msg = await res.json();
      stato.schede[a.matricola] = { id: msg.id, fp, nome: NOME_WEBHOOK, agg, foto: indirizzoFoto(msg), caricata: Date.now() };
      stato.ultimoPost = Date.now();
      report.inviati++;
      await env.ALLIEVI_KV.put(KV_PROVA, JSON.stringify(stato)); // subito: se il giro si interrompe non si rimanda
    } catch (e) {
      report.errori.push(`${a.matricola}: ${e.message}`);
    }
  }
  if (!salvato || JSON.stringify(stato) !== prima) await env.ALLIEVI_KV.put(KV_PROVA, JSON.stringify(stato));
  return report;
}

// Manda "." senza notifica e lo cancella subito. Se la cancellazione non riesce, si riprova al giro dopo.
async function puntino(url, stato, report) {
  if (!stato.puntino) {
    const res = await discordJson("POST", url("", "wait=true"), { username: NOME_WEBHOOK, content: ".", flags: 4096, allowed_mentions: { parse: [] } });
    if (!res.ok) throw new Error(`thread non raggiungibile: HTTP ${res.status} ${await res.text()}`);
    stato.puntino = (await res.json()).id;
  }
  const del = await conRetry(() => fetch(url(`/messages/${stato.puntino}`), { method: "DELETE" }));
  if (del.ok || del.status === 404) { delete stato.puntino; report.puntino = "mandato e cancellato"; }
  else report.errori.push(`puntino non cancellato: HTTP ${del.status}`);
}

const indirizzoFoto = (msg) => msg?.components?.[0]?.components?.[0]?.items?.[0]?.media?.url;

function leggi(r, col) {
  const val = (i) => (i >= 0 && r[i] != null ? String(r[i]).replace(/\s+/g, " ").trim() : "");
  const nome = val(col.nome), matricola = val(col.matricola).toUpperCase();
  if (!nome || !matricola) return null;
  const d = parseData(val(col.dataIngresso)), minuti = parseOre(val(col.ore));
  // null = la colonna non c'è nel foglio, quindi la riga non compare nella scheda
  const se = (i, v) => (i >= 0 ? v : null);
  return {
    nome, matricola,
    ingresso: se(col.dataIngresso, d ? `${pad(d.d)}/${pad(d.m)}/${d.y}` : val(col.dataIngresso) || "—"),
    ore: se(col.ore, `${Math.floor(minuti / 60)}h ${pad(minuti % 60)}m`),
    stato: se(col.stato, val(col.stato) || "—"),
  };
}

// Foto, riga divisoria e una sola riga sotto: ID Discord (senza tag) e ultimo aggiornamento (":R" lo conta Discord: "2 minuti fa").
// Niente "description" sull'immagine: da telefono Discord ci scrive sopra ALT.
// Con "giaCaricata" si riscrive solo l'orario: la foto resta quella, senza ridisegnarla né ricaricarla.
async function mandaScheda(metodo, indirizzo, a, agg, giaCaricata) {
  const foto = giaCaricata ? null : await fotoScheda(a);
  const dati = {
    ...(metodo === "POST" ? { username: NOME_WEBHOOK } : {}),
    flags: 1 << 15,
    allowed_mentions: { parse: [] },
    ...(foto ? { attachments: [{ id: 0, filename: "scheda.png" }] } : {}),
    components: [{ type: 17, components: [
      { type: 12, items: [{ media: { url: giaCaricata || "attachment://scheda.png" } }] },
      { type: 14, divider: true, spacing: 1 },
      { type: 10, content: `-# ${a.discordId ? `ID Discord: ${a.discordId}  |  ` : ""}Ultimo aggiornamento <t:${agg}:R>` },
    ] }],
  };
  return conRetry(() => {
    if (!foto) return fetch(indirizzo, { method: metodo, headers: { "Content-Type": "application/json" }, body: JSON.stringify(dati) });
    const fd = new FormData();
    fd.append("payload_json", JSON.stringify(dati));
    fd.append("files[0]", foto, "scheda.png");
    return fetch(indirizzo, { method: metodo, body: fd });
  });
}

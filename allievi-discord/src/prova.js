// Agenti in Prova: secondo foglio, stesso webhook, messaggi dentro un thread.
// Una scheda per agente: si crea una volta; quando il foglio cambia si ridisegna la foto nello stesso messaggio.
import {
  caricaDbDiscord, cercaDiscordId, conRetry, discordJson,
  leggiFoglio, pad, parseData, parseOre, sha1, sleep, trovaColonne,
} from "./worker.js";
import { fotoScheda } from "./foto.js";

export const CRON_PROVA = "*/1 * * * *";

const VERSIONE = 3;
const KV_PROVA = "prova-messaggi";
const DISTANZA_POST_MIN = 8; // oltre 7 minuti Discord mostra di nuovo nome e icona su ogni scheda
const ORE_PUNTINO = 6;       // ogni quante ore il "." che tiene vivo il thread
const MAX_CHIAMATE = 40;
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
    if (s && !daRimandare && (vecchia || (s.fp === fp && !giroPieno))) { report.invariati++; continue; }
    const avvisa = !s; // la notifica arriva solo con la prima scheda
    if (s && s.fp === fp && !daRimandare) { // controllo periodico: la scheda c'è ancora?
      const res = await conRetry(() => fetch(url(`/messages/${s.id}`)));
      chiamate++;
      if (res.status !== 404) { report.invariati++; continue; }
      delete stato.schede[a.matricola]; // tolta a mano su Discord: si rimanda
      s = null;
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
        const res = await mandaScheda("PATCH", url(`/messages/${s.id}`, "with_components=true"), a, agg, false);
        chiamate++;
        if (res.ok) { s.fp = fp; s.agg = agg; report.aggiornati++; continue; }
        if (res.status !== 404) { report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`); continue; }
        delete stato.schede[a.matricola]; // tolta a mano su Discord: si rimanda
      }
      if (!distanzaOk) { report.inAttesa++; continue; }
      const agg = Math.floor(Date.now() / 1000);
      foto++;
      const res = await mandaScheda("POST", url("", "wait=true&with_components=true"), a, agg, avvisa);
      chiamate++;
      if (!res.ok) { report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`); continue; }
      stato.schede[a.matricola] = { id: (await res.json()).id, fp, nome: NOME_WEBHOOK, agg };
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

// Sopra la foto: tag e ultimo aggiornamento (":R" lo fa contare a Discord da solo: "2 minuti fa").
// Niente "description" sull'immagine: da telefono Discord ci scrive sopra ALT.
async function mandaScheda(metodo, indirizzo, a, agg, avvisa) {
  const foto = await fotoScheda(a);
  const dati = {
    ...(metodo === "POST" ? { username: NOME_WEBHOOK } : {}),
    flags: 1 << 15,
    allowed_mentions: avvisa && a.discordId ? { users: [a.discordId] } : { parse: [] },
    attachments: [{ id: 0, filename: "scheda.png" }],
    components: [
      { type: 10, content: `${a.discordId ? `<@${a.discordId}>  |  ` : ""}Ultimo aggiornamento: <t:${agg}:R>` },
      { type: 12, items: [{ media: { url: "attachment://scheda.png" } }] },
    ],
  };
  return conRetry(() => {
    const fd = new FormData();
    fd.append("payload_json", JSON.stringify(dati));
    fd.append("files[0]", foto, "scheda.png");
    return fetch(indirizzo, { method: metodo, body: fd });
  });
}

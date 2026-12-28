// Agenti in Prova: secondo foglio, stesso webhook, messaggi dentro un thread.
// Una scheda per agente: si crea una volta e si modifica solo quando il foglio cambia.
import {
  caricaDbDiscord, cercaDiscordId, conRetry, discordConImmagini, discordJson, isSpuntato,
  leggiFoglio, pad, parseData, parseOre, sha1, sleep, trovaColonne,
} from "./worker.js";

export const CRON_PROVA = "*/1 * * * *";

const VERSIONE = 1;
const KV_PROVA = "prova-messaggi";
const DISTANZA_POST_MIN = 8; // oltre 7 minuti Discord mostra di nuovo nome e icona su ogni scheda
const ORE_PUNTINO = 6;       // ogni quante ore il "." che tiene vivo il thread
const MAX_CHIAMATE = 40;
const FIRMA = "Sistema di Gestione Agenti in Prova  |  by Ryze";
const ICONA = "https://i.imgur.com/6UB4lHp.png";
const BLU = 4829944, VERDE = 0x2ecc71, ROSSO = 0xe74c3c;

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
  col.gestione = testa.indexOf("GESTIONE DISCORD");
  if (col.nome < 0 || col.matricola < 0) throw new Error("Colonne NOME E COGNOME / MATRICOLA non trovate");
  const db = caricaDbDiscord(await leggiFoglio(env.SHEET_ID, env.LISTA_GID ?? "1756401659"));

  const agenti = new Map();
  for (const r of righe) {
    const a = leggi(r, col);
    if (!a || agenti.has(a.matricola)) continue;
    a.discordId = cercaDiscordId(db, a.nome, a.matricola);
    agenti.set(a.matricola, a);
  }

  let chiamate = 0;
  // Chi non è più nel foglio: la scheda si toglie, ma mai se il foglio sembra vuoto o dimezzato
  const orfani = Object.keys(stato.schede).filter((k) => !agenti.has(k));
  if (agenti.size && orfani.length <= Math.max(3, Math.floor(agenti.size / 2))) {
    for (const k of orfani) {
      const res = await conRetry(() => fetch(url(`/messages/${stato.schede[k].id}`), { method: "DELETE" }));
      chiamate++;
      if (res.ok || res.status === 404) { delete stato.schede[k]; report.eliminati++; }
      else report.errori.push(`elimina ${k}: HTTP ${res.status}`);
    }
  } else if (orfani.length) report.errori.push(`${orfani.length} schede non tolte (limite di sicurezza)`);

  const numero = (a) => parseInt(a.matricola.replace(/\D/g, ""), 10) || 0;
  for (const a of [...agenti.values()].sort((x, y) => numero(x) - numero(y))) {
    if (chiamate >= MAX_CHIAMATE) break;
    const fp = await sha1(JSON.stringify([VERSIONE, a]));
    let s = stato.schede[a.matricola];
    if (s && s.fp === fp && !giroPieno) { report.invariati++; continue; }
    try {
      if (s) {
        const res = await discordJson("PATCH", url(`/messages/${s.id}`), scheda(a, false));
        chiamate++;
        if (res.ok) { s.fp = fp; report.aggiornati++; continue; }
        if (res.status !== 404) { report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`); continue; }
        delete stato.schede[a.matricola]; // tolta a mano su Discord: si rimanda
      }
      if (Date.now() - stato.ultimoPost < DISTANZA_POST_MIN * 60_000) { report.inAttesa++; continue; }
      const res = await discordConImmagini(url("", "wait=true"), scheda(a, true));
      chiamate++;
      if (!res.ok) { report.errori.push(`${a.matricola}: HTTP ${res.status} ${await res.text()}`); continue; }
      stato.schede[a.matricola] = { id: (await res.json()).id, fp };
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
    const res = await discordJson("POST", url("", "wait=true"), { content: ".", flags: 4096, allowed_mentions: { parse: [] } });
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
  return {
    nome, matricola,
    ingresso: d ? `${pad(d.d)}/${pad(d.m)}/${d.y}` : val(col.dataIngresso) || "—",
    ore: `${Math.floor(minuti / 60)}h ${pad(minuti % 60)}m`,
    corso: isSpuntato(val(col.corso)),
    stato: val(col.stato) || "—",
    gestione: val(col.gestione) || "—",
  };
}

function scheda(a, nuovo) {
  const adesso = Math.floor(Date.now() / 1000), S = a.stato.toUpperCase();
  return {
    content: a.discordId ? `<@${a.discordId}>` : "",
    embeds: [{
      author: { name: FIRMA, icon_url: ICONA },
      title: `${a.nome}  |  ${a.matricola}`,
      description: [
        `- ${a.nome}${a.discordId ? ` | <@${a.discordId}>` : ""}`,
        `- Data Entrata: **${a.ingresso}**`,
        `- Ore di Squadra Volante: **${a.ore}**`,
        `- Corso di Formazione: ${a.corso ? "🟢" : "🔴"}`,
        `- Stato: **${a.stato}**`,
        `- Gestione: **${a.gestione}**`,
        "⠀",
        `> -# **Ultimo Aggiornamento: <t:${adesso}:R>**`,
      ].join("\n"),
      color: S.includes("PROMOSSO") ? VERDE : S.includes("CONGEDATO") ? ROSSO : BLU,
      thumbnail: { url: "attachment://thumb.png" },
    }],
    allowed_mentions: nuovo && a.discordId ? { users: [a.discordId] } : { parse: [] },
  };
}

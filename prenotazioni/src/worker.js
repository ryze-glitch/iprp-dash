import { WorkerEntrypoint } from "cloudflare:workers";
import { IMMAGINI } from "./immagini.js";
import { creaMessaggio, daModulo, dataEstesa, idValido, nomeProprio } from "./messaggio.js";
import { RUOLI, SERVIZI, serviziDi } from "../../lib/prenotazioni.js";

const VERSIONE = "v.0.0.1";
const QUANTE = 300; // valutate mostrate nella dashboard, dalle ultime

export default {
  // Da internet entra solo il modulo Google, con il suo codice.
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/prenotazione" || request.method !== "POST") return new Response("Prenotazioni Questura", { status: 404 });
    if (!env.FORM_TOKEN || !(await uguali(request.headers.get("X-Token") || "", env.FORM_TOKEN))) return new Response("Non autorizzato", { status: 401 });
    try {
      return Response.json(await nuova(await request.json(), env));
    } catch (e) {
      console.error(e);
      return Response.json({ ok: false, errore: e.message }, { status: 500 });
    }
  }
};

async function nuova(corpo, env) {
  const id = String(corpo.id || "").slice(0, 200) || crypto.randomUUID();
  const p = { id, ...daModulo(corpo.risposte), ts: Math.floor(Date.now() / 1000), stato: "attesa" };
  if (!p.nome && !p.data) throw new Error("Risposte del modulo non riconosciute");
  const { meta } = await env.DB.prepare("INSERT OR IGNORE INTO prenotazioni (id, servizio, nome, nascita, telefono, did, data, ora, note, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(p.id, p.servizio, p.nome, p.nascita, p.telefono, p.did, p.data, p.ora, p.note, p.ts).run();
  if (!meta.changes) return { ok: true, id, doppia: true };
  // Già salvata: se Discord non risponde la prenotazione resta comunque nella dashboard.
  try {
    const ruoli = env.TAG === "0" ? [] : RUOLI[p.servizio];
    const res = await discord(`${webhook(env)}?wait=true&with_components=true`, "POST", p, env, { ruoli, allowed_mentions: { parse: [], roles: ruoli } });
    if (!res.ok) throw new Error(`Discord ${res.status}: ${(await res.text()).slice(0, 300)}`);
    await env.DB.prepare("UPDATE prenotazioni SET msg_id = ? WHERE id = ?").bind((await res.json()).id, id).run();
    return { ok: true, id };
  } catch (e) {
    console.error(e);
    return { ok: true, id, discord: e.message };
  }
}

const webhook = (env) => String(env.DISCORD_WEBHOOK || "").replace(/\/+$/, "");

async function discord(url, method, p, env, { ruoli, allowed_mentions }) {
  const { immagini, ...msg } = creaMessaggio(p, { ruoli, inviata: quando(p.ts), versione: VERSIONE });
  for (let t = 0; ; t++) {
    const fd = new FormData();
    fd.append("payload_json", JSON.stringify({ ...msg, allowed_mentions, attachments: immagini.map((n, id) => ({ id, filename: `${n}.png` })) }));
    immagini.forEach((n, i) => fd.append(`files[${i}]`, new Blob([IMMAGINI[n]], { type: "image/png" }), `${n}.png`));
    const res = await fetch(url, { method, body: fd });
    if (res.status !== 429 || t === 3) return res;
    const { retry_after } = await res.json().catch(() => ({}));
    await new Promise((r) => setTimeout(r, (retry_after ?? 2) * 1000 + 250));
  }
}

const perDash = (p) => ({
  id: p.id, servizio: p.servizio, titolo: SERVIZI[p.servizio], nome: nomeProprio(p.nome), nascita: dataEstesa(p.nascita), telefono: p.telefono,
  did: p.did, didValido: idValido(p.did), data: p.data, giorno: dataEstesa(p.data, true), ora: p.ora, note: p.note,
  ts: p.ts, stato: p.stato, val: p.val ? nomeProprio(p.val) : "", vts: p.vts || null, senzaMessaggio: !p.msg_id
});

const segnaposti = (l) => l.map(() => "?").join(", ");

// Ingresso per la dashboard: solo tra Worker, mai da internet. `chi` viene dalla sessione: { id, nome, ruoli }.
// Ognuno vede e gestisce soltanto i servizi dei suoi ruoli.
export class Dash extends WorkerEntrypoint {
  async elenco(chi) {
    const servizi = serviziDi(chi.id, chi.ruoli);
    if (!servizi.length) return { errore: "riservato" };
    const dei = `servizio IN (${segnaposti(servizi)})`;
    const [attesa, valutate] = await this.env.DB.batch([
      this.env.DB.prepare(`SELECT * FROM prenotazioni WHERE stato = 'attesa' AND ${dei} ORDER BY ts`).bind(...servizi),
      this.env.DB.prepare(`SELECT * FROM prenotazioni WHERE stato <> 'attesa' AND ${dei} ORDER BY vts DESC LIMIT ?`).bind(...servizi, QUANTE)
    ]);
    return { prenotazioni: [...attesa.results, ...valutate.results].map(perDash) };
  }

  async valuta(chi, id, esito) {
    const { env } = this;
    const servizi = serviziDi(chi.id, chi.ruoli);
    if (!servizi.length) return { errore: "riservato" };
    if (esito !== "confermata" && esito !== "rifiutata") return { errore: "esito" };
    // Una sola valutazione vince, anche se due operatori premono insieme.
    const p = await env.DB.prepare(`UPDATE prenotazioni SET stato = ?, val = ?, val_id = ?, vts = ? WHERE id = ? AND stato = 'attesa' AND servizio IN (${segnaposti(servizi)}) RETURNING *`)
      .bind(esito, chi.nome, chi.id, Math.floor(Date.now() / 1000), id, ...servizi).first();
    if (!p) {
      const gia = await env.DB.prepare("SELECT * FROM prenotazioni WHERE id = ?").bind(id).first();
      if (!gia) return { errore: "inesistente" };
      return servizi.includes(gia.servizio) ? { errore: "valutata", prenotazione: perDash(gia) } : { errore: "riservato" };
    }
    if (p.msg_id && !(await aggiorna(env, p))) {
      // Discord non ha preso la modifica: si torna in attesa, così dashboard e canale dicono la stessa cosa.
      await env.DB.prepare("UPDATE prenotazioni SET stato = 'attesa', val = NULL, val_id = NULL, vts = NULL WHERE id = ?").bind(id).run();
      return { errore: "discord" };
    }
    return { prenotazione: perDash(p) };
  }
}

// true se il messaggio è aggiornato, o se qualcuno l'ha cancellato (la valutazione vale lo stesso).
async function aggiorna(env, p) {
  try {
    const res = await discord(`${webhook(env)}/messages/${p.msg_id}?with_components=true`, "PATCH", p, env, { allowed_mentions: { parse: [] } });
    if (res.ok) return true;
    const testo = await res.text();
    if (testo.includes("10008")) {
      p.msg_id = null;
      await env.DB.prepare("UPDATE prenotazioni SET msg_id = NULL WHERE id = ?").bind(p.id).run();
      return true;
    }
    console.error(`Discord ${res.status}: ${testo.slice(0, 300)}`);
  } catch (e) {
    console.error(e);
  }
  return false;
}

const quando = (ts) => new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ts * 1000));

// Confronto a tempo costante sulle impronte, così non conta nemmeno la lunghezza.
async function uguali(a, b) {
  const h = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}

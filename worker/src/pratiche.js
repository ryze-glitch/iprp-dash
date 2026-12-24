// Pratiche dello Sportello (D1, tabella docs, col="pratiche"): solo codice, tipo e stato, nessun dato personale.
// Le scrive il Worker iprp-sportello all'invio, le gestisce la dashboard, le legge il sito pubblico.
export const STATI = ["ricevuta", "in_lavorazione", "in_attesa", "conclusa", "respinta"];
export const TIPI = ["denuncia", "pda", "colloquio"];
export const CODICE = /^POL-\d{4}-[A-HJ-NP-Z2-9]{6}$/;
const FIRESTORE = "https://firestore.googleapis.com/v1/projects/polizia-iprp/databases/(default)/documents/pratiche/";

const ts = (v) => (v && v.timestampValue ? { __ts: Date.parse(v.timestampValue) } : null);
const str = (v) => (v && v.stringValue) || "";

// Le pratiche inviate prima del passaggio stanno ancora su Firestore: alla prima ricerca si copiano qui.
async function importa(env, codice) {
  const r = await fetch(FIRESTORE + codice);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`firestore ${r.status}`);
  const f = (await r.json()).fields || {};
  if (!TIPI.includes(str(f.tipo)) || !STATI.includes(str(f.stato))) return null;
  const data = {
    tipo: str(f.tipo),
    stato: str(f.stato),
    creatoIl: ts(f.creatoIl) || { __ts: Date.now() },
    aggiornamenti: ((f.aggiornamenti && f.aggiornamenti.arrayValue && f.aggiornamenti.arrayValue.values) || []).map((v) => {
      const m = (v.mapValue && v.mapValue.fields) || {};
      return { stato: str(m.stato), nota: str(m.nota), agente: str(m.agente), data: ts(m.data) };
    }),
  };
  if (ts(f.aggiornatoIl)) data.aggiornatoIl = ts(f.aggiornatoIl);
  if (str(f.assegnataA)) data.assegnataA = str(f.assegnataA);
  const now = Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO docs (col,id,data,ver,created_at,updated_at) VALUES ('pratiche',?,?,1,?,?)").bind(codice, JSON.stringify(data), now, now).run();
  return leggiD1(env, codice);
}
async function leggiD1(env, codice) {
  const r = await env.DB.prepare("SELECT data, ver FROM docs WHERE col='pratiche' AND id=?").bind(codice).first();
  return r ? { data: JSON.parse(r.data), ver: r.ver } : null;
}
export async function trovaPratica(env, codice) {
  if (!CODICE.test(codice)) return null;
  return (await leggiD1(env, codice)) || importa(env, codice);
}

// Controllo di una modifica fatta da un agente nella dashboard: ritorna il motivo del rifiuto, o null.
export function controllaPratica(s, old, next, cambiati) {
  if (!old) return "le pratiche nascono solo dallo Sportello";
  if (!cambiati.every((k) => ["stato", "aggiornamenti", "aggiornatoIl", "assegnataA"].includes(k))) return "campi non modificabili";
  if (!STATI.includes(next.stato)) return "stato non valido";
  const prima = old.aggiornamenti || [];
  const dopo = next.aggiornamenti || [];
  if (dopo.length !== prima.length + 1 || JSON.stringify(dopo.slice(0, -1)) !== JSON.stringify(prima)) return "storico non valido";
  const u = dopo[dopo.length - 1];
  if (!u || u.stato !== next.stato || u.agente !== s.nome || typeof u.nota !== "string" || u.nota.length > 300) return "aggiornamento non valido";
  if (cambiati.includes("assegnataA") && next.assegnataA !== s.nome) return "puoi assegnare la pratica solo a te";
  return null;
}

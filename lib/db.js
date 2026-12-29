import { BASE } from "@/lib/base";
import { scadenzaOspite } from "@/lib/ospite";
// Dati del sito: stessa forma dell'SDK di Firestore (doc, collection, query, onSnapshot, ...)
// ma parla con il nostro server su Cloudflare (D1). Gli aggiornamenti "in diretta"
// sono ricontrolli ogni pochi secondi e subito dopo ogni scrittura.

const POLL_MS = 15000;

export class Timestamp {
  constructor(ms) {
    this.ms = ms;
  }
  toMillis() {
    return this.ms;
  }
  toDate() {
    return new Date(this.ms);
  }
  get seconds() {
    return Math.floor(this.ms / 1000);
  }
  get nanoseconds() {
    return (this.ms % 1000) * 1e6;
  }
  valueOf() {
    return this.ms;
  }
  isEqual(o) {
    return o instanceof Timestamp && o.ms === this.ms;
  }
  static fromMillis(ms) {
    return new Timestamp(ms);
  }
  static fromDate(d) {
    return new Timestamp(d.getTime());
  }
  static now() {
    return new Timestamp(Date.now());
  }
}

const codifica = (v) => {
  if (v instanceof Timestamp) return { __ts: v.ms };
  if (Array.isArray(v)) return v.map(codifica);
  if (v && typeof v === "object") {
    if (v.__op) return v.v ? { __op: v.__op, v: v.v.map(codifica) } : v;
    const o = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) o[k] = codifica(x);
    return o;
  }
  return v;
};
const decodifica = (v) => {
  if (Array.isArray(v)) return v.map(decodifica);
  if (v && typeof v === "object") {
    if (typeof v.__ts === "number" && Object.keys(v).length === 1) return new Timestamp(v.__ts);
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = decodifica(x);
    return o;
  }
  return v;
};

export const serverTimestamp = () => ({ __op: "serverTimestamp" });
export const arrayUnion = (...v) => ({ __op: "arrayUnion", v });
export const arrayRemove = (...v) => ({ __op: "arrayRemove", v });

export const collection = (_db, nome) => ({ kind: "col", col: nome });
export const doc = (_db, col, id) => ({ kind: "doc", col, id });
export const where = (f, op, v) => ({ t: "where", f, op, v });
export const orderBy = (f, dir = "asc") => ({ t: "order", f, dir });
export const limit = (n) => ({ t: "limit", n });
export const query = (c, ...cons) => ({ kind: "query", col: c.col, cons });

const CODICI = { 400: "invalid-argument", 401: "unauthenticated", 403: "permission-denied", 404: "not-found", 409: "aborted", 413: "invalid-argument" };

export async function api(percorso, corpo) {
  // accesso temporaneo: dati inventati, nessuna richiesta al server (lib/ospite.js)
  const ospite = scadenzaOspite();
  if (ospite) {
    if (ospite > Date.now()) return (await import("./ospiteDati")).rispondi(percorso, corpo);
    window.dispatchEvent(new Event("iprp:sessione-scaduta"));
    const err = new Error("Accesso temporaneo finito");
    err.code = "unauthenticated";
    throw err;
  }
  let res;
  try {
    res = await fetch(BASE + percorso, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), credentials: "same-origin" });
  } catch (e) {
    const err = new Error("Server non raggiungibile");
    err.code = "unavailable";
    throw err;
  }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(j.error || `Errore ${res.status}`);
    err.code = CODICI[res.status] || "unavailable";
    if (res.status === 401 && typeof window !== "undefined") window.dispatchEvent(new Event("iprp:sessione-scaduta"));
    throw err;
  }
  return j;
}

function istantaneaDoc(col, id, esiste, data, ver) {
  return {
    id,
    ref: { kind: "doc", col, id },
    exists: () => esiste,
    data: () => (esiste ? decodifica(data) : undefined),
    metadata: { fromCache: false, hasPendingWrites: false },
    _ver: esiste ? ver : 0,
    _raw: esiste ? [id, data, ver] : null,
  };
}
function istantaneaQuery(col, docs) {
  const lista = docs.map((d) => istantaneaDoc(col, d.id, true, d.data, d.ver));
  return {
    docs: lista,
    size: lista.length,
    empty: lista.length === 0,
    forEach: (cb) => lista.forEach(cb),
    metadata: { fromCache: false, hasPendingWrites: false },
    _raw: docs.map((d) => [d.id, d.data, d.ver]),
  };
}

function corpoQuery(ref) {
  const q = { col: ref.col, where: [] };
  for (const c of ref.cons || []) {
    if (c.t === "where") q.where.push([c.f, c.op, codifica(c.v)]);
    else if (c.t === "order") q.orderBy = [c.f, c.dir];
    else if (c.t === "limit") q.limit = c.n;
  }
  return q;
}

export async function getDoc(ref) {
  const r = await api("/api/get", { col: ref.col, id: ref.id });
  return istantaneaDoc(ref.col, ref.id, r.exists, r.data, r.ver);
}
export async function getDocs(ref) {
  const r = await api("/api/q", corpoQuery(ref));
  return istantaneaQuery(ref.col, r.docs);
}

// ---- ascoltatori
const ascoltatori = new Set();
const aggiornaRaccolte = (cols) => {
  for (const a of ascoltatori) if (cols.includes(a.col)) a.aggiorna();
};

export function onSnapshot(ref, next, error) {
  let attivo = true;
  let ultimo = null;
  let inCorso = false;
  const voce = { col: ref.col, aggiorna: null };
  async function aggiorna() {
    if (!attivo || inCorso) return;
    inCorso = true;
    try {
      const snap = ref.kind === "doc" ? await getDoc(ref) : await getDocs(ref);
      if (!attivo) return;
      const chiave = JSON.stringify(snap._raw);
      if (chiave !== ultimo) {
        ultimo = chiave;
        next(snap);
      }
    } catch (e) {
      if (!attivo) return;
      if (e.code === "permission-denied" || e.code === "unauthenticated" || e.code === "invalid-argument") {
        attivo = false;
        ascoltatori.delete(voce);
        clearInterval(timer);
        if (error) error(e);
      }
      // rete: si riprova al giro dopo
    } finally {
      inCorso = false;
    }
  }
  voce.aggiorna = aggiorna;
  ascoltatori.add(voce);
  const timer = setInterval(() => {
    if (typeof document === "undefined" || document.visibilityState === "visible") aggiorna();
  }, POLL_MS);
  const aVista = () => {
    if (document.visibilityState === "visible") aggiorna();
  };
  if (typeof document !== "undefined") document.addEventListener("visibilitychange", aVista);
  aggiorna();
  return () => {
    attivo = false;
    ascoltatori.delete(voce);
    clearInterval(timer);
    if (typeof document !== "undefined") document.removeEventListener("visibilitychange", aVista);
  };
}

// ---- scritture
async function scrivi(ops, reads) {
  const r = await api("/api/write", { ops, reads });
  aggiornaRaccolte(ops.map((o) => o.col));
  return r.ids;
}
export const setDoc = async (ref, data, opts) => {
  await scrivi([{ op: "set", col: ref.col, id: ref.id, data: codifica(data), merge: Boolean(opts && opts.merge) }]);
};
export const updateDoc = async (ref, data) => {
  await scrivi([{ op: "update", col: ref.col, id: ref.id, data: codifica(data) }]);
};
export const addDoc = async (colRef, data) => {
  const ids = await scrivi([{ op: "add", col: colRef.col, data: codifica(data) }]);
  return { id: ids[0] };
};
export const deleteDoc = async (ref) => {
  await scrivi([{ op: "delete", col: ref.col, id: ref.id }]);
};

export async function runTransaction(_db, fn) {
  for (let tentativo = 0; tentativo < 4; tentativo++) {
    const reads = new Map();
    const ops = [];
    const tx = {
      async get(ref) {
        const snap = await getDoc(ref);
        reads.set(`${ref.col}/${ref.id}`, { col: ref.col, id: ref.id, ver: snap._ver || 0 });
        return snap;
      },
      set(ref, data, opts) {
        ops.push({ op: "set", col: ref.col, id: ref.id, data: codifica(data), merge: Boolean(opts && opts.merge) });
        return tx;
      },
      update(ref, data) {
        ops.push({ op: "update", col: ref.col, id: ref.id, data: codifica(data) });
        return tx;
      },
    };
    const risultato = await fn(tx);
    try {
      await scrivi(ops, [...reads.values()]);
      return risultato;
    } catch (e) {
      if (e.code === "aborted" && tentativo < 3) continue;
      throw e;
    }
  }
  const err = new Error("Troppi tentativi");
  err.code = "aborted";
  throw err;
}

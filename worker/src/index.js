// Worker "iprp-dash": serve il sito, fa da server dei dati (D1) e controlla l'accesso con Discord.
import { sincronizza } from "./sync.js";
import { rispondiAi } from "./ai.js";
import { controllaPratica, trovaPratica } from "./pratiche.js";

const GUILD_ID = "960929150808506368";
const OWNER_IDS = ["362397117282648065"]; // responsabili
const ROLE_ADDETTO = "992000985381740544";
const ROLE_FUNZIONARIO = "1063132285752332338";
const ROLE_SQUADRA = "991436648606879754";
const HIGH_RANK = /questore|dirigente|prefetto|capo della polizia/i;
const SESSION_MS = 12 * 3600 * 1000;
const REMEMBER_MS = 7 * 86400 * 1000;

// ---------------------------------------------------------------- utilità
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// Nomi che in JavaScript toccano gli oggetti di sistema: mai accettati, né come campo né dentro un percorso "a.b".
const VIETATI = new Set(["__proto__", "constructor", "prototype"]);
async function leggiCorpo(request) {
  const corpo = JSON.parse(await request.text(), (k, v) => {
    if (VIETATI.has(k)) throw new Rifiuto("campo non valido", 400);
    return v;
  });
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) throw new Rifiuto("richiesta non valida", 400);
  return corpo;
}

async function hmacKey(env) {
  if (!env.SESSION_SECRET) throw new Error("SESSION_SECRET non impostato");
  return crypto.subtle.importKey("raw", enc.encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function firma(env, payload) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = b64u(await crypto.subtle.sign("HMAC", await hmacKey(env), enc.encode(body)));
  return `${body}.${sig}`;
}
async function leggiSessione(env, request) {
  const m = /(?:^|;\s*)sid=([^;]+)/.exec(request.headers.get("Cookie") || "");
  if (!m) return null;
  const [body, sig] = m[1].split(".");
  if (!body || !sig) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(env), unb64u(sig), enc.encode(body));
    if (!ok) return null;
    const p = JSON.parse(new TextDecoder().decode(unb64u(body)));
    return p.exp > Date.now() ? p : null;
  } catch {
    return null;
  }
}
const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
const errore = (status, message) => json({ error: message }, status);

class Rifiuto extends Error {
  constructor(msg, status = 403) {
    super(msg);
    this.status = status;
  }
}

// ---------------------------------------------------------------- dati
const pathOk = (p) => /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/.test(p);
const campo = (p) => `COALESCE(json_extract(data,'$.${p}.__ts'), json_extract(data,'$.${p}'))`;
const colOk = (c) => /^[A-Za-z0-9_]{1,40}$/.test(c);
const idOk = (i) => typeof i === "string" && /^[A-Za-z0-9_\-:.]{1,120}$/.test(i);

function valore(v) {
  if (v && typeof v === "object" && "__ts" in v) return v.__ts;
  if (v === true) return 1;
  if (v === false) return 0;
  return v;
}

async function leggi(env, col, id) {
  const r = await env.DB.prepare("SELECT data, ver, updated_at FROM docs WHERE col=? AND id=?").bind(col, id).first();
  return r ? { data: JSON.parse(r.data), ver: r.ver } : null;
}

async function cerca(env, q) {
  const dove = ["col=?"];
  const bind = [q.col];
  for (const [f, op, v] of q.where || []) {
    if (!pathOk(f)) throw new Rifiuto("campo non valido", 400);
    if (op === "array-contains") {
      dove.push(`EXISTS (SELECT 1 FROM json_each(data,'$.${f}') WHERE value = ?)`);
      bind.push(valore(v));
    } else if (["==", "!=", ">", ">=", "<", "<="].includes(op)) {
      dove.push(`${campo(f)} ${op === "==" ? "=" : op === "!=" ? "<>" : op} ?`);
      bind.push(valore(v));
    } else throw new Rifiuto("operatore non valido", 400);
  }
  let sql = `SELECT id, data, ver FROM docs WHERE ${dove.join(" AND ")}`;
  if (q.orderBy && q.orderBy[0]) {
    if (!pathOk(q.orderBy[0])) throw new Rifiuto("campo non valido", 400);
    sql += ` ORDER BY ${campo(q.orderBy[0])} ${q.orderBy[1] === "desc" ? "DESC" : "ASC"}`;
  }
  sql += ` LIMIT ${Math.min(Math.max(parseInt(q.limit, 10) || 1000, 1), 2000)}`;
  const { results } = await env.DB.prepare(sql).bind(...bind).all();
  return results.map((r) => ({ id: r.id, data: JSON.parse(r.data), ver: r.ver }));
}

// ------------------------------------------------------- permessi (come firestore.rules)
const isOwner = (s) => OWNER_IDS.includes(s.id);
const isManager = (s) => isOwner(s) || HIGH_RANK.test(s.qualifica || "");
async function accessoAttivo(env, col, id) {
  const d = await leggi(env, col, id);
  return Boolean(d && d.data.active === true);
}
const isHrMember = async (env, s) => isOwner(s) || s.roles.includes(ROLE_ADDETTO) || (await accessoAttivo(env, "hrAccess", s.id));
const isStaff = async (env, s) => isOwner(s) || s.roles.includes(ROLE_ADDETTO) || s.roles.includes(ROLE_FUNZIONARIO) || (await accessoAttivo(env, "staffAccess", s.id));

async function puoLeggere(env, s, col, id) {
  const libere = ["roster", "meta", "gerarchiaFoglio", "hrAccess", "invAccess", "staffAccess", "hrEquipment", "staffShifts", "presence", "regulations", "regolamento", "regConfig", "agentPhotos", "notifications", "notifState", "reports", "formReviews", "reportConfig", "pratiche"];
  if (libere.includes(col)) return true;
  if (col === "hrConfig") return id === "equipCounter" || (await isHrMember(env, s)) || (await isStaff(env, s));
  if (col === "appUsage" || col === "auditLog") return isOwner(s);
  return false;
}

const AMMESSE_APPUSAGE = ["nome", "matricola", "platform", "standalone", "lastSeenAt", "lastStandaloneAt", "installedAt", "lastLoginAt"];
const tsOk = (v) => v && typeof v === "object" && typeof v.__ts === "number";
const minuti = (t) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(t || "") ? true : false);
const giorno = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");

// i link "su Discord" portano solo a Discord
const cambiaLink = (old, next) => Boolean(next.discordUrl) && next.discordUrl !== old?.discordUrl && !/^https:\/\/(?:[a-z]+\.)?discord\.com\//.test(next.discordUrl);

// Controlla una scrittura già calcolata. old = documento prima (o null), next = dopo.
async function puoScrivere(env, s, w, now) {
  const { op, col, id, old, next } = w;
  const nega = (m) => {
    throw new Rifiuto(`${col}/${id}: ${m || "non permesso"}`);
  };
  if (op === "delete") return nega("eliminazione non permessa");
  if (cambiaLink(old, next)) return nega("link non valido");
  const cambiati = old ? Object.keys(next).filter((k) => JSON.stringify(next[k]) !== JSON.stringify(old[k])) : Object.keys(next);
  switch (col) {
    case "hrAccess":
    case "invAccess":
    case "staffAccess":
      if (!isOwner(s)) nega("solo il responsabile");
      return;
    case "hrConfig":
      if (id === "main") {
        if (!isOwner(s)) nega("solo il responsabile");
        return;
      }
      if (id === "equipCounter") {
        if (next.by !== s.id) nega("by non corrisponde");
        if (!(Number.isInteger(next.value) && next.value >= 0)) nega("valore non valido");
        if (isOwner(s)) return;
        if ((await isHrMember(env, s)) && next.value === (old ? old.value || 0 : 0) + 1) return;
        return nega();
      }
      return nega();
    case "hrEquipment": {
      const isNew = !old;
      if (isNew) {
        if (!(await isHrMember(env, s))) nega("serve l'accesso a Risorse Umane");
        next.by = s.id;
        if (!(Number.isInteger(next.number) && String(next.number) === id && next.status === "pending")) nega("consegna non valida");
        return;
      }
      if (next.deleted === true && old.deleted !== true) {
        if (!isOwner(s)) nega("solo il responsabile elimina");
        return;
      }
      const esitoSolo = cambiati.every((k) => ["status", "by", "messageId"].includes(k));
      if (esitoSolo && (await isHrMember(env, s)) && old.by === s.id && ["sent", "error"].includes(next.status)) {
        if (next.messageId !== undefined && !/^[0-9]{5,25}$/.test(next.messageId)) nega("messageId non valido");
        return;
      }
      if (isOwner(s)) return;
      const entro = old.createdAt && tsOk(old.createdAt) && now < old.createdAt.__ts + 15 * 60000;
      if (old.by === s.id && (await isHrMember(env, s)) && (old.edits || 0) === 0 && old.status !== "pending" && entro) return;
      return nega();
    }
    case "staffShifts": {
      if (!old) {
        if (!((await isHrMember(env, s)) || (await isStaff(env, s)))) nega("serve il ruolo Addetto o Funzionario");
        next.by = s.id;
        if (!["addetti", "funzionari"].includes(next.tipo)) nega("tipo non valido");
        if (!giorno(next.date) || !minuti(next.start) || !minuti(next.end)) nega("data o orari non validi");
        if (!(Number.isInteger(next.minutes) && next.minutes >= 1 && next.minutes <= 1440)) nega("minuti non validi");
        if (typeof next.rapporto !== "string" || next.rapporto.length > 3500) nega("rapporto troppo lungo");
        return;
      }
      if (next.deleted === true && old.deleted !== true) {
        if (!isOwner(s)) nega("solo il responsabile elimina");
        return;
      }
      // modifica del proprio turno: una volta sola, entro 24 ore
      const entro = old.createdAt && tsOk(old.createdAt) && now < old.createdAt.__ts + 24 * 3600000;
      const permessi = ["date", "start", "end", "minutes", "rapporto", "messageId", "editedAt", "editCount", "editedBy"];
      if (old.by === s.id && !old.deleted && (old.editCount || 0) === 0 && entro && cambiati.every((k) => permessi.includes(k)) && next.editCount === 1) {
        if (!giorno(next.date) || !minuti(next.start) || !minuti(next.end)) nega("data o orari non validi");
        return;
      }
      return nega();
    }
    case "reportConfig":
      if (id !== "main" || !isOwner(s)) nega("solo il responsabile");
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(next.webAppUrl || "")) nega("indirizzo non valido");
      return;
    case "reports": {
      const RATING = ["", "eccellente", "corretto", "parziale", "errato"];
      const ESITI = ["approved", "revise", "rejected"];
      if (!old) {
        if (next.by !== s.id) nega("by non corrisponde");
        if (next.status !== "submitted" || next.revision !== 1) nega("rapporto non valido");
        if (!tsOk(next.createdAt) || !tsOk(next.updatedAt)) nega("date non valide");
        if (["rating", "reviewedBy", "reviewedNome", "reviewNote", "reviewedAt", "discordUrl", "reviewEdits"].some((k) => k in next)) nega("la valutazione la scrive chi revisiona");
        return;
      }
      const solo = (lista) => cambiati.every((k) => lista.includes(k));
      // prima valutazione
      if (old.status === "submitted" && ESITI.includes(next.status) && solo(["status", "rating", "reviewedBy", "reviewedNome", "reviewNote", "reviewedAt", "discordUrl", "reviewEdits", "batch"])) {
        if (!(await isStaff(env, s)) || next.reviewedBy !== s.id) nega("solo Addetti e Funzionari");
        if (next.reviewedBy === old.by) nega("non sul proprio rapporto");
        if (!RATING.includes(next.rating || "") || (next.reviewEdits || 0) !== 0 || String(next.reviewNote || "").length > 1000) nega("valutazione non valida");
        return;
      }
      // una sola modifica della valutazione, stesso revisore, entro 15 minuti
      if (ESITI.includes(old.status) && ESITI.includes(next.status) && solo(["status", "rating", "reviewNote", "discordUrl", "reviewEdits", "reviewEditedBy", "reviewEditedAt"])) {
        if (s.id !== old.reviewedBy || next.reviewEditedBy !== old.reviewedBy) nega("solo chi ha valutato");
        if ((old.reviewEdits || 0) !== 0 || next.reviewEdits !== 1) nega("già modificata");
        if (!(tsOk(old.reviewedAt) && now < old.reviewedAt.__ts + 15 * 60000)) nega("tempo scaduto");
        if (!RATING.includes(next.rating || "") || String(next.reviewNote || "").length > 1000) nega("valutazione non valida");
        return;
      }
      // annullamento: solo il responsabile
      if (ESITI.includes(old.status) && next.status === "submitted" && solo(["status", "rating", "reviewNote", "discordUrl", "reviewEdits", "annulledBy", "annulledAt"])) {
        if (!isOwner(s) || next.annulledBy !== s.id) nega("solo il responsabile");
        return;
      }
      // chi ha scritto il rapporto lo corregge dopo una richiesta di revisione
      if (old.status === "revise" && next.status === "submitted" && solo(["type", "title", "date", "place", "involved", "body", "start", "end", "desk", "status", "revision", "updatedAt"])) {
        if (old.by !== s.id) nega("solo l'autore");
        if (next.revision !== (old.revision || 1) + 1) nega("revisione non valida");
        return;
      }
      return nega();
    }
    case "formReviews": {
      const RATING = ["", "eccellente", "corretto", "parziale", "errato"];
      const ESITI = ["approved", "revise", "rejected"];
      const valida = (d) =>
        ESITI.includes(d.status) && RATING.includes(d.rating || "") && typeof d.author === "string" && d.author.length <= 25 && typeof d.reviewedNome === "string" && String(d.reviewNote || "").length <= 1000 && String(d.discordUrl || "").length <= 200 && String(d.batch || "").length <= 40;
      const nuova = () => {
        if (!valida(next) || next.reviewedBy !== s.id || next.reviewedBy === next.author) nega("valutazione non valida");
      };
      if (!old) {
        if (!(await isStaff(env, s))) nega("solo Addetti e Funzionari");
        return nuova();
      }
      if (old.status === "annulled") {
        if (!(await isStaff(env, s))) nega("solo Addetti e Funzionari");
        return nuova();
      }
      if (ESITI.includes(old.status) && next.status === "annulled") {
        if (!isOwner(s) || next.annulledBy !== s.id || next.author !== old.author) nega("solo il responsabile");
        return;
      }
      if (ESITI.includes(old.status) && ESITI.includes(next.status)) {
        if (s.id !== old.reviewedBy || next.reviewedBy !== old.reviewedBy || next.author !== old.author) nega("solo chi ha valutato");
        if (!valida(next) || (old.edits || 0) !== 0 || next.edits !== 1) nega("modifica non valida");
        if (!(tsOk(old.reviewedAt) && now < old.reviewedAt.__ts + 15 * 60000)) nega("tempo scaduto");
        return;
      }
      return nega();
    }
    case "pratiche": {
      const no = controllaPratica(s, old, next, cambiati);
      if (no) nega(no);
      return;
    }
    case "appUsage":
      if (id !== s.id) nega("solo il proprio");
      if (Object.keys(next).some((k) => !AMMESSE_APPUSAGE.includes(k))) nega("campi non ammessi");
      return;
    case "presence":
      if (id !== s.id) nega("solo il proprio");
      return;
    case "agentPhotos":
      if (id !== s.id && !isManager(s)) nega();
      return;
    case "regulations":
    case "regolamento":
    case "regConfig":
      if (!isManager(s)) nega("solo la dirigenza");
      return;
    case "auditLog":
    case "notifications":
      if (old) nega("non modificabile");
      if (next.by !== s.id) nega("by non corrisponde");
      next.byNome = s.nome;
      return;
    case "notifState":
      if (id !== s.id) nega("solo il proprio");
      return;
    default:
      return nega("raccolta non attiva");
  }
}

// ----------------------------------------------------- valori speciali nelle scritture
const oggettoSemplice = (v) => v && typeof v === "object" && !Array.isArray(v) && !("__ts" in v) && !("__op" in v);
function risolvi(old, valori, now, profondo = false) {
  const out = { ...old };
  for (const [k, v] of Object.entries(valori)) {
    if (v && typeof v === "object" && v.__op) {
      if (v.__op === "serverTimestamp") out[k] = { __ts: now };
      else if (v.__op === "arrayUnion") {
        const a = Array.isArray(out[k]) ? [...out[k]] : [];
        for (const x of v.v) if (!a.some((y) => JSON.stringify(y) === JSON.stringify(x))) a.push(x);
        out[k] = a;
      } else if (v.__op === "arrayRemove") {
        const rm = v.v.map((x) => JSON.stringify(x));
        out[k] = (Array.isArray(out[k]) ? out[k] : []).filter((y) => !rm.includes(JSON.stringify(y)));
      } else if (v.__op === "delete") delete out[k];
    } else if (oggettoSemplice(v)) {
      out[k] = risolvi(profondo && oggettoSemplice(out[k]) ? out[k] : {}, v, now, profondo);
    } else out[k] = v;
  }
  return out;
}
function impostaPercorso(obj, percorso, v) {
  const parti = percorso.split(".");
  if (!pathOk(percorso) || parti.some((p) => VIETATI.has(p))) throw new Rifiuto("campo non valido", 400);
  let o = obj;
  for (let i = 0; i < parti.length - 1; i++) {
    if (!o[parti[i]] || typeof o[parti[i]] !== "object") o[parti[i]] = {};
    o = o[parti[i]];
  }
  o[parti[parti.length - 1]] = v;
}

async function scrivi(env, s, body) {
  const now = Date.now();
  const ops = Array.isArray(body.ops) ? body.ops : [];
  if (!ops.length || ops.length > 20) throw new Rifiuto("operazioni non valide", 400);
  // Se qualcosa che il sito aveva letto è cambiato nel frattempo, si riprova (come una transazione).
  for (const rd of body.reads || []) {
    if (!colOk(rd.col) || !idOk(rd.id)) throw new Rifiuto("lettura non valida", 400);
    const cur = await leggi(env, rd.col, rd.id);
    if ((cur ? cur.ver : 0) !== (rd.ver || 0)) throw new Rifiuto("conflitto: il dato è cambiato nel frattempo, riprova", 409);
  }
  const stmt = [];
  const ids = [];
  const visti = new Map();
  for (const o of ops) {
    if (!colOk(o.col)) throw new Rifiuto("raccolta non valida", 400);
    const id = o.op === "add" ? crypto.randomUUID().replace(/-/g, "").slice(0, 20) : o.id;
    if (!idOk(id)) throw new Rifiuto("id non valido", 400);
    const chiave = `${o.col}/${id}`;
    const prima = visti.has(chiave) ? visti.get(chiave) : await leggi(env, o.col, id);
    const old = prima ? prima.data : null;
    let next;
    if (o.op === "update") {
      if (!old) throw new Rifiuto(`${chiave}: non esiste`, 404);
      next = { ...old };
      for (const [k, v] of Object.entries(o.data || {})) {
        if (k.includes(".")) impostaPercorso(next, k, v && v.__op ? risolvi({}, { x: v }, now).x : v);
        else Object.assign(next, risolvi(next, { [k]: v }, now));
      }
    } else if (o.op === "set") {
      next = o.merge && old ? risolvi(old, o.data || {}, now, true) : risolvi({}, o.data || {}, now);
    } else if (o.op === "add") {
      next = risolvi({}, o.data || {}, now);
    } else throw new Rifiuto("operazione non valida", 400);
    await puoScrivere(env, s, { op: o.op, col: o.col, id, old, next }, now);
    visti.set(chiave, { data: next });
    ids.push(id);
    const dati = JSON.stringify(next);
    if (dati.length > 200000) throw new Rifiuto("documento troppo grande", 413);
    if (!prima) {
      // creazione: fallisce se esiste già (stesso id preso nel frattempo)
      stmt.push(env.DB.prepare("INSERT INTO docs (col,id,data,ver,created_at,updated_at) VALUES (?,?,?,1,?,?)").bind(o.col, id, dati, now, now));
    } else {
      const atteso = (body.reads || []).find((r) => r.col === o.col && r.id === id);
      const ver = atteso && atteso.ver ? atteso.ver : prima.ver;
      stmt.push(env.DB.prepare("UPDATE docs SET data=?, ver=ver+1, updated_at=? WHERE col=? AND id=? AND ver=?").bind(dati, now, o.col, id, ver));
      stmt.push(env.DB.prepare("INSERT INTO guard (x) SELECT CASE WHEN changes()=1 THEN 1 ELSE 0 END"));
    }
  }
  try {
    await env.DB.batch(stmt);
  } catch (e) {
    throw new Rifiuto("conflitto: il dato è cambiato nel frattempo, riprova", 409);
  }
  return ids;
}

// ---------------------------------------------------------------- accesso con Discord
// Legge i ruoli del membro. Discord ogni tanto risponde 429/5xx: si riprova, e se non si riesce
// il login viene rifiutato (meglio riprovare che salvare una sessione senza ruoli).
async function ruoliDiscord(h) {
  for (let i = 0; i < 4; i++) {
    try {
      const mr = await fetch(`https://discord.com/api/users/@me/guilds/${GUILD_ID}/member`, { headers: h });
      if (mr.ok) return (await mr.json()).roles || [];
      if (mr.status === 404 || mr.status === 403) return []; // non e' nel server
      const attesa = mr.status === 429 ? Math.min(2500, (Number(mr.headers.get("retry-after")) || 1) * 1000) : 400 * (i + 1);
      await new Promise((ok) => setTimeout(ok, attesa));
    } catch {
      await new Promise((ok) => setTimeout(ok, 400 * (i + 1)));
    }
  }
  throw new Rifiuto("Discord non risponde: non riesco a leggere i ruoli, riprova tra qualche secondo", 503);
}
async function accedi(env, body) {
  const token = String(body.token || "");
  if (Object.hasOwn(env, "DEV_FAKE_LOGIN") && env.DEV_FAKE_LOGIN === "1" && token.startsWith("dev:")) {
    // solo per le prove in locale: "dev:<ID>:<ruoli separati da virgola>"
    const [, id, ruoli] = token.split(":");
    const r = await leggi(env, "roster", id);
    if (!r) return { reason: "not_found" };
    const roles = (ruoli || "").split(",").filter(Boolean);
    const sessione = { id, nome: r.data.nome, matricola: r.data.matricola, qualifica: r.data.qualifica, roles, exp: Date.now() + SESSION_MS };
    return { profile: { discordId: id, username: "dev", avatar: null, nome: r.data.nome, matricola: r.data.matricola, qualifica: r.data.qualifica, roleIds: roles }, sessione, durata: SESSION_MS };
  }
  if (token.length < 20 || token.length > 200) throw new Rifiuto("token non valido", 400);
  const h = { Authorization: `Bearer ${token}` };
  const ur = await fetch("https://discord.com/api/users/@me", { headers: h });
  if (!ur.ok) throw new Rifiuto("accesso Discord non valido", 401);
  const user = await ur.json();
  const roles = await ruoliDiscord(h);
  const r = await leggi(env, "roster", user.id);
  if (!r) return { reason: "not_found" };
  if (r.data.disabled) return { reason: "denied" };
  const durata = body.remember ? REMEMBER_MS : SESSION_MS;
  const sessione = { id: user.id, nome: r.data.nome, matricola: r.data.matricola, qualifica: r.data.qualifica, roles, exp: Date.now() + durata };
  const profile = {
    discordId: user.id,
    username: user.username,
    avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png` : null,
    nome: r.data.nome,
    matricola: r.data.matricola,
    qualifica: r.data.qualifica,
    roleIds: roles,
  };
  return { profile, sessione, durata };
}

// ---------------------------------------------------------------- sito statico (KV)
const TIPI = { zip: "application/zip", exe: "application/octet-stream", html: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", json: "application/json", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", svg: "image/svg+xml", ico: "image/x-icon", webp: "image/webp", woff2: "font/woff2", woff: "font/woff", txt: "text/plain; charset=utf-8", webmanifest: "application/manifest+json", map: "application/json" };
// "/area" quando la dashboard è aperta da polizia-iprp.com/area, altrimenti ""
const cartella = (url) => (/^\/area(\/|$)/.test(url.pathname) ? "/area" : "");
async function servi(env, url) {
  let chiave = decodeURIComponent(url.pathname);
  const area = cartella(url); // versione su polizia-iprp.com/area: stessi file, sotto /area nel KV
  if (area && chiave === area) chiave += "/";
  if (chiave.endsWith("/")) chiave += "index.html";
  let ext = (chiave.split(".").pop() || "").toLowerCase();
  if (chiave.startsWith(`${area}/download/`)) chiave = chiave.slice(area.length); // i programmi da scaricare stanno in un posto solo
  let corpo = await env.SITE.get(chiave, "arrayBuffer");
  if (!corpo && !chiave.includes(".")) {
    corpo = await env.SITE.get(chiave + ".html", "arrayBuffer");
    if (corpo) ext = "html";
  }
  if (!corpo) {
    // percorso dell'app (SPA): sempre la pagina principale
    if (chiave.includes(".") && !chiave.endsWith(".html")) return new Response("Non trovato", { status: 404 });
    corpo = await env.SITE.get(`${area}/index.html`, "arrayBuffer");
    ext = "html";
    if (!corpo) return new Response("Sito non caricato", { status: 503 });
  }
  const download = chiave.startsWith("/download/");
  if (download) ext = "zip";
  const immutabile = chiave.startsWith(`${area}/_next/static/`);
  return new Response(corpo, {
    headers: {
      "Content-Type": TIPI[ext] || "application/octet-stream",
      "Cache-Control": immutabile ? "public, max-age=31536000, immutable" : "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
      "Strict-Transport-Security": "max-age=31536000",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      ...(download ? { "Content-Disposition": `attachment; filename="${chiave.split("/").pop()}"` } : {}),
    },
  });
}

// ---------------------------------------------------------------- router
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const area = cartella(url);
    if (!url.pathname.startsWith(`${area}/api/`)) return servi(env, url);
    url.pathname = url.pathname.slice(area.length);
    try {
      if (request.method === "POST") {
        const origin = request.headers.get("Origin");
        if (origin && origin !== url.origin) return errore(403, "origine non consentita");
      }
      if (url.pathname === "/api/login" && request.method === "POST") {
        const out = await accedi(env, await leggiCorpo(request));
        if (out.reason) return json({ reason: out.reason });
        const cookie = `sid=${await firma(env, out.sessione)}; Path=${area || "/"}; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor(out.durata / 1000)}`;
        return json({ profile: out.profile, expires: out.sessione.exp }, 200, { "Set-Cookie": cookie });
      }
      if (url.pathname === "/api/logout") {
        return json({ ok: true }, 200, { "Set-Cookie": `sid=; Path=${area || "/"}; HttpOnly; Secure; SameSite=Lax; Max-Age=0` });
      }
      // aggiornamento a richiesta dal foglio Google (lo fa già il giro automatico): si entra solo con il codice SYNC_TOKEN
      if (url.pathname === "/api/sync/foglio" && request.method === "POST") {
        const t = request.headers.get("X-Sync-Token") || "";
        const atteso = env.SYNC_TOKEN || "";
        let uguale = atteso.length >= 24 && t.length === atteso.length;
        if (uguale) {
          let diff = 0;
          for (let i = 0; i < t.length; i++) diff |= t.charCodeAt(i) ^ atteso.charCodeAt(i);
          uguale = diff === 0;
        }
        if (!uguale) return errore(401, "codice non valido");
        return json(await sincronizza(env));
      }
      // lettura pubblica per lo script Google del modulo rapporti (stessi dati che prima erano pubblici su Firestore)
      const pub = url.pathname.match(/^\/api\/pub\/([A-Za-z]+)\/([^/]+)$/);
      if (pub && request.method === "GET") {
        if (!["roster", "staffAccess", "formReviews", "reports"].includes(pub[1])) return errore(403, "non permesso");
        const d = await leggi(env, pub[1], decodeURIComponent(pub[2]));
        return d ? json({ exists: true, data: d.data }) : json({ exists: false });
      }
      const s = await leggiSessione(env, request);
      if (!s) return errore(401, "accesso richiesto");
      // chi viene disabilitato o tolto dal personale esce subito; nome e qualifica sono quelli di adesso, non del login
      const attuale = await leggi(env, "roster", s.id);
      if (!attuale || attuale.data.disabled) return errore(401, "accesso non più attivo");
      Object.assign(s, { nome: attuale.data.nome, matricola: attuale.data.matricola, qualifica: attuale.data.qualifica });
      if (url.pathname === "/api/me") return json({ id: s.id, nome: s.nome, matricola: s.matricola, qualifica: s.qualifica, roleIds: s.roles, expires: s.exp });
      const body = request.method === "POST" ? await leggiCorpo(request) : {};
      if (url.pathname === "/api/get") {
        if (!colOk(body.col) || !idOk(body.id)) return errore(400, "richiesta non valida");
        if (!(await puoLeggere(env, s, body.col, body.id))) return errore(403, `${body.col}: lettura non permessa`);
        const d = body.col === "pratiche" ? await trovaPratica(env, body.id) : await leggi(env, body.col, body.id);
        return json(d ? { exists: true, data: d.data, ver: d.ver } : { exists: false });
      }
      if (url.pathname === "/api/q") {
        if (!colOk(body.col)) return errore(400, "richiesta non valida");
        if (!(await puoLeggere(env, s, body.col, null))) return errore(403, `${body.col}: lettura non permessa`);
        return json({ docs: await cerca(env, body) });
      }
      if (url.pathname === "/api/ai" && request.method === "POST") {
        // disattivato per ora: si riattiva con la variabile AI_ATTIVA=1
        if (env.AI_ATTIVA !== "1") return errore(404, "Assistente AI disattivato");
        // risposta a flusso: una riga JSON per ogni passo (cerco su..., fonti) e l'ultima con la risposta
        const { readable, writable } = new TransformStream();
        const w = writable.getWriter();
        const enc = new TextEncoder();
        const scrivi = (o) => w.write(enc.encode(JSON.stringify(o) + "\n")).catch(() => {});
        ctx.waitUntil(
          (async () => {
            try {
              const out = await rispondiAi(env, s, body, scrivi);
              await scrivi(out.errore ? { t: "errore", testo: out.errore, status: out.status || 400 } : { t: "fine", ...out });
            } catch {
              await scrivi({ t: "errore", testo: "Errore del server: riprova.", status: 500 });
            }
            await w.close().catch(() => {});
          })()
        );
        return new Response(readable, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
      }
      // richieste della Gerarchia: elenco oppure, con id ed esito, valutazione. Chi può entrare lo decide gerarchia-richieste
      if (url.pathname === "/api/gerarchia" && request.method === "POST") {
        if (!env.GERARCHIA) return errore(503, "Richieste Gerarchia non ancora collegate");
        const out = body.id ? await env.GERARCHIA.valuta(s.id, String(body.id), String(body.esito || "")) : await env.GERARCHIA.elenco(s.id);
        if (out.errore === "riservato") return errore(403, "riservato ai valutatori");
        return json(out);
      }
      // prenotazioni della Questura: chi gestisce cosa lo decidono i ruoli Discord (lib/prenotazioni.js, controllo in prenotazioni-questura)
      if (url.pathname === "/api/prenotazioni" && request.method === "POST") {
        if (!env.PRENOTAZIONI) return errore(503, "Prenotazioni non ancora collegate");
        const chi = { id: s.id, nome: s.nome, ruoli: s.roles };
        const out = body.id ? await env.PRENOTAZIONI.valuta(chi, String(body.id), String(body.esito || "")) : await env.PRENOTAZIONI.elenco(chi);
        if (out.errore === "riservato") return errore(403, "serve il ruolo del servizio");
        return json(out);
      }
      if (url.pathname === "/api/write") {
        const ids = await scrivi(env, s, body);
        // avviso su Discord degli aggiornamenti delle pratiche (lo manda il Worker dello Sportello)
        if (env.SPORTELLO) {
          for (const o of body.ops.filter((x) => x.col === "pratiche")) {
            ctx.waitUntil(
              leggi(env, "pratiche", o.id)
                .then((p) => {
                  const u = p.data.aggiornamenti[p.data.aggiornamenti.length - 1];
                  return env.SPORTELLO.logPratica({ codice: o.id, stato: u.stato, nota: u.nota, agente: s.nome, assegnataA: p.data.assegnataA || "" });
                })
                .catch((e) => console.error("Avviso pratica non inviato:", e && e.message))
            );
          }
        }
        return json({ ids });
      }
      return errore(404, "non trovato");
    } catch (e) {
      if (e instanceof Rifiuto) return errore(e.status, e.message);
      return errore(500, "errore del server");
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(sincronizza(env).then((e) => console.log("foglio", JSON.stringify(e)), (e) => console.error("foglio non sincronizzato:", e.message)));
  },
};

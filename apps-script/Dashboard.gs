/**
 * Collegamento Dashboard IPRP  <->  foglio "PDS - GESTIONE PERSONALE".
 *
 * INSTALLAZIONE (una volta sola, da chi gestisce il foglio):
 *  1. Nel foglio: Estensioni > Apps Script.
 *  2. A sinistra, accanto a "File", premi "+" > Script e chiamalo "Dashboard".
 *     NON cancellare il codice che c'è già: questo file si aggiunge.
 *  3. Incolla tutto questo testo nel nuovo file e premi Salva.
 *  4. In alto scegli la funzione "prova" e premi Esegui: Google chiede di
 *     autorizzare lo script (Avanzate > Vai al progetto > Consenti).
 *  5. Esegui il deployment > Nuovo deployment > (ingranaggio) App web:
 *       Esegui come: Me    Chi ha accesso: Chiunque
 *     Premi Esegui il deployment e copia l'URL che finisce con /exec.
 *  6. Nella dashboard: Promozioni > Collegamento al foglio > incolla l'URL.
 *
 * SICUREZZA: ogni richiesta porta il token del login Discord di chi usa la
 * dashboard. Lo script lo verifica con Discord, cerca quell'ID Discord nella
 * scheda "Gestione Personale PDS" e risponde solo al personale: l'elenco completo,
 * le spunte e "Attiva Funzione" solo alla dirigenza (da Vice Questore
 * Aggiunto in su) e al responsabile. Il foglio non va reso pubblico.
 *
 * "ATTIVA FUNZIONE" (M16): come nel foglio, le spunte si possono cambiare
 * solo con la funzione attiva. Ogni azione dalla dashboard conta come
 * attività per lo script già presente (controllaInattivita), che la spegne
 * dopo 5 minuti senza movimenti.
 *
 * Se aggiorni questo file: Esegui il deployment > Gestisci deployment >
 * (matita) > Versione: Nuova versione > Esegui il deployment (l'URL resta).
 *
 * RAPPORTI DI SERVIZIO: i rapporti di servizio scritti nella dashboard
 * vengono inviati anche al "MODULO RAPPORTO DI SERVIZIO" (Google Moduli).
 * Nome, ID Discord, matricola e qualifica arrivano da questo foglio, non da
 * chi scrive. Serve che chi pubblica lo script sia editor del modulo e che
 * dopo l'aggiornamento esegua di nuovo "prova" per autorizzare Google Moduli.
 */

const SHEET_PERSONALE = "Gestione Personale PDS";
const SHEET_VAGLIO = "Vaglio Promozioni";
const SHEET_LOG = "Registro Dashboard";
const OWNER_ID = "1387684968536477756";
const HIGH_RANK = /questore|dirigente|prefetto|capo della polizia/i;
const TICKS = ["Prima", "Seconda", "Terza", "Quarta"];
const FORM_RAPPORTO_ID = "1CGcFvVOVO2gfpik25VdGyqe6jqvm-c3HVMlVfBWDeSI";

function doGet() {
  return out({ ok: true, service: "IPRP Dashboard" });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return out({ ok: false, error: "bad_request" });
  }
  try {
    const user = whoAmI(req.token);
    if (!user) return out({ ok: false, error: "unauthorized" });
    if (req.action === "list") {
      if (!user.manager) return out({ ok: false, error: "forbidden" });
      return out(Object.assign({ ok: true, me: user }, board()));
    }
    if (req.action === "mine") {
      const b = board();
      return out({ ok: true, me: user, updatedAt: b.updatedAt, rows: b.rows.filter((r) => r.discordId === user.id) });
    }
    if (req.action === "tick") return out(tick(req, user));
    if (req.action === "funzione") return out(toggleFunzione(req, user));
    if (req.action === "schemaRapporto") return out(schemaRapporto());
    if (req.action === "rapporto") return out(inviaRapporto(req, user));
    if (req.action === "risposteRapporti") return out(risposteRapporti(req, user));
    if (req.action === "settimanaRapporti") return out(settimanaRapporti(req));
    return out({ ok: false, error: "unknown_action" });
  } catch (err) {
    return out({ ok: false, error: String((err && err.message) || err) });
  }
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toUpperCase();

// --- chi sta chiedendo -------------------------------------------------

function whoAmI(token) {
  if (!token || typeof token !== "string" || token.length > 200) return null;
  const cache = CacheService.getScriptCache();
  const key = "tok_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  let id = cache.get(key);
  if (!id) {
    const res = UrlFetchApp.fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: "Bearer " + token },
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) return null;
    id = String(JSON.parse(res.getContentText()).id || "");
    if (!id) return null;
    cache.put(key, id, 600);
  }
  const p = personale().byId[id];
  if (!p) return null;
  const owner = id === OWNER_ID;
  return { id: id, nome: p.nome, qualifica: p.qualifica, owner: owner, manager: owner || HIGH_RANK.test(p.qualifica) };
}

// --- scheda "Gestione Personale PDS" -----------------------------------

let personaleCache = null;
function personale() {
  if (personaleCache) return personaleCache;
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_PERSONALE);
  const values = sh.getDataRange().getDisplayValues();
  let h = -1;
  for (let i = 0; i < Math.min(values.length, 15); i++) {
    if (values[i].some((c) => norm(c) === "ID DISCORD")) {
      h = i;
      break;
    }
  }
  if (h < 0) throw new Error("Intestazione 'ID DISCORD' non trovata in " + SHEET_PERSONALE);
  const head = values[h].map(norm);
  const col = (name) => head.indexOf(name);
  const c = {
    nome: col("NOME E COGNOME"),
    id: col("ID DISCORD"),
    matricola: col("MATRICOLA"),
    stato: col("STATO"),
    assunzione: col("DATA DI ASSUNZIONE"),
    qualifica: col("QUALIFICA"),
    ultima: col("ULTIMA PROMOZIONE"),
  };
  const byId = {};
  const byName = {};
  for (let i = h + 1; i < values.length; i++) {
    const r = values[i];
    const id = String(r[c.id] || "").replace(/\D/g, "");
    const nome = String(r[c.nome] || "").trim();
    if (!id || !nome) continue;
    const p = {
      id: id,
      nome: nome,
      matricola: c.matricola >= 0 ? r[c.matricola] : "",
      stato: c.stato >= 0 ? r[c.stato] : "",
      assunzione: c.assunzione >= 0 ? r[c.assunzione] : "",
      qualifica: c.qualifica >= 0 ? r[c.qualifica] : "",
      ultima: c.ultima >= 0 ? r[c.ultima] : "",
    };
    byId[id] = p;
    byName[norm(nome)] = p;
  }
  personaleCache = { byId: byId, byName: byName };
  return personaleCache;
}

// --- scheda "Vaglio Promozioni" ----------------------------------------

function vaglioSheet() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SHEET_VAGLIO);
  if (!sh) throw new Error("Scheda '" + SHEET_VAGLIO + "' non trovata");
  return sh;
}

function vaglioColumns(head) {
  const h = head.map(norm);
  const col = (name) => h.indexOf(norm(name));
  const c = {
    nome: col("Nome"),
    grado: col("Grado"),
    ultima: col("Ultima Promozione"),
    stato: col("Stato"),
    giorni: col("Giorni passati"),
    vaglio: col("Promozioni al Vaglio"),
    ticks: {},
  };
  TICKS.forEach((t) => (c.ticks[t] = col(t)));
  return c;
}

function findFunzione(values) {
  for (let r = 0; r < values.length; r++) {
    for (let k = 0; k < values[r].length; k++) {
      if (norm(values[r][k]).indexOf("ATTIVA FUNZ") === 0) return { row: r + 2, col: k + 1 };
    }
  }
  return null;
}

function board() {
  const sh = vaglioSheet();
  const range = sh.getDataRange();
  const shown = range.getDisplayValues();
  const raw = range.getValues();
  const c = vaglioColumns(shown[0]);
  const people = personale();
  const rows = [];
  for (let i = 1; i < shown.length; i++) {
    const nome = String(shown[i][c.nome] || "").trim();
    if (!nome) continue;
    const p = people.byName[norm(nome)];
    const ticks = {};
    TICKS.forEach((t) => (ticks[t] = c.ticks[t] >= 0 ? raw[i][c.ticks[t]] === true : false));
    rows.push({
      row: i + 1,
      nome: nome,
      discordId: p ? p.id : "",
      matricola: p ? p.matricola : "",
      grado: shown[i][c.grado] || "",
      ultima: shown[i][c.ultima] || "",
      stato: shown[i][c.stato] || "",
      giorni: Number(String(shown[i][c.giorni] || "").replace(",", ".")) || 0,
      ticks: ticks,
      vaglio: c.vaglio >= 0 ? shown[i][c.vaglio] || "" : "",
    });
  }
  const f = findFunzione(shown);
  const funzione = f ? sh.getRange(f.row, f.col).getValue() === true : null;
  return { rows: rows, funzione: funzione, ticks: TICKS, updatedAt: new Date().toISOString() };
}

// --- scritture -----------------------------------------------------------

function tick(req, user) {
  if (!user.manager) return { ok: false, error: "forbidden" };
  if (TICKS.indexOf(req.col) < 0) return { ok: false, error: "bad_column" };
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = vaglioSheet();
    const f = findFunzione(sh.getDataRange().getDisplayValues());
    if (f && sh.getRange(f.row, f.col).getValue() !== true) return { ok: false, error: "funzione_off" };
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
    const c = vaglioColumns(head);
    const row = Number(req.row);
    if (!(row >= 2 && row <= sh.getLastRow())) return { ok: false, error: "bad_row" };
    // la riga deve essere ancora quella dell'agente (il foglio può essere riordinato)
    const nome = String(sh.getRange(row, c.nome + 1).getDisplayValue()).trim();
    if (norm(nome) !== norm(req.nome)) return { ok: false, error: "row_moved" };
    const cell = sh.getRange(row, c.ticks[req.col] + 1);
    const oldValue = cell.getValue();
    const value = req.value === true;
    cell.setValue(value);
    fireEditHandlers(cell, value, oldValue);
    touchActivity();
    logRow(user, "Spunta " + req.col + (value ? " attivata" : " tolta"), nome);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function toggleFunzione(req, user) {
  if (!user.manager) return { ok: false, error: "forbidden" };
  const sh = vaglioSheet();
  const f = findFunzione(sh.getDataRange().getDisplayValues());
  if (!f) return { ok: false, error: "not_found" };
  const cell = sh.getRange(f.row, f.col);
  const oldValue = cell.getValue();
  cell.setValue(req.value === true);
  fireEditHandlers(cell, req.value === true, oldValue);
  if (req.value === true) touchActivity();
  logRow(user, "Attiva Funzione: " + (req.value === true ? "sì" : "no"), "");
  return { ok: true };
}

// Le modifiche fatte da uno script non fanno scattare onEdit: le funzioni
// già presenti nel foglio (onEdit e trigger "Alla modifica") vengono
// chiamate qui come se la casella fosse stata spuntata a mano.
function fireEditHandlers(range, value, oldValue) {
  const e = {
    source: SpreadsheetApp.getActive(),
    range: range,
    value: value ? "TRUE" : "FALSE",
    oldValue: oldValue === true ? "TRUE" : oldValue === false ? "FALSE" : oldValue,
    authMode: ScriptApp.AuthMode.FULL,
    user: Session.getEffectiveUser(),
  };
  const names = {};
  if (typeof onEdit === "function") names.onEdit = true;
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getEventType() === ScriptApp.EventType.ON_EDIT) names[t.getHandlerFunction()] = true;
  });
  Object.keys(names).forEach((name) => {
    try {
      const fn = globalThis[name];
      if (typeof fn === "function") fn(e);
    } catch (err) {
      console.error("Errore in " + name + ": " + err);
    }
  });
}

// Stesso segnale di onSelectionChange nello script del foglio: l'uso della
// dashboard tiene accesa "Attiva Funzione" come l'uso del foglio.
function touchActivity() {
  try {
    PropertiesService.getUserProperties().setProperty("ultimoUso", Date.now().toString());
  } catch (err) {
    console.error("ultimoUso: " + err);
  }
}

function logRow(user, azione, agente) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEET_LOG);
  if (!sh) {
    sh = ss.insertSheet(SHEET_LOG);
    sh.appendRow(["Data", "Chi", "Azione", "Agente"]);
    sh.hideSheet();
  }
  sh.appendRow([new Date(), user.nome, azione, agente]);
}

// --- modulo "RAPPORTO DI SERVIZIO" --------------------------------------

// Solo lettere e numeri, minuscole: le domande del modulo hanno emoji e
// simboli davanti ("🧑‍✈️│Nome e Cognome:").
const plain = (s) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// A quale dato della dashboard corrisponde una domanda del modulo.
function campoDi(title) {
  const t = plain(title);
  if (t.indexOf("nome") >= 0 && t.indexOf("cognome") >= 0) return "nome";
  if (t.indexOf("discord") >= 0) return "discordId";
  if (t.indexOf("matricola") >= 0) return "matricola";
  if (t.indexOf("qualifica") >= 0 || t.indexOf("grado") >= 0) return "qualifica";
  if (t.indexOf("desk") >= 0) return "desk";
  if (t.indexOf("data") >= 0) return "data";
  if (t.indexOf("inizio") >= 0) return "inizio";
  if (t.indexOf("fine") >= 0) return "fine";
  if (t.indexOf("eventi") >= 0 || t.indexOf("descrizione") >= 0) return "eventi";
  return null;
}

function choicesOf(item) {
  const T = FormApp.ItemType;
  const type = item.getType();
  if (type === T.LIST) return item.asListItem().getChoices().map((c) => c.getValue());
  if (type === T.MULTIPLE_CHOICE) return item.asMultipleChoiceItem().getChoices().map((c) => c.getValue());
  if (type === T.CHECKBOX) return item.asCheckboxItem().getChoices().map((c) => c.getValue());
  return null;
}

function isRequired(item) {
  try {
    const T = FormApp.ItemType;
    const map = {};
    map[T.TEXT] = "asTextItem";
    map[T.PARAGRAPH_TEXT] = "asParagraphTextItem";
    map[T.DATE] = "asDateItem";
    map[T.TIME] = "asTimeItem";
    map[T.LIST] = "asListItem";
    map[T.MULTIPLE_CHOICE] = "asMultipleChoiceItem";
    map[T.CHECKBOX] = "asCheckboxItem";
    const fn = map[item.getType()];
    return fn ? item[fn]().isRequired() : false;
  } catch (err) {
    return false;
  }
}

// Le domande del modulo, per disegnare i campi giusti nella dashboard.
function schemaRapporto() {
  const form = FormApp.openById(FORM_RAPPORTO_ID);
  const items = form
    .getItems()
    .map((it) => ({ title: it.getTitle(), type: String(it.getType()), campo: campoDi(it.getTitle()), required: isRequired(it), choices: choicesOf(it) }))
    .filter((it) => it.campo);
  return { ok: true, title: form.getTitle(), items: items };
}

function sceltaPiuVicina(choices, value) {
  const v = plain(value);
  if (!v) return null;
  let best = null;
  choices.forEach((c) => {
    const p = plain(c);
    if (p === v) best = c;
    else if (!best && (p.indexOf(v) === 0 || v.indexOf(p) === 0)) best = c;
  });
  return best;
}

function inviaRapporto(req, user) {
  const p = personale().byId[user.id];
  const dati = {
    nome: p.nome,
    discordId: user.id,
    matricola: p.matricola,
    qualifica: p.qualifica,
    data: String(req.data || ""),
    inizio: String(req.inizio || ""),
    fine: String(req.fine || ""),
    desk: String(req.desk || "").slice(0, 200),
    eventi: String(req.eventi || "").slice(0, 12000),
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dati.data)) return { ok: false, error: "data_non_valida" };
  if (!dati.eventi.trim()) return { ok: false, error: "eventi_mancanti" };

  const T = FormApp.ItemType;
  const form = FormApp.openById(FORM_RAPPORTO_ID);
  const response = form.createResponse();
  const hm = (v) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(v);
    return m ? [Number(m[1]), Number(m[2])] : null;
  };

  for (const item of form.getItems()) {
    const campo = campoDi(item.getTitle());
    if (!campo) continue;
    const value = dati[campo];
    const type = item.getType();
    let r = null;
    if (type === T.TEXT) {
      if (value) r = item.asTextItem().createResponse(String(value));
    } else if (type === T.PARAGRAPH_TEXT) {
      if (value) r = item.asParagraphTextItem().createResponse(String(value));
    } else if (type === T.DATE) {
      const d = dati.data.split("-").map(Number);
      r = item.asDateItem().createResponse(new Date(d[0], d[1] - 1, d[2], 12, 0, 0));
    } else if (type === T.TIME) {
      const t = hm(value);
      if (t) r = item.asTimeItem().createResponse(t[0], t[1]);
    } else if (type === T.LIST || type === T.MULTIPLE_CHOICE) {
      const scelta = sceltaPiuVicina(choicesOf(item), value);
      if (scelta) r = type === T.LIST ? item.asListItem().createResponse(scelta) : item.asMultipleChoiceItem().createResponse(scelta);
      else if (campo === "qualifica") return { ok: false, error: "qualifica_non_nel_modulo", qualifica: value };
    } else if (type === T.CHECKBOX) {
      const scelta = sceltaPiuVicina(choicesOf(item), value);
      if (scelta) r = item.asCheckboxItem().createResponse([scelta]);
    }
    if (r) response.withItemResponse(r);
    else if (isRequired(item)) return { ok: false, error: "campo_mancante", campo: item.getTitle() };
  }

  response.submit();
  logRow(user, "Rapporto di servizio inviato al modulo", dati.data);
  return { ok: true };
}

// Risposte arrivate al modulo (anche quelle compilate direttamente su Google
// Moduli): la dirigenza le vede tutte, gli altri solo le proprie.
function risposteRapporti(req, user) {
  const form = FormApp.openById(FORM_RAPPORTO_ID);
  const limit = Math.min(Number(req.limit) || 200, 500);
  const all = form.getResponses();
  const rows = [];
  for (let i = all.length - 1; i >= 0 && rows.length < limit; i--) {
    const resp = all[i];
    const r = { id: resp.getId(), at: resp.getTimestamp().toISOString() };
    resp.getItemResponses().forEach((ir) => {
      const campo = campoDi(ir.getItem().getTitle());
      if (!campo) return;
      let v = ir.getResponse();
      if (Array.isArray(v)) v = v.join(", ");
      r[campo] = String(v == null ? "" : v);
    });
    const id = String(r.discordId || "").replace(/\D/g, "");
    if (!user.manager && id !== user.id) continue;
    r.discordId = id;
    rows.push(r);
  }
  return { ok: true, total: all.length, rows: rows };
}

// Rapporti di servizio di tutti gli operatori nei 7 giorni da "from"
// (lunedì, AAAA-MM-GG): quanti per giorno e quante ore. Solo numeri, nessun
// dato personale, quindi visibile a tutto il personale. In cache 5 minuti.
function settimanaRapporti(req) {
  const from = String(req.from || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return { ok: false, error: "data_non_valida" };
  const cache = CacheService.getScriptCache();
  const key = "sett_" + from;
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);

  const p = from.split("-").map(Number);
  const start = new Date(p[0], p[1] - 1, p[2]);
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    days.push(Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd"));
  }
  const idx = {};
  days.forEach((d, i) => (idx[d] = i));
  const out = days.map((d) => ({ date: d, reports: 0, minutes: 0 }));
  const operators = {};
  const toMin = (v) => {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(v || ""));
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  };

  // i rapporti si inviano anche giorni dopo il servizio: margine di 7 giorni
  const since = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7);
  const responses = FormApp.openById(FORM_RAPPORTO_ID).getResponses(since);
  responses.forEach((resp) => {
    const r = {};
    resp.getItemResponses().forEach((ir) => {
      const campo = campoDi(ir.getItem().getTitle());
      if (campo) r[campo] = ir.getResponse();
    });
    const day = /^\d{4}-\d{2}-\d{2}/.test(String(r.data || ""))
      ? String(r.data).slice(0, 10)
      : Utilities.formatDate(resp.getTimestamp(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    if (!(day in idx)) return;
    const a = toMin(r.inizio);
    const b = toMin(r.fine);
    const slot = out[idx[day]];
    slot.reports++;
    if (a !== null && b !== null) slot.minutes += b >= a ? b - a : b + 1440 - a;
    const who = String(r.discordId || r.nome || "").trim();
    if (who) operators[who] = true;
  });

  const result = {
    ok: true,
    days: out,
    totalReports: out.reduce((n, d) => n + d.reports, 0),
    totalMinutes: out.reduce((n, d) => n + d.minutes, 0),
    operators: Object.keys(operators).length,
  };
  cache.put(key, JSON.stringify(result), 300);
  return result;
}

// Da eseguire una volta dall'editor per autorizzare lo script.
function prova() {
  console.log("Modulo rapporti: " + FormApp.openById(FORM_RAPPORTO_ID).getTitle());
  const b = board();
  console.log("Righe nel Vaglio Promozioni: " + b.rows.length);
  console.log("Personale letto: " + Object.keys(personale().byId).length);
  console.log("Attiva Funzione: " + b.funzione);
  UrlFetchApp.fetch("https://discord.com/api/v10/gateway", { muteHttpExceptions: true });
}

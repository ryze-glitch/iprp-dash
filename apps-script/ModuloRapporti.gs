/**
 * Collegamento Dashboard IPRP  <->  "MODULO RAPPORTO DI SERVIZIO".
 *
 * Questo codice si AGGIUNGE allo script del modulo, accanto a quello che
 * c'è già (sendToDiscord, STEMMI_GRADI…): non toccare quel codice. Tutti i
 * nomi qui iniziano con DR_ / dr per non andare in conflitto. Va incollato
 * UNA volta sola (in un file a parte "Dashboard" oppure in fondo a quello
 * esistente, non in tutti e due).
 *
 * INSTALLAZIONE (una volta sola, da un editor del modulo):
 *  1. Apri il modulo in modifica > ⋮ (in alto a destra) > Editor di script.
 *  2. A sinistra, accanto a "File", premi "+" > Script e chiamalo "Dashboard".
 *  3. Incolla tutto questo testo nel nuovo file e premi Salva.
 *  4. In alto scegli la funzione "provaDashboard" e premi Esegui: Google
 *     chiede di autorizzare (Avanzate > Vai al progetto > Consenti).
 *  5. Esegui il deployment > Nuovo deployment > (ingranaggio) App web:
 *       Esegui come: Me    Chi ha accesso: Chiunque
 *     Premi Esegui il deployment e copia l'URL che finisce con /exec.
 *  6. Nella dashboard: Revisione Rapporti > Modulo Google > incolla l'URL.
 *
 * COSA FA: un rapporto di servizio scritto nella dashboard diventa una
 * risposta del modulo e viene pubblicato su Discord con sendToDiscord,
 * uguale a quelli compilati a mano. Google NON fa partire il trigger del
 * modulo per le risposte inviate da uno script, per questo sendToDiscord
 * viene chiamata da qui. La dashboard legge anche le risposte (elenco in
 * Revisione Rapporti e grafico della settimana in home).
 *
 * SICUREZZA: ogni richiesta porta il token del login Discord. Lo script lo
 * verifica con Discord e prende nome, matricola e qualifica dal roster della
 * dashboard: nessuno può compilare a nome di un altro. La dirigenza vede
 * tutte le risposte, gli altri solo le proprie.
 *
 * WEBHOOK (consigliato): in #rapporti > Modifica canale > Integrazioni >
 * Webhook > Nuovo webhook, copia il link e mettilo in Impostazioni progetto
 * > Proprietà dello script > DR_WEBHOOK_URL. Così le valutazioni hanno il
 * link al rapporto, compaiono anche dentro l'embed del rapporto e si possono
 * modificare/cancellare su Discord. Senza, tutto passa dal worker.
 *
 * REVISIONI SU DISCORD: senza webhook partono dal worker dei rapporti. Facoltativo, per la risposta "agganciata" al messaggio:
 * crea un bot (discord.com/developers > New Application > Bot > Reset
 * Token), invitalo nel server con i permessi Visualizza canale, Leggi
 * cronologia, Invia messaggi nel canale dei rapporti e metti il token in
 * Impostazioni progetto > Proprietà dello script > DR_BOT_TOKEN.
 *
 * Se aggiorni questo file: Esegui il deployment > Gestisci deployment >
 * (matita) > Versione: Nuova versione > Esegui il deployment (l'URL resta).
 */

// Versione di questo file: la dashboard avvisa se lo script del modulo è
// più vecchio (tenere uguale a FORM_SCRIPT_VERSION in useReportForm.js).
var DR_VERSIONE = "2026-10-06.2";
var DR_FORM_ID = "1CGcFvVOVO2gfpik25VdGyqe6jqvm-c3HVMlVfBWDeSI";
var DR_FIREBASE_PROJECT = "dash-pds";
var DR_OWNER_ID = "1387684968536477756";
var DR_HIGH_RANK = /questore|dirigente|prefetto|capo della polizia/i;

// Revisione: la valutazione va nel canale dei rapporti tramite lo stesso
// worker Cloudflare dei rapporti (CLOUDFLARE_WORKER_URL, nel codice del
// modulo). Se in Impostazioni progetto > Proprietà dello script c'è anche
// DR_BOT_TOKEN (token di un bot, mai nel codice), è il bot a rispondere
// direttamente al messaggio del rapporto e a controllare i ruoli veri del
// server. Revisionano solo Addetti e Funzionari.
var DR_CANALE_RAPPORTI = "1437502325093568602";
var DR_GUILD = "960929150808506368";
var DR_RUOLI_REVISORI = ["992000985381740544", "1063132285752332338"]; // Addetto, Funzionario
var DR_VALUTAZIONI = {
  eccellente: "😍   -  Rapporto Eccellente",
  corretto: "✅   -  Rapporto Corretto",
  parziale: "🔨   -  Rapporto Parzialmente Corretto",
  errato: "❌   -  Rapporto Completamente Errato",
};

function doGet() {
  return drOut({ ok: true, service: "IPRP Dashboard - Modulo Rapporti", versione: DR_VERSIONE });
}

function doPost(e) {
  var req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (err) {
    return drOut({ ok: false, error: "bad_request" });
  }
  try {
    var user = drWhoAmI(req.token);
    if (!user) return drOut({ ok: false, error: "unauthorized" });
    if (req.action === "schemaRapporto") return drOut(drSchema());
    if (req.action === "rapporto") return drOut(drInvia(req, user));
    if (req.action === "risposteRapporti") return drOut(drRisposte(req, user));
    if (req.action === "settimanaRapporti") return drOut(drSettimana(req));
    if (req.action === "revisione") return drOut(drRevisione(req, user));
    if (req.action === "annullaRevisione") return drOut(drAnnullaRevisione(req, user));
    if (req.action === "revisioneMultipla") return drOut(drRevisioneMultipla(req, user));
    return drOut({ ok: false, error: "unknown_action" });
  } catch (err) {
    return drOut({ ok: false, error: String((err && err.message) || err) });
  }
}

function drOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function drForm() {
  return FormApp.openById(DR_FORM_ID);
}

// --- chi sta chiedendo -------------------------------------------------

function drWhoAmI(token) {
  if (!token || typeof token !== "string" || token.length > 200) return null;
  var cache = CacheService.getScriptCache();
  var key = "drtok_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token));
  var id = cache.get(key);
  if (!id) {
    var res = UrlFetchApp.fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: "Bearer " + token },
      muteHttpExceptions: true,
    });
    if (res.getResponseCode() !== 200) return null;
    id = String(JSON.parse(res.getContentText()).id || "");
    if (!id) return null;
    cache.put(key, id, 600);
  }
  var pkey = "drrost_" + id;
  var p = null;
  var hit = cache.get(pkey);
  if (hit) p = JSON.parse(hit);
  else {
    p = drRoster(id);
    if (p) cache.put(pkey, JSON.stringify(p), 300);
  }
  if (!p) return null;
  var owner = id === DR_OWNER_ID;
  return { id: id, nome: p.nome, matricola: p.matricola, qualifica: p.qualifica, owner: owner, manager: owner || DR_HIGH_RANK.test(p.qualifica) };
}

// Scheda dell'agente nel roster della dashboard (lettura pubblica).
function drRoster(id) {
  var url =
    "https://firestore.googleapis.com/v1/projects/" + DR_FIREBASE_PROJECT + "/databases/(default)/documents/roster/" + encodeURIComponent(id);
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return null;
  var f = JSON.parse(res.getContentText()).fields || {};
  if (f.disabled && f.disabled.booleanValue) return null;
  function str(k) {
    return (f[k] && f[k].stringValue) || "";
  }
  return { nome: str("nome"), matricola: str("matricola"), qualifica: str("qualifica") };
}

// --- domande del modulo -------------------------------------------------

// Solo lettere e numeri, minuscole: le domande hanno emoji e simboli davanti.
function drPlain(s) {
  var t = String(s || "");
  if (t.normalize) t = t.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// A quale dato della dashboard corrisponde una domanda del modulo.
function drCampo(title) {
  var t = drPlain(title);
  if (t.indexOf("nome") >= 0 && t.indexOf("cognome") >= 0) return "nome";
  if (t.indexOf("discord") >= 0) return "discordId";
  if (t.indexOf("matricola") >= 0) return "matricola";
  if (t.indexOf("qualifica") >= 0 || t.indexOf("grado") >= 0) return "qualifica";
  if (t.indexOf("desk") >= 0) return "desk";
  if (t.indexOf("eventi") >= 0 || t.indexOf("descrizione") >= 0) return "eventi";
  if (t.indexOf("data") >= 0) return "data";
  if (t.indexOf("inizio") >= 0) return "inizio";
  if (t.indexOf("fine") >= 0) return "fine";
  return null;
}

function drTyped(item) {
  var T = FormApp.ItemType;
  var type = item.getType();
  if (type === T.TEXT) return item.asTextItem();
  if (type === T.PARAGRAPH_TEXT) return item.asParagraphTextItem();
  if (type === T.DATE) return item.asDateItem();
  if (type === T.TIME) return item.asTimeItem();
  if (type === T.LIST) return item.asListItem();
  if (type === T.MULTIPLE_CHOICE) return item.asMultipleChoiceItem();
  if (type === T.CHECKBOX) return item.asCheckboxItem();
  return null;
}

function drChoices(item) {
  var typed = drTyped(item);
  if (!typed || !typed.getChoices) return null;
  return typed.getChoices().map(function (c) {
    return c.getValue();
  });
}

function drRequired(item) {
  var typed = drTyped(item);
  try {
    return typed ? typed.isRequired() : false;
  } catch (err) {
    return false;
  }
}

function drScelta(choices, value) {
  var v = drPlain(value);
  if (!v || !choices) return null;
  var best = null;
  choices.forEach(function (c) {
    var p = drPlain(c);
    if (p === v) best = c;
    else if (!best && (p.indexOf(v) === 0 || v.indexOf(p) === 0)) best = c;
  });
  return best;
}

// Google Moduli a volte risponde "Failed to retrieve form data. Please wait
// and try again." quando riceve molte richieste di fila: si riprova da soli
// qualche volta prima di arrendersi.
function drRiprova(fn) {
  var ultimo;
  for (var i = 0; i < 4; i++) {
    try {
      return fn();
    } catch (err) {
      ultimo = err;
      Utilities.sleep(1500 * (i + 1));
    }
  }
  throw ultimo;
}

// Domande del modulo: cambiano raramente, restano in cache 6 ore.
function drSchema() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get("drschema_" + DR_VERSIONE);
  if (hit) return JSON.parse(hit);
  var out = drRiprova(function () {
    var form = drForm();
    var items = form
      .getItems()
      .map(function (it) {
        return { title: it.getTitle(), type: String(it.getType()), campo: drCampo(it.getTitle()), required: drRequired(it), choices: drChoices(it) };
      })
      .filter(function (it) {
        return it.campo;
      });
    return { ok: true, title: form.getTitle(), items: items };
  });
  cache.put("drschema_" + DR_VERSIONE, JSON.stringify(out), 21600);
  return out;
}

// --- invio di un rapporto dalla dashboard -----------------------------

function drHm(v) {
  var m = /^(\d{1,2}):(\d{2})/.exec(String(v || ""));
  return m ? [Number(m[1]), Number(m[2])] : null;
}

function drInvia(req, user) {
  var dati = {
    nome: user.nome,
    discordId: user.id,
    matricola: user.matricola,
    qualifica: user.qualifica,
    data: String(req.data || ""),
    inizio: String(req.inizio || ""),
    fine: String(req.fine || ""),
    desk: String(req.desk || "").slice(0, 200),
    eventi: String(req.eventi || "").slice(0, 12000),
  };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dati.data)) return { ok: false, error: "data_non_valida" };
  if (!dati.eventi.trim()) return { ok: false, error: "eventi_mancanti" };

  var T = FormApp.ItemType;
  var form = drForm();
  var response = form.createResponse();
  var items = form.getItems();

  for (var i = 0; i < items.length; i++) {
    var item = items[i];
    var campo = drCampo(item.getTitle());
    if (!campo) continue;
    var value = dati[campo];
    var type = item.getType();
    var typed = drTyped(item);
    var r = null;
    if (type === T.TEXT || type === T.PARAGRAPH_TEXT) {
      if (value) r = typed.createResponse(String(value));
    } else if (type === T.DATE) {
      var d = dati.data.split("-").map(Number);
      r = typed.createResponse(new Date(d[0], d[1] - 1, d[2], 12, 0, 0));
    } else if (type === T.TIME) {
      var t = drHm(value);
      if (t) r = typed.createResponse(t[0], t[1]);
    } else if (type === T.LIST || type === T.MULTIPLE_CHOICE) {
      var scelta = drScelta(drChoices(item), value);
      if (scelta) r = typed.createResponse(scelta);
      else if (campo === "qualifica") return { ok: false, error: "qualifica_non_nel_modulo", qualifica: value };
    } else if (type === T.CHECKBOX) {
      var spunta = drScelta(drChoices(item), value);
      if (spunta) r = typed.createResponse([spunta]);
    }
    if (r) response.withItemResponse(r);
    else if (drRequired(item)) return { ok: false, error: "campo_mancante", campo: item.getTitle() };
  }

  var sent = response.submit();
  // il prossimo elenco controlla subito le risposte nuove
  CacheService.getScriptCache().put("drforza", "1", 600);
  // Il trigger del modulo non parte per le risposte inviate da script:
  // la pubblicazione su Discord la facciamo qui, con lo stesso codice.
  var discord = false;
  if (typeof sendToDiscord === "function") {
    try {
      sendToDiscord({ response: sent });
      discord = true;
    } catch (err) {
      console.log("sendToDiscord: " + err);
    }
  }
  return { ok: true, discord: discord };
}

// --- lettura delle risposte -------------------------------------------
//
// Leggere le risposte da Google Moduli è lento (ogni domanda di ogni
// risposta è una chiamata). Il risultato resta in cache (a blocchi, senza
// limite di dimensione) ed è condiviso da tutti: si svuota e si rilegge da
// solo a ogni nuova risposta (trigger installato da provaDashboard) e
// quando un rapporto arriva dalla dashboard.

var DR_CACHE_SEC = 21600; // 6 ore: il trigger la tiene aggiornata
var DR_CHUNK = 90000;

function drCacheKey(days) {
  // la versione dello script nella chiave: un aggiornamento rilegge tutto
  return "drrows_" + DR_VERSIONE + "_" + days + "_" + (CacheService.getScriptCache().get("drver") || "0");
}

function drCacheGet(key) {
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get(key + "_n") || 0);
  if (!n) return null;
  var keys = [];
  for (var i = 0; i < n; i++) keys.push(key + "_" + i);
  var parts = cache.getAll(keys);
  var data = "";
  for (var j = 0; j < n; j++) {
    if (!parts[keys[j]]) return null;
    data += parts[keys[j]];
  }
  try {
    var blob = Utilities.newBlob(Utilities.base64Decode(data), "application/x-gzip");
    return JSON.parse(Utilities.ungzip(blob).getDataAsString());
  } catch (err) {
    return null;
  }
}

function drCachePut(key, value) {
  try {
    var data = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(value), "application/json")).getBytes());
    var map = {};
    var n = 0;
    for (var i = 0; i < data.length; i += DR_CHUNK) map[key + "_" + n++] = data.substring(i, i + DR_CHUNK);
    if (n > 40) return; // oltre ~3,5 MB compressi: meglio non tenerla
    map[key + "_n"] = String(n);
    CacheService.getScriptCache().putAll(map, DR_CACHE_SEC);
  } catch (err) {
    // cache non disponibile: si rilegge la prossima volta
  }
}

function drSvuotaCache() {
  CacheService.getScriptCache().put("drver", String(new Date().getTime()), 21600);
}

// Rilettura completa (per modifiche o cancellazioni fatte nel modulo): la
// fa il trigger orario installato da provaDashboard.
function drAggiornaCache() {
  drSvuotaCache();
  drRows(0);
}

// Trigger: a ogni risposta del modulo e, per sicurezza, ogni ora.
function drInstallaTrigger() {
  var form = drForm();
  var presenti = {};
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === "drAggiornaCache") presenti[String(t.getEventType())] = true;
  });
  if (!presenti[String(ScriptApp.EventType.ON_FORM_SUBMIT)]) ScriptApp.newTrigger("drAggiornaCache").forForm(form).onFormSubmit().create();
  if (!presenti[String(ScriptApp.EventType.CLOCK)]) ScriptApp.newTrigger("drAggiornaCache").timeBased().everyHours(1).create();
}

// Tutte le risposte, dalla più recente, tenute in cache. A ogni richiesta
// (al massimo ogni 20 secondi) si chiedono a Google solo quelle arrivate
// dopo l'ultima già letta: un rapporto nuovo compare subito senza rileggere
// tutto il modulo e senza dipendere dai trigger.
var DR_CONTROLLO_MS = 20000;

function drCampiModulo(form) {
  var campi = {};
  form.getItems().forEach(function (it) {
    var campo = drCampo(it.getTitle());
    if (campo) campi[it.getId()] = campo;
  });
  return campi;
}

function drRiga(resp, campi, n) {
  var r = { id: resp.getId(), at: resp.getTimestamp().toISOString(), n: n };
  var irs = resp.getItemResponses();
  for (var j = 0; j < irs.length; j++) {
    var campo = campi[irs[j].getItem().getId()];
    if (!campo) continue;
    var v = irs[j].getResponse();
    if (Array.isArray(v)) v = v.join(", ");
    r[campo] = String(v == null ? "" : v);
  }
  r.discordId = String(r.discordId || "").replace(/\D/g, "");
  return r;
}

function drTutte() {
  var key = drCacheKey(0);
  var stato = drCacheGet(key);
  var ora = new Date().getTime();
  var cache = CacheService.getScriptCache();
  var forza = cache.get("drforza");
  if (forza) cache.remove("drforza");
  if (stato && stato.rows && !forza && ora - stato.checkedAt < DR_CONTROLLO_MS) return stato.rows;
  var rows = drRiprova(function () {
    var form = drForm();
    var campi = drCampiModulo(form);
    if (stato && stato.rows) {
      var vecchie = stato.rows;
      var ultimo = vecchie.length ? new Date(vecchie[0].at) : new Date(0);
      var visti = {};
      vecchie.slice(0, 200).forEach(function (r) {
        visti[r.id] = true;
      });
      var n = vecchie.length ? vecchie[0].n || vecchie.length : 0;
      var nuove = [];
      form.getResponses(ultimo).forEach(function (resp) {
        if (visti[resp.getId()]) return;
        n++;
        nuove.unshift(drRiga(resp, campi, n));
      });
      return nuove.concat(vecchie);
    }
    var list = form.getResponses();
    var out = [];
    for (var i = list.length - 1; i >= 0; i--) out.push(drRiga(list[i], campi, i + 1));
    return out;
  });
  drCachePut(key, { rows: rows, checkedAt: ora });
  return rows;
}

// Risposte degli ultimi "days" giorni (0 = tutte), dalla più recente.
function drRows(days) {
  var all = drTutte();
  if (!days) return all;
  var limite = new Date().getTime() - days * 86400000;
  return all.filter(function (r) {
    return new Date(r.at).getTime() >= limite;
  });
}

function drGiorni(v, def) {
  var n = v === undefined || v === null || v === "" ? def : Math.floor(Number(v) || 0);
  return Math.max(0, Math.min(n, 3660));
}

// Ultime risposte: la dirigenza le vede tutte, gli altri solo le proprie.
function drRisposte(req, user) {
  var days = drGiorni(req.days, 0);
  var all = drRows(days);
  var rows = [];
  for (var i = 0; i < all.length && rows.length < 3000; i++) {
    if (!user.manager && all[i].discordId !== user.id) continue;
    rows.push(all[i]);
  }
  return { ok: true, total: all.length, days: days, rows: rows, versione: DR_VERSIONE };
}

function drMin(v) {
  var t = drHm(v);
  return t ? t[0] * 60 + t[1] : null;
}

// Rapporti di tutti gli operatori nei 7 giorni da "from" (AAAA-MM-GG):
// quanti per giorno e quante ore. Solo numeri.
function drSettimana(req) {
  var from = String(req.from || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) return { ok: false, error: "data_non_valida" };

  var tz = Session.getScriptTimeZone() || "Europe/Rome";
  var p = from.split("-").map(Number);
  var start = new Date(p[0], p[1] - 1, p[2]);
  var idx = {};
  var out = [];
  for (var i = 0; i < 7; i++) {
    var day = Utilities.formatDate(new Date(p[0], p[1] - 1, p[2] + i), tz, "yyyy-MM-dd");
    idx[day] = i;
    out.push({ date: day, reports: 0, minutes: 0 });
  }
  var operators = {};

  // i rapporti si inviano anche giorni dopo il servizio: margine di 7 giorni
  // (stessa lettura dell'elenco, così la cache serve a tutti e due)
  var giorni = Math.ceil((new Date().getTime() - start.getTime()) / 86400000) + 7;
  drRows(giorni <= 15 ? 15 : drGiorni(giorni, 15)).forEach(function (r) {
    var d = /^\d{4}-\d{2}-\d{2}/.test(r.data || "") ? r.data.slice(0, 10) : Utilities.formatDate(new Date(r.at), tz, "yyyy-MM-dd");
    if (!(d in idx)) return;
    var a = drMin(r.inizio);
    var b = drMin(r.fine);
    var slot = out[idx[d]];
    slot.reports++;
    if (a !== null && b !== null) slot.minutes += b >= a ? b - a : b + 1440 - a;
    var who = r.discordId || String(r.nome || "").trim();
    if (who) operators[who] = true;
  });

  return {
    ok: true,
    days: out,
    totalReports: out.reduce(function (n, x) {
      return n + x.reports;
    }, 0),
    totalMinutes: out.reduce(function (n, x) {
      return n + x.minutes;
    }, 0),
    operators: Object.keys(operators).length,
  };
}

// --- revisione con risposta su Discord ---------------------------------

function drBotToken() {
  return PropertiesService.getScriptProperties().getProperty("DR_BOT_TOKEN") || "";
}

function drDiscord(method, path, body) {
  var opt = { method: method, muteHttpExceptions: true, headers: { Authorization: "Bot " + drBotToken() } };
  if (body) {
    opt.contentType = "application/json";
    opt.payload = JSON.stringify(body);
  }
  var res = UrlFetchApp.fetch("https://discord.com/api/v10" + path, opt);
  var code = res.getResponseCode();
  var data = null;
  try {
    data = JSON.parse(res.getContentText() || "null");
  } catch (err) {
    data = null;
  }
  return { code: code, data: data };
}

function drGuildId() {
  var cache = CacheService.getScriptCache();
  var g = cache.get("drguild");
  if (g) return g;
  var r = drDiscord("get", "/channels/" + DR_CANALE_RAPPORTI);
  if (r.code !== 200 || !r.data) return "";
  cache.put("drguild", String(r.data.guild_id), 21600);
  return String(r.data.guild_id);
}

// Ruoli veri sul server (non quelli dichiarati dal browser).
function drIsRevisore(id, guild) {
  if (id === DR_OWNER_ID) return true;
  var r = drDiscord("get", "/guilds/" + guild + "/members/" + id);
  if (r.code !== 200 || !r.data) return false;
  return (r.data.roles || []).some(function (x) {
    return DR_RUOLI_REVISORI.indexOf(String(x)) >= 0;
  });
}

// ID Discord (snowflake) approssimato di un istante: serve per chiedere a
// Discord i messaggi "intorno" all'invio del rapporto.
function drSnowflake(ms) {
  return String(Math.floor((ms - 1420070400000) * 4194304));
}

function drTrovaMessaggio(row) {
  var at = new Date(row.at).getTime();
  var r = drDiscord("get", "/channels/" + DR_CANALE_RAPPORTI + "/messages?limit=100&around=" + drSnowflake(at));
  if (r.code !== 200 || !r.data) return null;
  var best = null;
  var bestGap = 15 * 60000;
  r.data.forEach(function (m) {
    var e = (m.embeds || [])[0];
    if (!e || String(e.title || "").indexOf("RAPPORTO DI SERVIZIO") < 0) return;
    var footer = String((e.footer && e.footer.text) || "");
    if (row.discordId && footer.indexOf(row.discordId) < 0) return;
    var gap = Math.abs(new Date(m.timestamp).getTime() - at);
    if (gap < bestGap) {
      best = m;
      bestGap = gap;
    }
  });
  return best;
}

function drRigaRapporto(req) {
  var rows = drRows(0);
  var id = String(req.responseId || "");
  var m = req.match || {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (id && r.id === id) return r;
    if (!id && m.discordId && r.discordId === String(m.discordId) && String(r.data || "").slice(0, 10) === String(m.data || "") && r.inizio === String(m.inizio || "") && r.fine === String(m.fine || "")) return r;
  }
  return null;
}

// Senza bot: Addetto/Funzionario secondo la dashboard (staffAccess, scritto
// all'accesso dai ruoli Discord).
function drIsStaffDashboard(id) {
  if (id === DR_OWNER_ID) return true;
  var url = "https://firestore.googleapis.com/v1/projects/" + DR_FIREBASE_PROJECT + "/databases/(default)/documents/staffAccess/" + encodeURIComponent(id);
  var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return false;
  var f = JSON.parse(res.getContentText()).fields || {};
  return Boolean(f.active && f.active.booleanValue);
}

// ID del messaggio Discord di ogni rapporto, salvato quando viene
// pubblicato (serve il worker con ?wait=true, che restituisce il messaggio).
// Da chiamare in sendToDiscord subito dopo l'invio al worker.
function drSalvaMessaggio(e, response) {
  try {
    if (!e || !e.response || !response) return;
    var m = JSON.parse(response.getContentText() || "null");
    if (m && m.id) PropertiesService.getScriptProperties().setProperty("drmsg_" + e.response.getId(), String(m.id));
  } catch (err) {
    // il worker non restituisce il messaggio: niente link nella revisione
  }
}

function drLinkRapporto(row) {
  var id = PropertiesService.getScriptProperties().getProperty("drmsg_" + row.id);
  return id ? "https://discord.com/channels/" + DR_GUILD + "/" + DR_CANALE_RAPPORTI + "/" + id : "";
}

function drOrari(row) {
  var parti = [(row.n ? "N° " + row.n + " · " : "") + "Servizio del " + drDataIt(row.data)];
  if (row.inizio || row.fine) parti.push((row.inizio || "?") + " – " + (row.fine || "?"));
  var a = drMin(row.inizio);
  var b = drMin(row.fine);
  if (a !== null && b !== null) {
    var m = b >= a ? b - a : b + 1440 - a;
    parti.push(Math.floor(m / 60) + "h " + (m % 60) + "m");
  }
  return parti.join(" · ");
}

function drDataIt(v) {
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(v || ""));
  return m ? ("0" + m[3]).slice(-2) + "/" + ("0" + m[2]).slice(-2) + "/" + m[1] : String(v || "—");
}

// Correzione come embed: valutazione, note, chi ha redatto il rapporto e
// l'ID del rapporto (N°) nel titolo, così si riconosce a colpo d'occhio.
var DR_COLORI = { eccellente: 0xf1c40f, corretto: 0x2ecc71, parziale: 0xe67e22, errato: 0xe74c3c };
var DR_STEMMA = "https://i.imgur.com/GrpzQKN.png";

function drEmbedRevisione(user, row, valutazione, noteIn, modificata) {
  var note = String(noteIn || "").trim().slice(0, 1500) || "Nessuna";
  var id = row.n ? "N° " + row.n : "";
  var righe = [
    "**Revisionato Da:** <@" + user.id + ">",
    "**Valutazione:** " + DR_VALUTAZIONI[valutazione],
    "**Note Aggiuntive:** " + note,
  ];
  return {
    color: DR_COLORI[valutazione] || 0x3498db,
    author: { name: "Revisione Rapporti - IPRP XI", icon_url: DR_STEMMA },
    title: "REVISIONE RAPPORTO DI SERVIZIO" + (id ? "  │  " + id : ""),
    description: righe.join("\n").slice(0, 4000),
    thumbnail: { url: DR_STEMMA },
    footer: {
      text: (id ? "ID Rapporto: " + id + "  │  " : "") + drOrari(row).replace(/^N° \d+ · /, "") + (modificata ? "  │  ✏️ Valutazione modificata" : ""),
      icon_url: DR_STEMMA,
    },
    timestamp: new Date().toISOString(),
  };
}

// --- correzione multipla: più rapporti in un solo embed ---------------
var DR_MAX_LISTA = 10;
var DR_DIVISORE = "━━━━━━━━━━━━━━━━━━━━━━";

function drEmbedLista(revisoreId, voci) {
  var blocchi = voci.map(function (v) {
    var r = v.row;
    var autore = r.discordId ? "<@" + r.discordId + ">" : r.nome || "—";
    var note = String(v.note || "").trim().slice(0, 300) || "Nessuna";
    return [
      "**📄 Rapporto " + (r.n ? "N° " + r.n : "") + "** · " + autore,
      "**Servizio:** " + drOrari(r).replace(/^N° \d+ · /, "").replace(/^Servizio del /, "del "),
      "**Valutazione:** " + DR_VALUTAZIONI[v.valutazione],
      "**Note Aggiuntive:** " + note + (v.modificata ? " *(modificata)*" : ""),
    ].join("\n");
  });
  var ids = voci
    .map(function (v) {
      return v.row.n ? "N° " + v.row.n : "";
    })
    .filter(Boolean);
  return {
    color: 0x3498db,
    author: { name: "Revisione Rapporti - IPRP XI", icon_url: DR_STEMMA },
    title: "REVISIONE RAPPORTI DI SERVIZIO",
    description: ("**Revisionato Da:** <@" + revisoreId + ">\n" + DR_DIVISORE + "\n" + blocchi.join("\n" + DR_DIVISORE + "\n")).slice(0, 4000),
    thumbnail: { url: DR_STEMMA },
    footer: {
      text: (voci.length === 1 ? "1 rapporto revisionato" : voci.length + " rapporti revisionati") + (ids.length ? "  │  " + ids.join(", ") : ""),
      icon_url: DR_STEMMA,
    },
    timestamp: new Date().toISOString(),
  };
}

// Voci della lista: rapporto esistente, valutazione valida, mai il proprio.
function drVoci(lista, revisoreId) {
  if (!lista || !lista.length) return { error: "lista_vuota" };
  if (lista.length > DR_MAX_LISTA) return { error: "lista_troppo_lunga" };
  var voci = [];
  for (var i = 0; i < lista.length; i++) {
    var v = lista[i] || {};
    if (!DR_VALUTAZIONI[v.valutazione]) return { error: "valutazione_non_valida" };
    var row = drRigaRapporto(v);
    if (!row) return { error: "rapporto_non_trovato" };
    if (row.discordId === revisoreId) return { error: "proprio_rapporto" };
    voci.push({ row: row, valutazione: v.valutazione, note: v.note, modificata: Boolean(v.modificata) });
  }
  return { voci: voci };
}

function drCorpoLista(revisoreId, voci) {
  var autori = [];
  voci.forEach(function (v) {
    if (v.row.discordId && autori.indexOf(v.row.discordId) < 0) autori.push(v.row.discordId);
  });
  return {
    content: autori
      .map(function (id) {
        return "<@" + id + ">";
      })
      .join(" "),
    embeds: [drEmbedLista(revisoreId, voci)],
    allowed_mentions: { users: autori.slice(0, 50) },
  };
}

function drRevisioneMultipla(req, user) {
  if (!drPuoPubblicare()) return { ok: false, error: "worker_mancante" };
  if (!drIsRevisoreOra(user.id)) return { ok: false, error: "non_revisore" };
  var v = drVoci(req.lista, user.id);
  if (v.error) return { ok: false, error: v.error };
  var inviato = drPubblica("nuovo", "", drCorpoLista(user.id, v.voci));
  if (!inviato.ok) return { ok: false, error: "discord_errore", status: inviato.status };
  v.voci.forEach(function (x) {
    drAnnotaRapporto(x.row, DR_VALUTAZIONI[x.valutazione].replace(/\s+-\s+/, " ") + " · <@" + user.id + ">");
  });
  return {
    ok: true,
    url: drLinkMessaggio(inviato.id),
    ids: v.voci.map(function (x) {
      return x.row.id;
    }),
  };
}

// Il messaggio si può modificare o cancellare solo conoscendone l'ID e con
// il webhook dello script o il bot (il worker sa solo pubblicare).
function drMessaggioModificabile(messageId) {
  return Boolean(messageId) && Boolean(drBotToken() || drWebhook());
}

// ID del rapporto (numero progressivo nel modulo) per il titolo del
// messaggio su Discord. Lo usa sendToDiscord.
function drNumeroRapporto(responseId) {
  try {
    var trova = function (rows) {
      for (var i = 0; i < rows.length && i < 50; i++) if (rows[i].id === responseId) return rows[i].n || "";
      return "";
    };
    var n = trova(drTutte());
    if (!n) {
      CacheService.getScriptCache().put("drforza", "1", 600);
      n = trova(drTutte());
    }
    return n ? "N° " + n : "";
  } catch (err) {
    return "";
  }
}

function drRevisione(req, user) {
  var testo = DR_VALUTAZIONI[req.valutazione];
  if (!testo) return { ok: false, error: "valutazione_non_valida" };
  if (!drPuoPubblicare()) return { ok: false, error: "worker_mancante" };
  if (!drIsRevisoreOra(user.id)) return { ok: false, error: "non_revisore" };
  var row = drRigaRapporto(req);
  if (!row) return { ok: false, error: "rapporto_non_trovato" };
  if (row.discordId === user.id) return { ok: false, error: "proprio_rapporto" };

  var modifica = Boolean(req.modifica);
  if (modifica) {
    var stato = drStatoRevisione(req.reviewDoc);
    if (!stato || stato.reviewedBy !== user.id) return { ok: false, error: "non_autorizzato" };
    if (stato.edits > 0) return { ok: false, error: "gia_modificata" };
    if (!stato.at || new Date().getTime() - stato.at > DR_FINESTRA_MODIFICA) return { ok: false, error: "tempo_scaduto" };
  }

  var messageId = drSnowflakeValido(req.messageId);
  // valutazione dentro una correzione multipla: si riscrive tutta la lista
  if (modifica && req.lista && req.lista.length > 1 && drMessaggioModificabile(messageId)) {
    var vl = drVoci(req.lista, user.id);
    if (vl.error) return { ok: false, error: vl.error };
    var mod = drPubblica("modifica", messageId, drCorpoLista(user.id, vl.voci));
    if (!mod.ok) return { ok: false, error: "discord_errore", status: mod.status };
    drAnnotaRapporto(row, testo.replace(/\s+-\s+/, " ") + " · <@" + user.id + "> (modificata)");
    return { ok: true, responseId: row.id, url: drLinkMessaggio(messageId), reportUrl: drLinkRapporto(row) };
  }
  var corpo = {
    content: row.discordId ? "<@" + row.discordId + ">" : "",
    embeds: [drEmbedRevisione(user, row, req.valutazione, req.note, modifica)],
    allowed_mentions: { users: row.discordId ? [row.discordId] : [] },
  };
  // la modifica del messaggio si fa con il webhook dello script o il bot;
  // con il solo worker la valutazione corretta arriva come messaggio nuovo
  var inviato = modifica && messageId && (drBotToken() || drWebhook())
    ? drPubblica("modifica", messageId, corpo)
    : drPubblica("nuovo", "", corpo, drMessaggioRapporto(row));
  if (!inviato.ok) return { ok: false, error: "discord_errore", status: inviato.status };
  drAnnotaRapporto(row, testo.replace(/\s+-\s+/, " ") + " · <@" + user.id + ">" + (modifica ? " (modificata)" : ""));
  return { ok: true, responseId: row.id, url: drLinkMessaggio(inviato.id || messageId), reportUrl: drLinkRapporto(row) };
}

// Annullamento: solo il responsabile. Su Discord cancella il messaggio
// della valutazione se se ne conosce l'ID (webhook dello script o bot) e
// toglie il campo dall'embed del rapporto; altrimenti non pubblica nulla.
function drAnnullaRevisione(req, user) {
  if (user.id !== DR_OWNER_ID) return { ok: false, error: "non_autorizzato" };
  var row = drRigaRapporto(req);
  var messageId = drSnowflakeValido(req.messageId);
  var cancellato = false;
  if (drMessaggioModificabile(messageId)) {
    var rimanenti = req.rimanenti || [];
    var revisore = String(req.revisore || "");
    if (rimanenti.length && /^\d{15,21}$/.test(revisore)) {
      // correzione multipla: il messaggio resta con le altre valutazioni
      var vr = drVoci(rimanenti, revisore);
      if (!vr.error) cancellato = drPubblica("modifica", messageId, drCorpoLista(revisore, vr.voci)).ok;
    } else {
      cancellato = drPubblica("elimina", messageId, {}).ok;
    }
  }
  if (row) drAnnotaRapporto(row, null);
  return { ok: true, discord: cancellato };
}

var DR_FINESTRA_MODIFICA = 15 * 60000;

function drPuoPubblicare() {
  return Boolean(drBotToken()) || (typeof CLOUDFLARE_WORKER_URL !== "undefined" && Boolean(CLOUDFLARE_WORKER_URL));
}

// Con il bot: ruoli veri del server. Senza: staffAccess della dashboard.
function drIsRevisoreOra(id) {
  if (!drBotToken()) return drIsStaffDashboard(id);
  var guild = drGuildId();
  return guild ? drIsRevisore(id, guild) : false;
}

function drSnowflakeValido(v) {
  var s = String(v || "");
  return /^\d{15,21}$/.test(s) ? s : "";
}

function drLinkMessaggio(id) {
  return id ? "https://discord.com/channels/" + DR_GUILD + "/" + DR_CANALE_RAPPORTI + "/" + id : "";
}

// ID del messaggio del rapporto: salvato all'invio o, con il bot, cercato.
function drMessaggioRapporto(row) {
  var noto = PropertiesService.getScriptProperties().getProperty("drmsg_" + row.id);
  if (noto) return noto;
  if (!drBotToken()) return "";
  var m = drTrovaMessaggio(row);
  return m ? m.id : "";
}

// Stato della revisione salvato nella dashboard (formReviews/… o reports/…).
function drStatoRevisione(path) {
  var p = String(path || "");
  if (!/^(formReviews|reports)\/[A-Za-z0-9_-]{1,200}$/.test(p)) return null;
  var res = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/" + DR_FIREBASE_PROJECT + "/databases/(default)/documents/" + p, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return null;
  var f = JSON.parse(res.getContentText()).fields || {};
  var str = function (k) {
    return (f[k] && f[k].stringValue) || "";
  };
  var num = function (k) {
    return f[k] ? Number(f[k].integerValue || f[k].doubleValue || 0) : 0;
  };
  var at = f.reviewedAt && f.reviewedAt.timestampValue ? new Date(f.reviewedAt.timestampValue).getTime() : 0;
  return { reviewedBy: str("reviewedBy"), edits: num("edits") + num("reviewEdits"), at: at, status: str("status") };
}

// Pubblica, modifica o cancella su Discord: con il bot se c'è il token,
// altrimenti con il worker dei rapporti (azione e id nell'indirizzo; un
// worker vecchio li ignora e pubblica il testo come messaggio nuovo).
function drPubblica(azione, messageId, body, rispondiA) {
  var payload = {};
  for (var k in body) payload[k] = body[k];
  if (drBotToken()) {
    var path = "/channels/" + DR_CANALE_RAPPORTI + "/messages";
    var r;
    if (azione === "modifica") r = drDiscord("patch", path + "/" + messageId, payload);
    else if (azione === "elimina") r = drDiscord("delete", path + "/" + messageId);
    else {
      if (rispondiA) payload.message_reference = { message_id: rispondiA, channel_id: DR_CANALE_RAPPORTI, fail_if_not_exists: false };
      r = drDiscord("post", path, payload);
    }
    var okBot = r.code >= 200 && r.code < 300;
    return { ok: okBot, status: r.code, id: okBot && r.data && r.data.id ? String(r.data.id) : "" };
  }
  var hook = drWebhook();
  if (hook) {
    var w;
    if (azione === "modifica") w = drWebhookCall("patch", "/messages/" + messageId, payload);
    else if (azione === "elimina") w = drWebhookCall("delete", "/messages/" + messageId);
    else w = drWebhookCall("post", "?wait=true", drConNome(payload));
    if (w.ok || azione !== "nuovo") return w;
    // webhook non raggiungibile: si ripiega sul worker (senza ID)
  }
  drConNome(payload);
  // il worker sa solo pubblicare: niente modifiche o cancellazioni da lì
  if (azione !== "nuovo") return { ok: false, status: 0, id: "" };
  var url = drWorkerUrl("wait=true");
  var res = UrlFetchApp.fetch(url, { method: "post", contentType: "application/json", payload: JSON.stringify(payload), muteHttpExceptions: true });
  var code = res.getResponseCode();
  var data = null;
  try {
    data = JSON.parse(res.getContentText() || "null");
  } catch (err) {
    data = null;
  }
  var ok = code >= 200 && code < 300;
  return { ok: ok, status: code, id: ok && data && data.id ? String(data.id) : "" };
}

// --- webhook del canale #rapporti (facoltativo) ----------------------
//
// Il link del webhook va in Impostazioni progetto > Proprietà dello script
// con nome DR_WEBHOOK_URL. Con il webhook lo script conosce l'ID di ogni
// messaggio: link al rapporto nelle valutazioni, valutazione dentro
// l'embed del rapporto, modifica e cancellazione delle valutazioni.

function drWebhook() {
  var u = String(PropertiesService.getScriptProperties().getProperty("DR_WEBHOOK_URL") || "").trim();
  return /^https:\/\/(discord|discordapp)\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(u) ? u : "";
}

function drConNome(payload) {
  payload.username = "Polizia di Stato [Rapporti]";
  if (typeof DEFAULT_LOGO !== "undefined") payload.avatar_url = DEFAULT_LOGO;
  return payload;
}

function drWebhookCall(method, path, body) {
  var opt = { method: method, muteHttpExceptions: true };
  if (body) {
    opt.contentType = "application/json";
    opt.payload = JSON.stringify(body);
  }
  var res = UrlFetchApp.fetch(drWebhook() + path, opt);
  var code = res.getResponseCode();
  var data = null;
  try {
    data = JSON.parse(res.getContentText() || "null");
  } catch (err) {
    data = null;
  }
  var ok = code >= 200 && code < 300;
  return { ok: ok, status: code, id: ok && data && data.id ? String(data.id) : "", data: data, response: res };
}

// Usata da sendToDiscord al posto della chiamata al worker: con il webhook
// pubblica direttamente (e restituisce il messaggio con il suo ID),
// altrimenti o se il webhook non risponde usa il worker come prima.
function drInviaDiscord(options) {
  if (drWebhook()) {
    try {
      var w = drWebhookCall("post", "?wait=true", JSON.parse(options.payload));
      if (w.ok) return w.response;
    } catch (err) {
      console.log("webhook: " + err);
    }
  }
  return UrlFetchApp.fetch(drWorkerUrl("wait=true"), options);
}

// Indirizzo del worker con parametri: chiediamo sempre a Discord di
// restituire il messaggio (?wait=true). Se il worker inoltra i parametri
// riceviamo l'ID del messaggio, altrimenti non cambia niente.
function drWorkerUrl(query) {
  var u = String(CLOUDFLARE_WORKER_URL);
  return query ? u + (u.indexOf("?") >= 0 ? "&" : "?") + query : u;
}

// Campo "📋 Revisione" dentro l'embed del rapporto (null = toglierlo).
// Funziona sui rapporti pubblicati dal webhook dello script.
var DR_CAMPO_REVISIONE = "📋 Revisione";

function drAnnotaRapporto(row, testo) {
  try {
    var id = PropertiesService.getScriptProperties().getProperty("drmsg_" + row.id);
    if (!id || !drWebhook()) return false;
    var got = drWebhookCall("get", "/messages/" + id);
    if (!got.ok || !got.data || !got.data.embeds || !got.data.embeds.length) return false;
    var e = got.data.embeds[0];
    var embed = { title: e.title, description: e.description, color: e.color, fields: [] };
    if (e.author) embed.author = { name: e.author.name, icon_url: e.author.icon_url };
    if (e.footer) embed.footer = { text: e.footer.text, icon_url: e.footer.icon_url };
    if (e.thumbnail) embed.thumbnail = { url: e.thumbnail.url };
    if (e.timestamp) embed.timestamp = e.timestamp;
    (e.fields || []).forEach(function (f) {
      if (f.name !== DR_CAMPO_REVISIONE) embed.fields.push({ name: f.name, value: f.value, inline: Boolean(f.inline) });
    });
    if (testo) embed.fields.push({ name: DR_CAMPO_REVISIONE, value: testo, inline: false });
    return drWebhookCall("patch", "/messages/" + id, { embeds: [embed] }).ok;
  } catch (err) {
    return false;
  }
}

// Da eseguire una volta dall'editor per autorizzare lo script.
function provaDashboard() {
  var form = drForm();
  console.log("Versione dello script: " + DR_VERSIONE);
  console.log("Modulo: " + form.getTitle());
  console.log("Salvataggio ID dei messaggi in sendToDiscord: " + (String(sendToDiscord).indexOf("drSalvaMessaggio") >= 0 ? "attivo" : "MANCA la riga drSalvaMessaggio"));
  console.log(
    "Domande riconosciute: " +
      drSchema()
        .items.map(function (i) {
          return i.campo;
        })
        .join(", ")
  );
  console.log("sendToDiscord presente: " + (typeof sendToDiscord === "function"));
  var t0 = new Date().getTime();
  drSvuotaCache();
  console.log("Risposte del modulo: " + drRows(0).length + " (lette in " + Math.round((new Date().getTime() - t0) / 100) / 10 + " s)");
  var t1 = new Date().getTime();
  drRows(0);
  console.log("Seconda lettura, dalla cache: " + Math.round((new Date().getTime() - t1) / 100) / 10 + " s");
  drInstallaTrigger();
  console.log("Aggiornamento automatico attivo (a ogni risposta e ogni ora)");
  UrlFetchApp.fetch("https://discord.com/api/v10/gateway", { muteHttpExceptions: true });
  console.log("Roster dashboard raggiungibile: " + Boolean(drRoster(DR_OWNER_ID)));
  var hook = drWebhook();
  if (hook) {
    var info = drWebhookCall("get", "");
    console.log(
      "Webhook DR_WEBHOOK_URL: " +
        (!info.ok ? "NON valido (" + info.status + ")" : String(info.data.channel_id) === DR_CANALE_RAPPORTI ? "ok, canale #rapporti" : "ok, ma NON è del canale #rapporti")
    );
  } else console.log("Webhook DR_WEBHOOK_URL: non impostato (rapporti e valutazioni passano dal worker, senza link)");
  if (!drBotToken()) console.log("Revisioni su Discord: tramite " + (hook ? "il webhook dello script" : "il worker dei rapporti"));
  else console.log("Revisioni su Discord: " + (drGuildId() ? "il bot vede il canale dei rapporti" : "il bot NON vede il canale dei rapporti (invitalo e dagli i permessi)"));
  var salvati = Object.keys(PropertiesService.getScriptProperties().getProperties()).filter(function (k) {
    return k.indexOf("drmsg_") === 0;
  }).length;
  console.log("Rapporti con il link al messaggio Discord: " + salvati + (salvati ? "" : " (il worker deve usare ?wait=true, vedi istruzioni)"));
}

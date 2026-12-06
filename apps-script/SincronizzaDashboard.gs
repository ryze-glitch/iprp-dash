/**
 * SINCRONIZZAZIONE FOGLIO -> DASHBOARD PDS XI
 *
 * Da incollare nel FOGLIO (quello con le schede "GERARCHIA GENERALE" e
 * "MATRICOLE OPERATORI"): Estensioni > Apps Script.
 * Ogni ora, e dopo ogni modifica al foglio, manda alla dashboard la Gerarchia
 * e l'elenco del personale. Non serve nessuna chiave API e il foglio resta privato.
 *
 * PRIMA VOLTA
 *  1) Impostazioni progetto (ingranaggio) > Proprietà dello script > Aggiungi
 *     proprietà: nome SYNC_TOKEN, valore = il codice che ti ha dato Claude.
 *  2) Scegli la funzione installaTrigger e premi Esegui (autorizza quando richiesto).
 *  3) Scegli la funzione inviaAllaDashboard e premi Esegui: nel Log vedi l'esito.
 */
var CONFIG = {
  URL: 'https://dash.polizia-iprp.com/api/sync/foglio',
  SCHEDA_GERARCHIA: 'GERARCHIA GENERALE',
  RANGE_GERARCHIA: 'A1:L260',
  SCHEDA_MATRICOLE: 'MATRICOLE OPERATORI',
  RANGE_MATRICOLE: 'A9:J400',
  SECONDI_TRA_INVII: 60,
};

function inviaAllaDashboard() {
  var token = PropertiesService.getScriptProperties().getProperty('SYNC_TOKEN');
  if (!token) throw new Error('Manca la proprietà SYNC_TOKEN (Impostazioni progetto > Proprietà dello script).');
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sg = ss.getSheetByName(CONFIG.SCHEDA_GERARCHIA);
  var sm = ss.getSheetByName(CONFIG.SCHEDA_MATRICOLE);
  if (!sg) throw new Error('Scheda non trovata: ' + CONFIG.SCHEDA_GERARCHIA);
  if (!sm) throw new Error('Scheda non trovata: ' + CONFIG.SCHEDA_MATRICOLE);

  var rg = sg.getRange(CONFIG.RANGE_GERARCHIA);
  var rm = sm.getRange(CONFIG.RANGE_MATRICOLE);
  var payload = {
    gerarchia: tagliaVuote_(rg.getDisplayValues()),
    matricole: rm.getDisplayValues(),
    // colore di sfondo della colonna dei nomi: rosso chiaro = licenziato
    sfondi: sm.getRange(rm.getRow(), 1, rm.getNumRows(), 1).getBackgrounds().map(function (r) { return r[0]; }),
  };
  var res = UrlFetchApp.fetch(CONFIG.URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'X-Sync-Token': token },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  var corpo = res.getContentText();
  Logger.log('Dashboard ' + res.getResponseCode() + ': ' + corpo);
  if (res.getResponseCode() !== 200) throw new Error('La dashboard ha risposto ' + res.getResponseCode() + ': ' + corpo);
  return corpo;
}

// righe vuote in fondo: si tolgono per non mandare dati inutili
function tagliaVuote_(righe) {
  var n = righe.length;
  while (n > 0 && righe[n - 1].every(function (c) { return String(c).trim() === ''; })) n--;
  return righe.slice(0, n);
}

// dopo una modifica: al massimo un invio al minuto
function quandoCambia(e) {
  var cache = CacheService.getScriptCache();
  if (cache.get('inviato')) return;
  cache.put('inviato', '1', CONFIG.SECONDI_TRA_INVII);
  inviaAllaDashboard();
}

function installaTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var f = t.getHandlerFunction();
    if (f === 'inviaAllaDashboard' || f === 'quandoCambia') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('inviaAllaDashboard').timeBased().everyHours(1).create();
  ScriptApp.newTrigger('quandoCambia').forSpreadsheet(SpreadsheetApp.getActiveSpreadsheet()).onChange().create();
  Logger.log('Fatto: invio ogni ora e dopo ogni modifica al foglio.');
}

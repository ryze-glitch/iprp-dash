// Script del modulo "Prenotazioni Questura" (nel modulo: tre puntini, Editor di script).
// 1. Impostazioni progetto > Proprietà script: INDIRIZZO (fino a /prenotazione compreso) e CODICE.
// 2. Eseguire una volta "installa" e dare le autorizzazioni.

function installa() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === "inviaPrenotazione")
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("inviaPrenotazione").forForm(FormApp.getActiveForm()).onFormSubmit().create();
}

function inviaPrenotazione(e) {
  const p = PropertiesService.getScriptProperties();
  const opzioni = {
    method: "post",
    contentType: "application/json",
    headers: { "X-Token": p.getProperty("CODICE") },
    payload: JSON.stringify({
      id: e.response.getId(), // lo stesso a ogni tentativo: niente doppioni
      risposte: e.response.getItemResponses().map((r) => ({ titolo: r.getItem().getTitle(), valore: String(r.getResponse() || "") })),
    }),
    muteHttpExceptions: true,
  };
  let errore = "";
  for (let i = 0; i < 4; i++) {
    if (i) Utilities.sleep(i * 5000);
    try {
      const res = UrlFetchApp.fetch(p.getProperty("INDIRIZZO"), opzioni);
      if (res.getResponseCode() === 200) return;
      errore = `HTTP ${res.getResponseCode()}: ${res.getContentText().slice(0, 200)}`;
    } catch (err) {
      errore = err.message;
    }
  }
  throw new Error(`Prenotazione non inviata. ${errore}`); // Google avvisa per email il proprietario
}

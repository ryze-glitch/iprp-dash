// Script del modulo "Prenotazioni Questura" (nel modulo: tre puntini, Editor di script).
// Compilare CODICE (lo stesso FORM_TOKEN del Worker, mai nel repo), salvare ed eseguire una volta "installa".
const INDIRIZZO = "https://prenotazioni-questura.ryze63131.workers.dev/prenotazione";
const CODICE = "";

function installa() {
  ScriptApp.getProjectTriggers()
    .filter((t) => ["inviaPrenotazione", "inviaPrenotazioneDiscord"].includes(t.getHandlerFunction())) // anche quello vecchio
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("inviaPrenotazione").forForm(FormApp.getActiveForm()).onFormSubmit().create();
}

function inviaPrenotazione(e) {
  const opzioni = {
    method: "post",
    contentType: "application/json",
    headers: { "X-Token": CODICE },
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
      const res = UrlFetchApp.fetch(INDIRIZZO, opzioni);
      if (res.getResponseCode() === 200) return;
      errore = `HTTP ${res.getResponseCode()}: ${res.getContentText().slice(0, 200)}`;
    } catch (err) {
      errore = err.message;
    }
  }
  throw new Error(`Prenotazione non inviata. ${errore}`); // Google avvisa per email il proprietario
}

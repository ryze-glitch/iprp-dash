-- Una riga per prenotazione. id = identificativo della risposta del modulo: un doppio invio non crea doppioni.
CREATE TABLE IF NOT EXISTS prenotazioni (
  id TEXT PRIMARY KEY,
  servizio TEXT NOT NULL,
  nome TEXT NOT NULL DEFAULT '',
  nascita TEXT NOT NULL DEFAULT '',
  telefono TEXT NOT NULL DEFAULT '',
  did TEXT NOT NULL DEFAULT '',
  data TEXT NOT NULL DEFAULT '',
  ora TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  ts INTEGER NOT NULL,
  stato TEXT NOT NULL DEFAULT 'attesa' CHECK (stato IN ('attesa', 'confermata', 'rifiutata')),
  msg_id TEXT,
  val TEXT,
  val_id TEXT,
  vts INTEGER
);
CREATE INDEX IF NOT EXISTS prenotazioni_stato_ts ON prenotazioni (stato, ts);

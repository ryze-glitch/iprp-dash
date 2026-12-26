-- Una riga per richiesta; "dati" è la richiesta intera in JSON. "impronta" ferma i doppi invii del modulo.
CREATE TABLE IF NOT EXISTS richieste (
  id TEXT PRIMARY KEY,
  ts INTEGER NOT NULL,
  stato TEXT NOT NULL DEFAULT 'attesa' CHECK (stato IN ('attesa', 'approvata', 'respinta')),
  impronta TEXT NOT NULL DEFAULT '',
  dati TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS richieste_stato_ts ON richieste (stato, ts);

-- Codici sbagliati nelle pagine del valutatore, per indirizzo IP.
CREATE TABLE IF NOT EXISTS tentativi (ip TEXT PRIMARY KEY, n INTEGER NOT NULL, scade INTEGER NOT NULL);

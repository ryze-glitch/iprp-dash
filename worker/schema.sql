-- Tutti i dati del sito: un documento per riga (stessa forma di Firestore: raccolta + id).
CREATE TABLE IF NOT EXISTS docs (
  col TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  ver INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (col, id)
);
CREATE INDEX IF NOT EXISTS docs_col_updated ON docs (col, updated_at);
-- Serve a far fallire un gruppo di scritture quando una condizione non è vera.
CREATE TABLE IF NOT EXISTS guard (x INTEGER CHECK (x = 1));

# Prenotazioni Questura

Il modulo Google manda ogni prenotazione al Worker, che la salva (D1) e la scrive su Discord. Si conferma o si rifiuta dalla sezione "Prenotazioni Questura" della dash, e il messaggio su Discord si aggiorna.

- `src/worker.js`: arrivo dal modulo, elenco ed esito. `src/messaggio.js`: lettura delle risposte e messaggio. `schema.sql`: il database.
- `modulo/script.gs`: lo script da incollare nel modulo. Il codice si scrive solo nella copia dentro il modulo.
- `immagini/`: `genera.mjs`, poi `ripassa.py`. Le immagini stanno dentro il Worker.
- Chi gestisce ogni servizio lo decide il ruolo Discord: `RUOLI` in `lib/prenotazioni.js`, gli stessi ruoli taggati all'arrivo.

Segreti su Cloudflare, mai qui: `DISCORD_WEBHOOK`, `FORM_TOKEN` (lo stesso `CODICE` dello script).

Prova: `npx wrangler deploy -c wrangler.prova.toml` (server test, database suo).

## Pubblicare

Prima `npx wrangler deploy` da qui, poi la dash. Dopo una modifica a `lib/prenotazioni.js` servono tutti e due.

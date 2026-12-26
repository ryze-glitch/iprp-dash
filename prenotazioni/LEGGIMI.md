# Prenotazioni Questura

Il modulo Google manda ogni prenotazione al Worker, che la salva (D1) e la scrive su Discord. Si conferma o si rifiuta dalla sezione "Prenotazioni Questura" della dash, e il messaggio su Discord si aggiorna.

- `src/worker.js`: arrivo dal modulo, elenco ed esito. `src/messaggio.js`: lettura delle risposte e messaggio. `schema.sql`: il database.
- `modulo/script.gs`: lo script da incollare nel modulo. Indirizzo e codice vanno nelle Proprietà script, non nel testo.
- `immagini/`: `genera.mjs`, poi `ripassa.py`. Le immagini stanno dentro il Worker.
- Chi gestisce ogni servizio lo decide il ruolo Discord: `RUOLI` in `lib/prenotazioni.js`, gli stessi ruoli taggati all'arrivo.

Segreti su Cloudflare, mai qui: `DISCORD_WEBHOOK`, `FORM_TOKEN` (lo stesso codice delle Proprietà script).

Prova: `npx wrangler deploy -c wrangler.prova.toml` (server test, database suo).

## Pubblicare

1. `npx wrangler d1 create prenotazioni-questura`, mettere l'id in `wrangler.toml`, poi `npx wrangler d1 execute DB --remote --file schema.sql`.
2. `npx wrangler deploy` e i due segreti con `npx wrangler secret put`.
3. Nella dash: togliere il commento al collegamento in `worker/wrangler.toml` e "prenotazioni" da `COMING_SOON` (`lib/features.js`), poi pubblicare Worker e sito.
4. Nel modulo: togliere lo script vecchio, incollare `modulo/script.gs`, eseguire `installa`, riaprire il modulo.

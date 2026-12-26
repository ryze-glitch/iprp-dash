# Gerarchia: richieste su Discord

Codice del Worker Cloudflare `gerarchia-richieste`. Online c'è ancora la **v1.3.1**, ripresa il 26/12/2026 e conservata nel primo commit di questa cartella.
Qui c'è la **v2.0.0** con il nuovo messaggio in Components V2, per ora pubblicata solo come copia di prova.

- `src/worker.js`: richieste, valutazione, registro. `src/messaggio.js`: il messaggio Discord.  `src/cambio.js`: la fascetta Prima e Dopo.
- `immagini/`: `genera.mjs`, poi `ripassa.py` e `pezzi.py`, poi `carica.sh <id KV>`. Partono allegate a ogni messaggio.
- `wrangler.prova.toml`: copia di prova `gerarchia-richieste-prova` (server test, registro suo, nessun collegamento al foglio, nessun tag).
- `design-fascia-scura/`, `design-moderno/`: versioni di riferimento.

Codici, webhook e collegamento al foglio sono segreti salvati su Cloudflare: non vanno messi qui.
Richieste ed esiti stanno nel database D1 `gerarchia-richieste` (`schema.sql`); nel KV `GERARCHIA_KV` restano solo le immagini, da caricare prima di pubblicare, e la copia delle richieste fino al 26/12/2026.
Perché non nel KV: il piano gratuito ha 1.000 scritture al giorno per tutto l'account, comprese le pubblicazioni di sito e dash. Finite quelle, il messaggio partiva, il salvataggio falliva e il modulo riprovava (tre messaggi).
La stessa richiesta, ancora in attesa, inviata di nuovo entro 10 minuti viene ignorata.

## Valutare dalla dashboard

La sezione "Richieste Gerarchia" della dash usa l'ingresso interno `Dash` di `src/worker.js` (collegamento tra Worker, non raggiungibile da internet). Chi può valutare lo decide `VALUTATORI`; la stessa lista in `lib/hr.js` serve solo a mostrare la sezione. Pubblicare prima questo Worker, poi la dash.

Sistema vero: `npx wrangler deploy` da questa cartella (`wrangler.toml`, i segreti restano); prova: `-c wrangler.prova.toml`. Online dal 26/12/2026; versione precedente (con i tasti, richieste nel KV): `1f48ddeb-d858-44fc-a23c-8422bc87c4e7`, si rimette con `npx wrangler rollback <id>`.

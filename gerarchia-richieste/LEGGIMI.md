# Gerarchia: richieste su Discord

Codice del Worker Cloudflare `gerarchia-richieste`. Online c'è ancora la **v1.3.1**, ripresa il 26/12/2026 e conservata nel primo commit di questa cartella.
Qui c'è la **v2.0.0** con il nuovo messaggio in Components V2, per ora pubblicata solo come copia di prova.

- `src/worker.js`: richieste, valutazione, registro. `src/messaggio.js`: il messaggio Discord.  `src/cambio.js`: la fascetta Prima e Dopo.
- `immagini/`: `genera.mjs`, poi `ripassa.py` e `pezzi.py`, poi `carica.sh <id KV>`. Partono allegate a ogni messaggio.
- `wrangler.prova.toml`: copia di prova `gerarchia-richieste-prova` (server test, registro suo, nessun collegamento al foglio, nessun tag).
- `design-fascia-scura/`, `design-moderno/`: versioni di riferimento.

Codici, webhook e collegamento al foglio sono segreti salvati su Cloudflare: non vanno messi qui.
Pubblicando quella vera vanno conservati i segreti e il KV `GERARCHIA_KV`, e le immagini vanno caricate prima in quel KV.

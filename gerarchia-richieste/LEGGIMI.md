# Gerarchia: richieste su Discord

Copia del codice del Worker Cloudflare `gerarchia-richieste` (v1.3.1, ripresa da quella online il 26/12/2026).

- `src/worker.js`, `src/stemma.js`: identici a quelli online.
- `src/messaggio.js`, `banner/`: nuovo messaggio in Components V2, **in prova, non ancora collegato al Worker**.

Codici, webhook e collegamento al foglio sono segreti salvati su Cloudflare: non vanno messi qui.
Se si ripubblica, vanno conservati i segreti e il KV `GERARCHIA_KV`.

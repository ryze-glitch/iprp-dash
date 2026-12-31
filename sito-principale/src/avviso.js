// Il sito è di un gioco di ruolo: lo si dice in alto su ogni pagina, e niente si presenta come la Polizia vera.
const DESCRIZIONE = "Community di gioco di ruolo del server IPRP. Non è la Polizia di Stato e non riceve denunce reali.";
const PIEDE = "Community di gioco di ruolo del server IPRP. Non è la Polizia di Stato vera.";

// Solo CSS: la striscia non aggiunge elementi alla pagina, così le pagine React non se ne accorgono.
const STRISCIA = `<style>:root{--avviso:34px}@media (max-width:640px){:root{--avviso:48px}}
html{padding-top:var(--avviso)}
body::before{content:"Gioco di ruolo: non è il sito della vera Polizia di Stato. Emergenze reali: 112.";position:fixed;inset:0 0 auto;height:var(--avviso);z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:0 16px;text-align:center;font:600 13px/1.35 Lexend,system-ui,sans-serif;color:#1c1400;background:#f5b942}
.navbar-wrapper{margin-top:var(--avviso)}</style>`;

const attributo = (nome, valore) => ({ element: (e) => e.setAttribute(nome, valore) });

// Pagine dello Sportello (Next): solo la striscia, per non disturbare React.
export const soloStriscia = (r) => new HTMLRewriter().on("head", { element: (e) => e.append(STRISCIA, { html: true }) }).transform(r);

export const conAvviso = (r) =>
  new HTMLRewriter()
    .on("head", { element: (e) => e.append(STRISCIA, { html: true }) })
    .on("head > title", { element: (e) => e.append(" (gioco di ruolo)") })
    .on('meta[name="description"]', attributo("content", DESCRIZIONE))
    .on(".sf-tag", { element: (e) => e.setInnerContent(PIEDE) })
    // il 113 resta scritto, ma toccandolo non parte più una chiamata vera
    .on('a[href="tel:113"]', { element: (e) => e.removeAttribute("href") })
    .transform(r);

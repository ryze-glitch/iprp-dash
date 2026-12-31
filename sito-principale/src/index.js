// Sito pubblico su https://polizia-iprp.com.
// - Pagine istituzionali: mostrate da Firebase (ogni aggiornamento lì compare qui da solo).
// - Qualifiche: pagina React servita da qui (KV).
// - Sportello: pagine servite da qui (KV), pratiche nel database D1.
// - Area Personale: porta alla dashboard, che ha il suo accesso con Discord su D1.
import { trovaPratica, CODICE } from "../../worker/src/pratiche.js";
import { conAvviso, soloStriscia } from "./avviso.js";

const ORIGINE = "https://polizia-iprp.web.app";
const DASH = "https://dash.polizia-iprp.com";
const VECCHIA_DASH = "https://dash-pds.web.app";

// L'accesso con Google dei tre moduli funziona solo sui domini autorizzati nella console Google.
const MODULI = /^\/sportello\/(denuncia|porto-darmi|colloquio)(\.html|\.txt)?\/?$/;

const TIPI = { html: "text/html; charset=utf-8", txt: "text/x-component", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", woff2: "font/woff2", woff: "font/woff", json: "application/json", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml", webp: "image/webp", mp4: "video/mp4" };

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const ms = (v) => (v && typeof v.__ts === "number" ? v.__ts : null);

async function pratica(env, codice) {
  if (!CODICE.test(codice)) return json({ error: "codice non valido" }, 400);
  let p;
  try {
    p = await trovaPratica(env, codice);
  } catch (e) {
    console.error("Ricerca pratica:", e && e.message);
    return json({ error: "servizio non disponibile" }, 503);
  }
  if (!p) return json({ error: "non trovata" }, 404);
  const d = p.data;
  return json({
    tipo: d.tipo,
    stato: d.stato,
    creatoIl: ms(d.creatoIl),
    aggiornatoIl: ms(d.aggiornatoIl),
    assegnataA: d.assegnataA || null,
    aggiornamenti: (d.aggiornamenti || []).map((a) => ({ stato: a.stato, nota: a.nota || "", data: ms(a.data) })),
  });
}

// Sui telefoni stretti la barra del sito usciva dallo schermo e il tasto del menu non si vedeva: qui il logo si accorcia.
const BARRA = `<style>@media (max-width:410px){.navbar-wrapper .nav-logo{font-size:.75rem;gap:6px;padding-right:10px}}@media (max-width:374px){.navbar-wrapper .nav-logo{font-size:.68rem;letter-spacing:.03em}}@media (max-width:355px){.navbar-wrapper .nav-logo{font-size:0;padding-right:8px}}</style>`;
// La pagina Prenota arriva da Firebase con il modulo vecchio: qui si mette quello collegato a prenotazioni/.
const MODULO_PRENOTAZIONI = "https://docs.google.com/forms/d/e/1FAIpQLSdUwK5Neu4m-04D_h89dHStvvrZk8A5oGRuYRp4Tux0oqWnUQ/viewform?embedded=true";
const conBarra = (r) =>
  new HTMLRewriter()
    .on("head", { element: (e) => e.append(BARRA, { html: true }) })
    .on('iframe[src*="1FAIpQLSdZFH6-Sj2hgVSGOyAlckgIvkKhZ5qtZmb_OVB6W6LPw0NAiA"]', { element: (e) => e.setAttribute("src", MODULO_PRENOTAZIONI) })
    .transform(r);

// Safari chiede i video a pezzi (Range) e senza risposta 206 non li fa partire.
async function video(request, env, chiave) {
  const dati = await env.PAGINE.get(chiave, "arrayBuffer");
  if (!dati) return new Response("Video non trovato", { status: 404 });
  const n = dati.byteLength;
  const h = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" };
  const testa = request.method === "HEAD";
  const m = (request.headers.get("range") || "").match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return new Response(testa ? null : dati, { headers: { ...h, "Content-Length": String(n) } });
  const da = m[1] ? +m[1] : Math.max(0, n - +m[2]);
  const a = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
  if (da > a) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${n}` } });
  return new Response(testa ? null : dati.slice(da, a + 1), { status: 206, headers: { ...h, "Content-Range": `bytes ${da}-${a}/${n}`, "Content-Length": String(a - da + 1) } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.href, 301);
    }
    // Dashboard sotto /area: la serve il Worker iprp-dash
    if (/^\/area(\/|$)/.test(url.pathname)) return env.DASHBOARD.fetch(request);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Metodo non consentito", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const via = url.pathname;
    const cod = via.match(/^\/api\/pratica\/([^/]{1,40})$/);
    if (cod) return pratica(env, cod[1]);

    // Area Personale
    if (/^\/(login|dashboard)(\.html|\.txt)?\/?$/.test(via)) return Response.redirect(`${DASH}/`, 302);
    if (/^\/(gestione\/)?pratiche(\.html|\.txt)?\/?$/.test(via)) return Response.redirect(`${DASH}/pratiche`, 302);

    const destinazione = ORIGINE + via + url.search;
    if (/^\/gestione(\/|$)/.test(via)) return Response.redirect(destinazione, 302); // comunicati e candidature: ancora su Firebase
    if (MODULI.test(via) && env.MODULI_QUI !== "1") return Response.redirect(destinazione, 302);

    // Home e Qualifiche: pagine React di qualifiche/ (se mancano dal KV tornano quelle di Firebase)
    if (via === "/" || via === "/home" || via === "/qualifiche" || /^\/sportello(\.html|\.txt)?(\/|$)/.test(via) || via.startsWith("/_next/static/")) {
      let chiaro = via; // il browser codifica le parentesi di "(site)"
      try {
        chiaro = decodeURIComponent(via);
      } catch {
        /* indirizzo malformato: resta com'è */
      }
      const chiave = (chiaro === "/" ? "/home" : chiaro).replace(/\/$/, "").replace(/\.html$/, "");
      const ext = (chiave.match(/\.([a-z0-9]+)$/) || [])[1];
      if (ext === "mp4") return video(request, env, chiave);
      const corpo = await env.PAGINE.get(ext ? chiave : `${chiave}.html`, "stream");
      if (corpo) {
        const pagina = new Response(request.method === "HEAD" ? null : corpo, {
          headers: {
            "Content-Type": TIPI[ext || "html"] || "application/octet-stream",
            "Cache-Control": via.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache",
            "X-Content-Type-Options": "nosniff",
          },
        });
        if (via.startsWith("/sportello")) return ext && ext !== "html" ? pagina : soloStriscia(pagina);
        return ext ? pagina : conAvviso(conBarra(pagina));
      }
    }

    const intestazioni = new Headers();
    // Le pagine vengono ritoccate qui (barra): niente 304, altrimenti il browser terrebbe la copia vecchia.
    const file = /\.(?!html$)[a-z0-9]+$/i.test(via);
    for (const h of ["accept", "accept-language", ...(file ? ["if-none-match", "if-modified-since", "range"] : []), "user-agent"]) {
      const v = request.headers.get(h);
      if (v) intestazioni.set(h, v);
    }
    let r;
    try {
      r = await fetch(destinazione, { method: request.method, headers: intestazioni, redirect: "manual" });
    } catch {
      return new Response("Sito momentaneamente non raggiungibile: riprova tra poco.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    const h = new Headers(r.headers);
    const loc = h.get("location");
    if (loc && loc.startsWith(ORIGINE)) h.set("location", loc.slice(ORIGINE.length) || "/");
    else if (loc && loc.startsWith(VECCHIA_DASH)) h.set("location", `${DASH}/`);

    // sitemap e robots devono indicare il nuovo dominio
    if (r.status === 200 && request.method === "GET" && (via === "/sitemap.xml" || via === "/robots.txt")) {
      h.delete("content-length");
      h.delete("etag");
      return new Response((await r.text()).replaceAll(ORIGINE, url.origin), { status: 200, headers: h });
    }
    const risposta = new Response(r.body, { status: r.status, headers: h });
    if (!/^text\/html/.test(h.get("content-type") || "")) return risposta;
    for (const k of ["etag", "last-modified", "content-length"]) risposta.headers.delete(k);
    return conAvviso(conBarra(risposta));
  },
};

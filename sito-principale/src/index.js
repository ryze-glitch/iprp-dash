// Sito pubblico su https://polizia-iprp.com.
// - Pagine istituzionali: mostrate da Firebase (ogni aggiornamento lì compare qui da solo).
// - Qualifiche: pagina React servita da qui (KV).
// - Sportello: pagine servite da qui (KV), pratiche nel database D1.
// - Area Personale: porta alla dashboard, che ha il suo accesso con Discord su D1.
import { trovaPratica, CODICE } from "../../worker/src/pratiche.js";

const ORIGINE = "https://polizia-iprp.web.app";
const DASH = "https://dash.polizia-iprp.com";
const VECCHIA_DASH = "https://dash-pds.web.app";

// L'accesso con Google dei tre moduli funziona solo sui domini autorizzati nella console Google.
const MODULI = /^\/sportello\/(denuncia|porto-darmi|colloquio)(\.html|\.txt)?\/?$/;

const TIPI = { html: "text/html; charset=utf-8", txt: "text/x-component", js: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", woff2: "font/woff2", woff: "font/woff", json: "application/json", png: "image/png", jpg: "image/jpeg", svg: "image/svg+xml" };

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

    // Qualifiche: pagina React di qualifiche/ (se manca dal KV torna quella di Firebase)
    if (via === "/qualifiche" || /^\/sportello(\.html|\.txt)?(\/|$)/.test(via) || via.startsWith("/_next/static/")) {
      let chiaro = via; // il browser codifica le parentesi di "(site)"
      try {
        chiaro = decodeURIComponent(via);
      } catch {
        /* indirizzo malformato: resta com'è */
      }
      const chiave = chiaro.replace(/\/$/, "").replace(/\.html$/, "");
      const ext = (chiave.match(/\.([a-z0-9]+)$/) || [])[1];
      const corpo = await env.PAGINE.get(ext ? chiave : `${chiave}.html`, "stream");
      if (corpo) {
        return new Response(request.method === "HEAD" ? null : corpo, {
          headers: {
            "Content-Type": TIPI[ext || "html"] || "application/octet-stream",
            "Cache-Control": via.startsWith("/_next/static/") ? "public, max-age=31536000, immutable" : "no-cache",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
    }

    const intestazioni = new Headers();
    for (const h of ["accept", "accept-language", "if-none-match", "if-modified-since", "range", "user-agent"]) {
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
    return new Response(r.body, { status: r.status, headers: h });
  },
};

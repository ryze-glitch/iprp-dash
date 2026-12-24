// Mostra il sito pubblicato su Firebase sotto il dominio principale: ogni aggiornamento
// fatto su Firebase compare qui da solo, senza ripubblicare questo Worker.
const ORIGINE = "https://polizia-iprp.web.app";

// Login (Discord) e Sportello accettano solo il dominio Firebase: finché il nuovo dominio non è
// autorizzato anche lì (Discord, Firebase Auth, ALLOWED_ORIGINS dei Worker) si rimanda all'originale.
const SOLO_ORIGINE = /^\/(login|dashboard|gestione|sportello)(\.html|\.txt)?(\/|$)/;

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.href, 301);
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Metodo non consentito", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const destinazione = ORIGINE + url.pathname + url.search;
    if (SOLO_ORIGINE.test(url.pathname)) return Response.redirect(destinazione, 302);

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

    // sitemap e robots devono indicare il nuovo dominio
    if (r.status === 200 && request.method === "GET" && (url.pathname === "/sitemap.xml" || url.pathname === "/robots.txt")) {
      h.delete("content-length");
      h.delete("etag");
      return new Response((await r.text()).replaceAll(ORIGINE, url.origin), { status: 200, headers: h });
    }
    return new Response(r.body, { status: r.status, headers: h });
  },
};

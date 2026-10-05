/**
 * Worker Cloudflare "rapporti-pds": inoltra a Discord i messaggi dello
 * script del MODULO RAPPORTO DI SERVIZIO (rapporti e revisioni).
 *
 * - POST normale: pubblica con ?wait=true e restituisce il messaggio di
 *   Discord con il suo ID. Lo script lo salva e la revisione di un rapporto
 *   contiene il link che porta dritto a quel rapporto.
 * - POST ?azione=modifica&id=…: modifica un messaggio del webhook (la
 *   valutazione corretta entro 15 minuti).
 * - POST ?azione=elimina&id=…: cancella un messaggio del webhook (la
 *   valutazione annullata dal responsabile).
 *
 * Il link del webhook NON sta nel codice: Cloudflare > Workers > rapporti-pds
 * > Settings > Variables and Secrets > Add > Secret, nome DISCORD_WEBHOOK_URL,
 * valore = il link del webhook del canale #rapporti (quello usato oggi).
 */
export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("ok", { status: 200 });
    if (!env.DISCORD_WEBHOOK_URL) return new Response("DISCORD_WEBHOOK_URL mancante", { status: 500 });

    const query = new URL(request.url).searchParams;
    const azione = query.get("azione") || "";
    const id = query.get("id") || "";
    const webhook = env.DISCORD_WEBHOOK_URL.replace(/\/+$/, "");
    const body = await request.text();

    if (azione === "modifica" || azione === "elimina") {
      if (!/^\d{15,21}$/.test(id)) return new Response("id non valido", { status: 400 });
      const target = `${webhook}/messages/${id}`;
      if (azione === "elimina") {
        const res = await fetch(target, { method: "DELETE" });
        return new Response(null, { status: res.status === 204 ? 204 : res.status });
      }
      // nella modifica nome e avatar del webhook non si cambiano
      const data = JSON.parse(body || "{}");
      delete data.username;
      delete data.avatar_url;
      const res = await fetch(target, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
    }

    const url = new URL(webhook);
    url.searchParams.set("wait", "true");
    const res = await fetch(url.toString(), { method: "POST", headers: { "Content-Type": "application/json" }, body });
    return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json" } });
  },
};

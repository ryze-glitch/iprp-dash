import { STEMMA_B64 } from "./stemma.js";
import { WorkerEntrypoint } from "cloudflare:workers";
import { corretto, creaMessaggio, dettagli, nomeProprio, TITOLI } from "./messaggio.js";
import { fascettaCambio } from "./cambio.js";

const CONFIG = {
  VALUTATORE_NOME: "GABRIEL MARTINELLI",
  VALUTATORI: {
    "1099039736464683101": "FRANCESCO GUARNACCIA",
    "602146684453126165": "ALEX FERRARI",
    "362397117282648065": "GABRIEL MARTINELLI",
    "1308498635889311869": "FABIO LUPIX",
    "1249738701081153658": "SIMONE BRIGHELLA",
    "991995502998605875": "NICOLO' BRIGHELLA",
  },
  INDIRIZZO: "https://gerarchia-richieste.ryze63131.workers.dev",
  VERSIONE: "v.0.0.2",
  RUOLO: "991437369125380206",
  GIORNI_COOKIE: 30,
  MAX_TENTATIVI: 5,
  SECONDI_DOPPIA: 600,
  QUANTE: 300, // richieste mostrate, dalle ultime
};

const TIPI = {
  inserimento: { oggetto: "Inserimento in Gerarchia" },
  qualifica: { oggetto: "Aggiornamento Qualifica" },
  giorno: { oggetto: "Modifica Giorno Libero" },
};

const STATI = {
  attesa: "In Attesa di Revisione 🟡",
  approvata: "Approvata 🟢",
  respinta: "Respinta 🔴",
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname === "/richiesta" && request.method === "POST") return await nuovaRichiesta(request, env, url);
      if (url.pathname === "/log") return await paginaLog(request, env, url);
      if (url.pathname === "/rigenera" && request.method === "POST") return await rigenera(request, env, url);
      if (url.pathname === "/valuta" && request.method === "GET") return await paginaValuta(request, env, url);
      if (url.pathname === "/valuta" && request.method === "POST") return await eseguiValutazione(request, env, url);
      if (url.pathname === "/stemma.png") return new Response(stemmaBytes(), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" } });
      return pagina("Sistema di Gestione Gerarchia", "<p>Servizio attivo.</p>");
    } catch (e) {
      return pagina("Errore", `<p>Si è verificato un errore: ${esc(e.message)}</p>`, 500);
    }
  },
};

async function nuovaRichiesta(request, env, url) {
  if (request.headers.get("X-Token") !== env.FORM_TOKEN) return new Response("Non autorizzato", { status: 401 });
  const body = await request.json();
  const tipo = /qualifica/i.test(body.tipo) ? "qualifica" : /giorno/i.test(body.tipo) ? "giorno" : "inserimento";
  let nome = "", did = "", username = "";
  const righe = [];
  for (const r of body.risposte || []) {
    const titolo = String(r.titolo || "").trim();
    const valore = String(r.valore || "").trim();
    if (!valore) continue;
    if (/nome e cognome/i.test(titolo)) nome = valore.replace(/\s+/g, " ").toUpperCase();
    else if (/id discord/i.test(titolo)) did = valore.replace(/\D/g, "");
    else if (/username/i.test(titolo)) username = valore.replace(/^@/, "");
    else righe.push([titolo, valore]);
  }
  if (did.length < 17 || did.length > 20) did = "";
  const rec = { id: crypto.randomUUID(), tipo, nome, did, username, righe, ts: Math.floor(Date.now() / 1000), stato: "attesa" };

  // Prima si salva, poi si scrive su Discord. Il modulo riprova se non riceve risposta: la stessa richiesta,
  // ancora in attesa e arrivata da poco, non crea né un'altra riga né un altro messaggio.
  const impronta = JSON.stringify([tipo, nome, did, username, righe]);
  const { meta } = await env.DB.prepare(`INSERT INTO richieste (id, ts, stato, impronta, dati) SELECT ?1, ?2, 'attesa', ?3, ?4
    WHERE NOT EXISTS (SELECT 1 FROM richieste WHERE impronta = ?3 AND stato = 'attesa' AND ts > ?2 - ?5)`)
    .bind(rec.id, rec.ts, impronta, JSON.stringify(rec), CONFIG.SECONDI_DOPPIA).run();
  if (!meta.changes) return Response.json({ ok: true, doppia: true });

  // Se Discord non risponde la richiesta resta comunque nella dashboard.
  try {
    // RUOLO vuoto (prova): nessun tag. Non impostato (vero): Responsabile Gerarchia.
    const ruolo = env.RUOLO ?? CONFIG.RUOLO;
    const res = await discord(`${webhook(env)}?wait=true&with_components=true`, {
      method: "POST", body: await corpo(env, rec, url, { allowed_mentions: ruolo ? { roles: [ruolo] } : { parse: [] } }),
    });
    if (!res.ok) throw new Error(`Discord HTTP ${res.status}: ${await res.text()}`);
    rec.msgId = (await res.json()).id;
    // Solo il numero del messaggio: nel frattempo qualcuno può averla già valutata dalla dashboard.
    await env.DB.prepare("UPDATE richieste SET dati = json_set(dati, '$.msgId', ?) WHERE id = ?").bind(rec.msgId, rec.id).run();
    return Response.json({ ok: true, richiesta: rec.id, messaggio: rec.msgId });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: true, richiesta: rec.id, discord: e.message });
  }
}

// Corpo da mandare a Discord. Le immagini partono allegate: con un indirizzo esterno Discord
// mostra il messaggio prima di averle scaricate, e i riquadri restano vuoti.
async function corpo(env, rec, url, extra) {
  const { immagini, ...msg } = creaMessaggio(rec, { origin: url.origin, ruolo: env.RUOLO ?? CONFIG.RUOLO, data: dataItaliana(rec.ts).replace(" - ", ", "), versione: CONFIG.VERSIONE, tasti: env.TASTI !== "0" });
  const leggiImg = (n) => env.GERARCHIA_KV.get(`img:${n}`, "arrayBuffer");
  const file = await Promise.all(immagini.map((n) => {
    const [, prima, dopo] = n.match(/^cambio_(.+)_(.+)$/) || [];
    return prima ? fascettaCambio((x) => leggiImg(`pezzo-${x}`), prima, dopo) : leggiImg(n);
  }));
  const manca = immagini.filter((_, i) => !file[i]);
  if (manca.length) throw new Error(`Immagini non caricate: ${manca.join(", ")}`);
  const fd = new FormData();
  fd.append("payload_json", JSON.stringify({ ...msg, attachments: immagini.map((n, id) => ({ id, filename: `${n}.png` })), ...extra }));
  file.forEach((dati, i) => fd.append(`files[${i}]`, new Blob([dati], { type: "image/png" }), `${immagini[i]}.png`));
  return fd;
}

// content ed embeds vuoti: così si convertono anche i messaggi inviati col vecchio formato.
const aggiorna = async (env, rec, url) => discord(`${webhook(env)}/messages/${rec.msgId}?with_components=true`, {
  method: "PATCH", body: await corpo(env, rec, url, { content: null, embeds: [], allowed_mentions: { parse: [] } }),
});

async function paginaValuta(request, env, url) {
  const rec = await leggi(env, url.searchParams.get("r"));
  const esito = url.searchParams.get("e");
  if (!rec || !STATI[esito] || esito === "attesa") return pagina("Richiesta non trovata", "<p>Il link non è valido o la richiesta non esiste più.</p>", 404);
  if (rec.stato !== "attesa") return paginaGiaValutata(rec);
  if (esito === "approvata") {
    const c = await chiamaFoglio(env, datiFoglio(rec, true));
    if (c && c.blocco) return pagina("Valutazione richiesta", riepilogo(rec) + `<p class="err">${esc(c.motivo)}</p><p class="nota">Non è possibile approvare finché il problema non è risolto. Puoi comunque <a href="/valuta?r=${esc(rec.id)}&e=respinta">respingere la richiesta</a>.</p>`);
  }
  const autorizzato = await cookieValido(request, env);
  return pagina("Valutazione richiesta", riepilogo(rec) + modulo(rec, esito, !autorizzato));
}

// Registra l'esito: aggiorna il foglio (se approvata), il messaggio su Discord e il registro.
// Ritorna il motivo se il foglio blocca l'approvazione.
async function registraEsito(env, rec, esito, chi, url) {
  if (esito === "approvata") {
    const f = rec.foglio && rec.foglio.ok ? rec.foglio : await chiamaFoglio(env, datiFoglio(rec, false));
    if (f && f.blocco) return f.motivo || "Il foglio ha bloccato l'approvazione";
    if (f) {
      rec.foglio = { ok: !!f.ok, motivo: f.motivo || "", note: f.note || "", matricola: f.matricola || "" };
      await salva(env, rec);
    }
  }
  rec.stato = esito;
  rec.vts = Math.floor(Date.now() / 1000);
  rec.val = chi.nome;
  rec.valId = chi.id;
  const res = rec.msgId ? await aggiorna(env, rec, url) : null;
  if (!res) rec.senzaMessaggio = true;
  else if (!res.ok) {
    const testo = await res.text();
    // Messaggio cancellato da Discord (10008): la valutazione vale lo stesso.
    if (!testo.includes("10008")) throw new Error(`Discord HTTP ${res.status}: ${testo}`);
    rec.senzaMessaggio = true;
  }
  await salva(env, rec);
  return "";
}

// Ingresso per la dashboard: si raggiunge solo con il collegamento tra Worker, mai da internet.
// La dashboard passa l'ID Discord della sessione; chi può valutare lo decide VALUTATORI.
const foglioBreve = ({ foglio }) => ({ foglio: foglio ? (foglio.ok ? "ok" : "manuale") : null, fnote: foglio ? foglio.note || foglio.motivo || "" : "" });
const perDash = (rec) => ({
  id: rec.id, tipo: rec.tipo, titolo: TITOLI[rec.tipo], nome: nomeProprio(rec.nome || ""), did: rec.did || "", ts: rec.ts, stato: rec.stato,
  vts: rec.vts || null, val: rec.val ? nomeProprio(rec.val) : "",
  ...foglioBreve(rec),
  senzaMessaggio: !!rec.senzaMessaggio,
  ...dettagli(rec),
});

export class Dash extends WorkerEntrypoint {
  async elenco(did) {
    if (!CONFIG.VALUTATORI[did]) return { errore: "riservato" };
    return { richieste: (await elencoRichieste(this.env)).map(perDash) };
  }
  // Ridisegna i messaggi già inviati (dopo un cambio di grafica), senza nuovi tag. Lo stato non cambia.
  async ridisegna(ids) {
    return Promise.all(ids.map(async (id) => {
      const rec = await leggi(this.env, id);
      if (!rec) return { id, errore: "inesistente" };
      const res = await aggiorna(this.env, rec, new URL(CONFIG.INDIRIZZO));
      return { id, status: res.status, ...(res.ok ? {} : { errore: (await res.text()).slice(0, 200) }) };
    }));
  }
  // Toglie da Discord i messaggi di queste richieste. La richiesta e il foglio restano come sono.
  async cancella(ids) {
    return Promise.all(ids.map(async (id) => {
      const rec = await leggi(this.env, id);
      if (!rec?.msgId) return { id, errore: "inesistente" };
      const res = await discord(`${webhook(this.env)}/messages/${rec.msgId}`, { method: "DELETE" });
      return { id, messaggio: rec.msgId, status: res.status };
    }));
  }
  async valuta(did, id, esito) {
    const nome = CONFIG.VALUTATORI[did];
    if (!nome) return { errore: "riservato" };
    if (esito !== "approvata" && esito !== "respinta") return { errore: "esito" };
    const rec = await leggi(this.env, id);
    if (!rec) return { errore: "inesistente" };
    if (rec.stato !== "attesa") return { errore: "valutata", richiesta: perDash(rec) };
    const blocco = await registraEsito(this.env, rec, esito, { id: did, nome }, new URL(CONFIG.INDIRIZZO));
    return blocco ? { errore: "blocco", motivo: blocco } : { richiesta: perDash(rec) };
  }
}

async function eseguiValutazione(request, env, url) {
  const form = await request.formData();
  const rec = await leggi(env, form.get("r"));
  const esito = form.get("e");
  if (!rec || !STATI[esito] || esito === "attesa") return pagina("Richiesta non trovata", "<p>Il link non è valido o la richiesta non esiste più.</p>", 404);
  if (rec.stato !== "attesa") return paginaGiaValutata(rec);

  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8" });
  let chi = await cookieValido(request, env);
  if (!chi) {
    const ip = request.headers.get("CF-Connecting-IP") || "?";
    const tentativi = await codiciSbagliati(env, ip);
    if (tentativi >= CONFIG.MAX_TENTATIVI) return pagina("Troppi tentativi", "<p>Hai sbagliato il codice troppe volte. Riprova tra 15 minuti.</p>", 429);
    chi = valutatoreDaCodice(env, String(form.get("pin") || ""));
    if (!chi) {
      await segnaSbagliato(env, ip, tentativi + 1);
      return pagina("Codice errato", riepilogo(rec) + `<p class="err">Codice errato. Tentativi rimasti: ${CONFIG.MAX_TENTATIVI - tentativi - 1}</p>` + modulo(rec, esito, true), 403);
    }
    headers.append("Set-Cookie", `valutatore=${await creaCookie(env, chi.id)}; Path=/; Max-Age=${CONFIG.GIORNI_COOKIE * 86400}; HttpOnly; Secure; SameSite=Lax`);
  }

  const blocco = await registraEsito(env, rec, esito, chi, url);
  if (blocco) {
    return new Response(paginaHtml("Approvazione non possibile", riepilogo(rec) + `<p class="err">${esc(blocco)}</p><p class="nota">Risolvi il problema nel foglio e riprova, oppure respingi la richiesta.</p>`), { status: 409, headers });
  }
  const esitoFoglio = !rec.foglio ? "" : rec.foglio.ok
    ? `<p class="nota"><b>Foglio aggiornato.</b> ${esc(rec.foglio.note)}</p>`
    : `<p class="err">Il foglio non è stato aggiornato: ${esc(rec.foglio.motivo)}. Aggiornalo a mano.</p>`;
  const html = paginaHtml("Valutazione registrata", timbro(rec) + riepilogo(rec) + esitoFoglio + `<p class="nota">Il messaggio su Discord è stato aggiornato. Puoi chiudere questa pagina.</p>`);
  return new Response(html, { status: 200, headers });
}

async function rigenera(request, env, url) {
  if (request.headers.get("X-Token") !== env.FORM_TOKEN) return new Response("Non autorizzato", { status: 401 });
  const { richieste } = await request.json();
  const esiti = [];
  for (const id of richieste || []) {
    const rec = await leggi(env, id);
    if (!rec) { esiti.push({ id, ok: false }); continue; }
    const res = await aggiorna(env, rec, url);
    esiti.push({ id, ok: res.ok, status: res.status });
  }
  return Response.json(esiti);
}

// Le ultime richieste, dalla più recente; quelle in attesa ci sono sempre tutte.
async function elencoRichieste(env) {
  const { results } = await env.DB.prepare("SELECT dati FROM richieste ORDER BY stato = 'attesa' DESC, ts DESC LIMIT ?").bind(CONFIG.QUANTE).all();
  return results.map((r) => JSON.parse(r.dati)).sort((a, b) => b.ts - a.ts);
}

const salva = (env, rec) => env.DB.prepare("UPDATE richieste SET stato = ?, dati = ? WHERE id = ?").bind(rec.stato, JSON.stringify(rec), rec.id).run();

const adesso = () => Math.floor(Date.now() / 1000);
const codiciSbagliati = async (env, ip) => (await env.DB.prepare("SELECT n FROM tentativi WHERE ip = ? AND scade > ?").bind(ip, adesso()).first("n")) || 0;
const segnaSbagliato = (env, ip, n) => env.DB.prepare("INSERT OR REPLACE INTO tentativi (ip, n, scade) VALUES (?, ?, ?)").bind(ip, n, adesso() + 900).run();

async function paginaLog(request, env, url) {
  const headers = new Headers({ "Content-Type": "text/html; charset=utf-8" });
  let errore = "";
  if (!(await cookieValido(request, env))) {
    if (request.method === "POST") {
      const pin = String((await request.formData()).get("pin") || "");
      const ip = request.headers.get("CF-Connecting-IP") || "?";
      const tentativi = await codiciSbagliati(env, ip);
      if (tentativi >= CONFIG.MAX_TENTATIVI) return pagina("Troppi tentativi", "<p class=\"nota\">Hai sbagliato il codice troppe volte. Riprova tra 15 minuti.</p>", 429);
      const chi = valutatoreDaCodice(env, pin);
      if (chi) {
        return new Response(null, { status: 303, headers: { Location: "/log", "Set-Cookie": `valutatore=${await creaCookie(env, chi.id)}; Path=/; Max-Age=${CONFIG.GIORNI_COOKIE * 86400}; HttpOnly; Secure; SameSite=Lax` } });
      }
      await segnaSbagliato(env, ip, tentativi + 1);
      errore = `<p class="err">Codice errato. Tentativi rimasti: ${CONFIG.MAX_TENTATIVI - tentativi - 1}</p>`;
    }
    return pagina("Registro valutazioni", `<p class="nota" style="margin-top:6px">Area riservata. Inserisci il codice del valutatore per consultare il registro.</p>${errore}
<form method="post" action="/log"><label for="pin">Codice del valutatore</label><input id="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required autofocus><button class="si" type="submit">Accedi al registro</button></form>`, errore ? 403 : 200);
  }

  const lista = (await elencoRichieste(env)).map((x) => ({ ...x, ...foglioBreve(x) }));
  const filtro = url.searchParams.get("stato") || "";
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const conta = (st) => lista.filter((x) => x.stato === st).length;
  const visibili = lista.filter((x) => (!filtro || x.stato === filtro) && (!q || (x.nome || "").toLowerCase().includes(q)));
  const tab = (st, etichetta, n) => `<a href="/log${st ? `?stato=${st}` : ""}" class="${filtro === st ? "att" : ""}">${etichetta} <b>${n}</b></a>`;
  const righe = visibili.map((x) => {
    const t = TIPI[x.tipo] || { oggetto: x.tipo };
    const dettaglio = (x.righe || []).map(([, v]) => corretto(v)).join(x.tipo === "inserimento" ? " · " : " → ");
    return `<tr><td>${dataItaliana(x.ts)}</td><td>${esc(t.oggetto)}</td><td><b>${esc(x.nome || "—")}</b></td><td>${esc(dettaglio)}</td><td><span class="esito ${x.stato}">${LOG_ESITO[x.stato]}</span></td><td>${x.vts ? `${esc(x.val || CONFIG.VALUTATORE_NOME)}<br><small>${dataItaliana(x.vts)}</small>` : "—"}</td><td title="${esc(x.fnote || "")}">${x.foglio === "ok" ? `<span class="esito approvata">Aggiornato</span>` : x.foglio === "manuale" ? `<span class="esito respinta">A mano</span>` : "—"}</td></tr>`;
  }).join("");
  const corpo = `<div class="tabs">${tab("", "Tutte", lista.length)}${tab("attesa", "In attesa", conta("attesa"))}${tab("approvata", "Approvate", conta("approvata"))}${tab("respinta", "Respinte", conta("respinta"))}
<form method="get" action="/log" class="cerca">${filtro ? `<input type="hidden" name="stato" value="${esc(filtro)}">` : ""}<input type="search" name="q" value="${esc(q)}" placeholder="Cerca per nome e cognome"></form></div>
${visibili.length ? `<div class="scroll"><table class="log"><thead><tr><th>Ricevuta il</th><th>Richiesta</th><th>Operatore Richiedente</th><th>Dettaglio</th><th>Esito</th><th>Valutata da</th><th>Foglio</th></tr></thead><tbody>${righe}</tbody></table></div>` : `<p class="nota">Nessuna richiesta trovata.</p>`}`;
  return new Response(paginaHtml("Registro valutazioni", corpo, true), { status: 200, headers });
}

const LOG_ESITO = { attesa: "In attesa", approvata: "Approvata", respinta: "Respinta" };

const ESITO = { approvata: "Approvata", respinta: "Respinta" };

function paginaGiaValutata(rec) {
  return pagina("Pratica già valutata", timbro(rec) + riepilogo(rec) + `<p class="nota">Questa richiesta è stata valutata il ${dataItaliana(rec.vts)} e non può essere modificata.</p>`);
}

function timbro(rec) {
  return `<div class="timbro ${rec.stato}"><span>${ESITO[rec.stato]}</span><small>${esc(rec.val || CONFIG.VALUTATORE_NOME)} &middot; ${dataItaliana(rec.vts)}</small></div>`;
}

function riepilogo(rec) {
  const t = TIPI[rec.tipo];
  const righe = [["Operatore Richiedente", rec.nome || "—"], ...rec.righe.map(([k, v]) => [k.replace(/^[^│]*│\s*/, "").replace(/:\s*$/, ""), corretto(v)])];
  return `<p class="pratica">Pratica n. ${esc(rec.id.slice(0, 8).toUpperCase())} &middot; ricevuta il ${dataItaliana(rec.ts)}</p>
<h2>${esc(t.oggetto)}</h2>
<dl>${righe.map(([k, v]) => `<div class="r"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>`;
}

function modulo(rec, esito, chiediPin) {
  const approva = esito === "approvata";
  return `<form method="post" action="/valuta">
    <input type="hidden" name="r" value="${esc(rec.id)}"><input type="hidden" name="e" value="${esc(esito)}">
    ${chiediPin ? `<label for="pin">Codice del valutatore</label><input id="pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required autofocus>` : ""}
    <button class="${approva ? "si" : "no"}" type="submit">${approva ? "Conferma approvazione" : "Conferma respingimento"}</button>
  </form>`;
}

function pagina(titolo, corpo, status = 200, largo = false) {
  return new Response(paginaHtml(titolo, corpo, largo), { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}

function paginaHtml(titolo, corpo, largo = false) {
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titolo)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Titillium+Web:wght@400;600;700&display=swap" rel="stylesheet">
<style>
:root{--ink:#17324d;--muted:#5d7084;--blu:#0066cc;--carta:#f4f2ec;--linea:#c9c4b6}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:var(--carta);color:var(--ink);font:400 16px/1.5 "Titillium Web","Segoe UI",system-ui,sans-serif;display:flex;flex-direction:column}
.top{background:var(--ink);color:#fff;display:flex;align-items:center;gap:14px;padding:12px 20px}
.top img{height:46px;width:auto}
.top b{display:block;font-size:15px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}
.top span{display:block;font-size:13px;color:#b9c7d6}
.tri{display:flex;height:4px}.tri i{flex:1}.tri i:nth-child(1){background:#009246}.tri i:nth-child(2){background:#fff}.tri i:nth-child(3){background:#ce2b37}
main{flex:1;display:flex;justify-content:center;padding:28px 16px}
.foglio{width:100%;max-width:560px;height:max-content;background:#fff;border:1px solid var(--linea);padding:30px 32px 34px}
h1{margin:0 0 4px;font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
h2{margin:6px 0 14px;font-size:26px;line-height:1.2;font-weight:700}
.pratica{margin:14px 0 0;font-size:13px;color:var(--muted)}
dl{margin:0}
.r{display:flex;gap:16px;padding:10px 0;border-bottom:1px dotted #9aa9b9}
.r:first-child{border-top:1px solid var(--ink)}
dt{flex:0 0 40%;color:var(--muted)}dd{margin:0;font-weight:600}
label{display:block;margin:28px 0 8px;font-size:12px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
input[type=password]{width:100%;padding:12px 14px;border:1px solid #8fa0b3;border-radius:2px;background:#fff;color:var(--ink);font:700 22px/1 "Titillium Web",sans-serif;letter-spacing:.4em}
input[type=password]:focus{outline:2px solid var(--blu);outline-offset:1px;border-color:var(--blu)}
button{display:block;width:100%;margin-top:20px;padding:15px;border:0;border-radius:2px;color:#fff;cursor:pointer;font:700 14px/1 "Titillium Web",sans-serif;letter-spacing:.14em;text-transform:uppercase}
button.si{background:#1f6f3f}button.no{background:#a32a2a}button:hover{filter:brightness(1.15)}
.timbro{display:inline-block;margin:4px 0 6px;padding:8px 20px 9px;border:3px double currentColor;border-radius:3px;transform:rotate(-2.5deg);text-align:center;text-transform:uppercase}
.timbro span{display:block;font-size:28px;font-weight:700;letter-spacing:.16em}
.timbro small{display:block;font-size:11px;font-weight:600;letter-spacing:.08em;margin-top:1px}
.timbro.approvata{color:#1f6f3f}.timbro.respinta{color:#a32a2a}
.nota{margin:22px 0 0;font-size:14px;color:var(--muted)}
.err{margin:22px 0 0;padding:10px 12px;border-left:4px solid #a32a2a;background:#f9ecec;color:#7d1f1f;font-weight:600}
.foglio.largo{max-width:1040px}
.tabs{display:flex;flex-wrap:wrap;gap:6px 22px;align-items:center;margin:6px 0 18px;border-bottom:1px solid var(--linea);padding-bottom:10px}
.tabs a{color:var(--muted);text-decoration:none;font-weight:600;padding-bottom:4px;border-bottom:3px solid transparent}.tabs a b{font-weight:700}
.tabs a.att{color:var(--ink);border-bottom-color:var(--blu)}.tabs a:hover{color:var(--ink)}
.cerca{margin-left:auto}.cerca input{width:230px;padding:8px 10px;border:1px solid #8fa0b3;border-radius:2px;font:400 14px "Titillium Web",sans-serif;letter-spacing:0}
.scroll{overflow-x:auto}
table.log{width:100%;border-collapse:collapse;font-size:14px}
table.log th{text-align:left;font-size:11px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);padding:8px 10px;border-bottom:1px solid var(--ink);white-space:nowrap}
table.log td{padding:10px;border-bottom:1px dotted #9aa9b9;vertical-align:top}
table.log small{color:var(--muted)}
.esito{display:inline-block;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;padding:2px 8px;border:2px solid currentColor;border-radius:2px;white-space:nowrap}
.esito.approvata{color:#1f6f3f}.esito.respinta{color:#a32a2a}.esito.attesa{color:#8a6a00}
footer a{color:var(--muted)}
footer{padding:14px 20px 22px;text-align:center;font-size:12px;color:var(--muted);letter-spacing:.04em}
@media(max-width:480px){.foglio{padding:24px 20px 28px}.r{flex-direction:column;gap:0}dt{flex:none;font-size:13px}h2{font-size:23px}}
</style></head><body>
<header class="top"><img src="/stemma.png" alt=""><div><b>Polizia di Stato</b><span>Sistema di Gestione Gerarchia &middot; PDS XI</span></div></header>
<div class="tri"><i></i><i></i><i></i></div>
<main><div class="foglio${largo ? " largo" : ""}"><h1>${esc(titolo)}</h1>${corpo}</div></main>
<footer>Sistema di Gestione Gerarchia &middot; ${esc(CONFIG.VERSIONE)} &middot; <a href="/log">Registro valutazioni</a></footer>
</body></html>`;
}

async function leggi(env, id) {
  if (!id || !/^[0-9a-f-]{36}$/.test(id)) return null;
  const dati = await env.DB.prepare("SELECT dati FROM richieste WHERE id = ?").bind(id).first("dati");
  return dati ? JSON.parse(dati) : null;
}

async function firma(env, testo) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.COOKIE_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(testo));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function creaCookie(env, id) {
  const scadenza = Date.now() + CONFIG.GIORNI_COOKIE * 86400000;
  return `${scadenza}.${id}.${await firma(env, `${scadenza}.${id}`)}`;
}

async function cookieValido(request, env) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)valutatore=(\d+)\.(\d+)\.([0-9a-f]+)/);
  if (!m || Number(m[1]) < Date.now() || !CONFIG.VALUTATORI[m[2]]) return null;
  if (!uguali(m[3], await firma(env, `${m[1]}.${m[2]}`))) return null;
  return { id: m[2], nome: CONFIG.VALUTATORI[m[2]] };
}

function valutatoreDaCodice(env, codice) {
  let trovato = null;
  const codici = JSON.parse(env.CODICI || "{}");
  for (const [c, id] of Object.entries(codici)) {
    if (uguali(codice, c) && CONFIG.VALUTATORI[id]) trovato = { id, nome: CONFIG.VALUTATORI[id] };
  }
  return trovato;
}

function uguali(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function webhook(env) {
  return String(env.DISCORD_WEBHOOK || "").replace(/\/+$/, "");
}

async function discord(url, opts) {
  for (let t = 0; t < 4; t++) {
    const res = await fetch(url, opts);
    if (res.status !== 429) return res;
    const j = await res.json().catch(() => ({}));
    await new Promise((r) => setTimeout(r, (j.retry_after ?? 2) * 1000 + 250));
  }
  throw new Error("Rate limit Discord");
}

let STEMMA = null;
function stemmaBytes() {
  if (!STEMMA) STEMMA = Uint8Array.from(atob(STEMMA_B64), (c) => c.charCodeAt(0));
  return STEMMA;
}

function datiFoglio(rec, soloControllo) {
  const val = (re) => (rec.righe.find(([k]) => re.test(k)) || [])[1] || "";
  const base = { tipo: rec.tipo, did: rec.did, nome: rec.nome, soloControllo: !!soloControllo };
  if (rec.tipo === "giorno") return { ...base, attuale: val(/attuale/i), nuovo: val(/nuovo/i) };
  if (rec.tipo === "qualifica") return { ...base, attuale: val(/attuale/i), nuova: val(/nuova/i) };
  return { ...base, giorno: val(/giorno/i), qualifica: val(/qualifica/i), username: rec.username || "" };
}

async function chiamaFoglio(env, payload) {
  if (!env.SHEET_URL) return null;
  try {
    const res = await fetch(env.SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...payload, token: env.SHEET_TOKEN }),
      redirect: "follow",
      signal: AbortSignal.timeout(25000),
    });
    try { return JSON.parse(await res.text()); } catch { return { ok: false, motivo: "Risposta non valida dal foglio" }; }
  } catch (e) {
    return { ok: false, motivo: "Il foglio non ha risposto" };
  }
}

function dataItaliana(ts) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(ts * 1000)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} - ${p.hour}:${p.minute}`;
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

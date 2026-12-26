// Fasce dei messaggi delle prenotazioni, stesso disegno della gerarchia (566x92 a 4x).
import { createRequire } from "module";
import fs from "fs";
const { chromium } = createRequire("/opt/")("playwright");
const qui = new URL(".", import.meta.url).pathname, casa = qui + "../../";
const b64 = (p) => fs.readFileSync(casa + p).toString("base64");
const font = (w) => `@font-face{font-family:G;font-weight:${w};src:url(data:font/woff2;base64,${b64(`sito-principale/qualifiche/node_modules/@astryxdesign/theme-neutral/fonts/figtree-latin-${w}-normal.woff2`)})}`;
const base = `${font(600)}${font(700)}*{margin:0;box-sizing:border-box}body{background:#17181c;font-family:G;color:#fff;overflow:hidden}`;
const stemma = `data:image/png;base64,${b64("public/assets/stemma-polizia.png")}`;
// Servizio: [titolo della fascia, icona (Font Awesome Free, CC BY 4.0), simbolo piccolo].
const SERVIZI = {
  colloquio: ["Colloquio di Lavoro", "briefcase"],
  "richiesta-armi": ["Richiesta Licenza Armi", "gun", "question"],
  "rilascio-armi": ["Rilascio Licenza Armi", "gun", "check"],
  denuncia: ["Denuncia, Querela, Esposto", "file-signature"],
  urp: ["Sportello URP", "circle-info"],
  questore: ["Colloquio con il Questore", "user-tie"]
};
const STATI = {
  attesa: ["In Attesa", "#f5b91f", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'],
  confermata: ["Confermata", "#3ccf7e", '<path d="M5 12.5l4.6 4.6L19.2 7.4"/>'],
  rifiutata: ["Rifiutata", "#ff6b70", '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>']
};

fs.mkdirSync(qui + "file", { recursive: true });
const b = await chromium.launch();
async function scatta(w, h, nomi, scala = 4) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scala });
  for (const [nome, css, html] of nomi) {
    await p.setContent(`<style>${base}${css}</style>${html}`);
    await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
    await p.screenshot({ path: `${qui}file/${nome}.png` });
  }
  await p.close();
}
const fasce = Object.entries(SERVIZI).flatMap(([t, [tit]]) => Object.entries(STATI).map(([s, [w, c, ic]]) => [`fascia-${t}-${s}`,
  `body{height:92px;position:relative}.l{position:absolute;inset:0 0 3px;display:flex;align-items:center;gap:14px;padding:0 16px}img{height:70px}h1{flex:1;white-space:nowrap;font-size:24px;line-height:32px;font-weight:700;letter-spacing:-.015em}p{flex:none;white-space:nowrap;display:flex;align-items:center;gap:6px;height:36px;padding:0 13px 0 9px;border-radius:18px;background:${c}26;color:${c};font-size:17px;font-weight:600}svg{width:20px;height:20px;fill:none;stroke:${c};stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}.b{position:absolute;left:0;right:0;bottom:0;height:3px;background:${c}}`,
  `<div class=l><img src="${stemma}"><h1>${tit}</h1><p><svg viewBox="0 0 24 24">${ic}</svg>${w}</p></div><div class=b></div>`]));
await scatta(566, 92, fasce);
const svg = (n) => fs.readFileSync(`${qui}icone/${n}.svg`, "utf8");
const cssIcona = `body{height:85px;display:flex;align-items:center;justify-content:center}.i{position:relative;display:flex}.i>svg{width:46px;height:46px}.gun>svg{width:58px;height:52px}i{position:absolute;right:-9px;bottom:-7px;width:26px;height:26px;border-radius:50%;background:#6db3f5;border:3px solid #17181c;display:flex;align-items:center;justify-content:center}i svg{width:11px;height:12px;color:#17181c}`;
await scatta(85, 85, Object.entries(SERVIZI).map(([t, [, ic, seg]]) => [`icona-${t}`, cssIcona, `<div class="i ${ic}">${svg(ic)}${seg ? `<i>${svg(seg)}</i>` : ""}</div>`]));
await b.close();
console.log(fasce.length, "fasce");

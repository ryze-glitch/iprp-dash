// Fasce dei messaggi delle prenotazioni, stesso disegno della gerarchia (566x92 a 4x).
import { createRequire } from "module";
import fs from "fs";
const { chromium } = createRequire("/opt/")("playwright");
const qui = new URL(".", import.meta.url).pathname, casa = qui + "../../";
const b64 = (p) => fs.readFileSync(casa + p).toString("base64");
const font = (w) => `@font-face{font-family:G;font-weight:${w};src:url(data:font/woff2;base64,${b64(`sito-principale/qualifiche/node_modules/@astryxdesign/theme-neutral/fonts/figtree-latin-${w}-normal.woff2`)})}`;
const base = `${font(600)}${font(700)}*{margin:0;box-sizing:border-box}body{background:#17181c;font-family:G;color:#fff;overflow:hidden}`;
const stemma = `data:image/png;base64,${b64("public/assets/stemma-polizia.png")}`;
// Servizio: [titolo della fascia, icona a linea lucide, la stessa famiglia dei banner dei moduli].
const SERVIZI = {
  colloquio: ["Colloquio di Lavoro", "briefcase-business"],
  "richiesta-armi": ["Richiesta Licenza Armi", "pistola"],
  "rilascio-armi": ["Rilascio Licenza Armi", "id-card"],
  denuncia: ["Denuncia, Querela, Esposto", "scale"],
  urp: ["Sportello URP", "messages-square"],
  questore: ["Colloquio con il Questore", "landmark"]
};
// Lucide non ha una pistola: disegnata qui con lo stesso tratto.
const PISTOLA = '<path d="M3 6h17a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1l1.6 6.8a1 1 0 0 1-1 1.2h-3.5a1 1 0 0 1-1-.8L13.4 11H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z"/><path d="M14.2 14.6h-2.9A1.8 1.8 0 0 1 9.5 12.8V11"/><path d="M17 8.5h.01M5 6V4.8"/>';
const forme = (n) => n === "pistola" ? PISTOLA : [...fs.readFileSync(`${casa}node_modules/lucide-react/dist/esm/icons/${n}.mjs`, "utf8").matchAll(/\[\s*"(\w+)",\s*(\{[^}]*\})/g)]
  .map(([, t, a]) => `<${t} ${[...a.matchAll(/(\w+):\s*"([^"]*)"/g)].filter(([, k]) => k !== "key").map(([, k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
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
// Come i banner dei moduli: stemma, titolo, stato sotto e riquadro del servizio a destra.
const BLU = "#5aa9f0";
const fasce = Object.entries(SERVIZI).flatMap(([t, [tit, ic]]) => Object.entries(STATI).map(([s, [w, c, seg]]) => [`fascia-${t}-${s}`,
  `body{height:92px}.l{height:89px;display:flex;align-items:center;gap:16px;padding:0 16px}img{height:70px}.t{flex:1}h1{white-space:nowrap;font-size:25px;line-height:30px;font-weight:700;letter-spacing:-.015em}p{display:flex;align-items:center;gap:6px;margin-top:4px;color:${c};font-size:18px;font-weight:600}svg{fill:none;stroke-linecap:round;stroke-linejoin:round}p svg{width:19px;height:19px;stroke:${c};stroke-width:2.6}.q{width:64px;height:64px;border-radius:15px;background:${BLU}26;display:flex;align-items:center;justify-content:center}.q svg{width:38px;height:38px;stroke:${BLU};stroke-width:1.8}.b{height:3px;background:${c}}`,
  `<div class=l><img src="${stemma}"><div class=t><h1>${tit}</h1><p><svg viewBox="0 0 24 24">${seg}</svg>${w}</p></div><div class=q><svg viewBox="0 0 24 24">${forme(ic)}</svg></div></div><div class=b></div>`]));
await scatta(566, 92, fasce);
await b.close();
console.log(fasce.length, "fasce");

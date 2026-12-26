// Genera le immagini del messaggio in immagini/file/. Misure = 4 volte quelle con cui Discord le mostra (566x92 e 85x85).
import { createRequire } from "module";
import fs from "fs";
import { GRADI, SIGLE } from "../src/messaggio.js";
const { chromium } = createRequire("/opt/")("playwright");
const qui = new URL(".", import.meta.url).pathname, casa = qui + "../../";
const b64 = (p) => fs.readFileSync(casa + p).toString("base64");
const font = (w) => `@font-face{font-family:G;font-weight:${w};src:url(data:font/woff2;base64,${b64(`sito-principale/qualifiche/node_modules/@astryxdesign/theme-neutral/fonts/figtree-latin-${w}-normal.woff2`)})}`;
const base = `${font(600)}${font(700)}*{margin:0;box-sizing:border-box}body{background:#17181c;font-family:G;color:#fff;overflow:hidden}`;
const stemma = `data:image/png;base64,${b64("public/assets/stemma-polizia.png")}`;
const insegna = (g) => `data:image/svg+xml;base64,${b64(`sito-principale/qualifiche/insegne/${g}.svg`)}`;
const TITOLI = { qualifica: "Aggiornamento Qualifica", inserimento: "Inserimento in Gerarchia", giorno: "Modifica Giorno Libero" };
const STATI = {
  attesa: ["In Attesa", "#f5b91f", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>'],
  approvata: ["Approvata", "#3ccf7e", '<path d="M5 12.5l4.6 4.6L19.2 7.4"/>'],
  respinta: ["Respinta", "#ff6b70", '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>']
};
const GIORNI = { lunedi: "Lun", martedi: "Mar", mercoledi: "Mer", giovedi: "Gio", venerdi: "Ven", sabato: "Sab", domenica: "Dom", nessuno: "–" };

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
const fasce = Object.entries(TITOLI).flatMap(([t, tit]) => Object.entries(STATI).map(([s, [w, c, ic]]) => [`fascia-${t}-${s}`,
  `body{height:92px;position:relative}.l{position:absolute;inset:0 0 3px;display:flex;align-items:center;gap:16px;padding:0 18px}img{height:70px}h1{flex:1;white-space:nowrap;font-size:25px;line-height:32px;font-weight:700;letter-spacing:-.015em}p{display:flex;align-items:center;gap:7px;height:40px;padding:0 14px 0 10px;border-radius:20px;background:${c}26;color:${c};font-size:19px;font-weight:600}svg{width:20px;height:20px;fill:none;stroke:${c};stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}.b{position:absolute;left:0;right:0;bottom:0;height:3px;background:${c}}`,
  `<div class=l><img src="${stemma}"><h1>${tit}</h1><p><svg viewBox="0 0 24 24">${ic}</svg>${w}</p></div><div class=b></div>`]));
const cssMini = `body{height:85px;display:flex;align-items:center;justify-content:center}img{height:62px;max-width:62px;object-fit:contain}.s{display:flex;flex-direction:column;align-items:center;color:#d3d4d8}.s b{font-size:24px;line-height:20px;font-weight:700;letter-spacing:-.01em}.s i{height:2.5px;align-self:stretch;min-width:36px;background:#d3d4d8;margin:3px 0 4px}.s img{height:39px}.c{width:60px;height:60px;border-radius:9px;overflow:hidden;background:#fff;color:#17181c;display:flex;flex-direction:column}.c i{height:16px;background:#e2373d}.c b{flex:1;display:flex;align-items:center;justify-content:center;font-size:25px;font-weight:700;letter-spacing:-.02em;line-height:1}`;
const mini = [
  ["stemma", cssMini, `<img src="${stemma}">`],
  ...GRADI.map((g) => [`grado-${g}`, cssMini, `<img src="${insegna(g)}">`]),
  ...Object.entries(SIGLE).map(([g, t]) => [`grado-${g}`, cssMini, `<div class=s><b>${t}</b><i></i><img src="${insegna("agente")}"></div>`]),
  ...Object.entries(GIORNI).map(([g, t]) => [`giorno-${g}`, cssMini, `<div class=c><i></i><b>${t}</b></div>`])
];
await Promise.all([scatta(566, 92, fasce), scatta(85, 85, mini.slice(0, 16)), scatta(85, 85, mini.slice(16))]);
// Fascetta Prima e Dopo a 2x: base con la freccia e una figura per lato, poi pezzi.py le prepara per il Worker.
const cssCambio = `body{width:566px;height:116px;display:grid;grid-template-columns:130px 56px 130px;justify-content:center;align-items:center}.l{height:100%;padding-top:11px;text-align:center;font-size:16px;line-height:18px;font-weight:600;color:#a4a6ae}.l+svg+.l{color:#fff}svg{width:40px;height:40px;justify-self:center;margin-top:27px;fill:none;stroke:#a4a6ae;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}`;
const cssPezzo = cssMini.replace("height:85px", "height:68px").replace("height:62px;max-width:62px", "height:66px;max-width:100px");
fs.mkdirSync(qui + "pezzi", { recursive: true });
await scatta(566, 116, [["../pezzi/base", cssCambio, `<div class=l>Prima</div><svg viewBox="0 0 24 24"><path d="M4 12h16M14 6l6 6-6 6"/></svg><div class=l>Dopo</div>`]], 2);
await scatta(110, 68, mini.flatMap(([n, , html]) => [
  [`../pezzi/dopo-${n}`, cssPezzo, html],
  [`../pezzi/prima-${n}`, `${cssPezzo}body>*{opacity:.55}`, html]
]), 2);
await b.close();
console.log(fasce.length + mini.length, "immagini");

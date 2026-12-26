// Intestazioni dei moduli Google (4:1, 1600x400 a 2x), stesso stile delle fasce Discord. Esce in modulo/.
import { createRequire } from "module";
import fs from "fs";
const { chromium } = createRequire("/opt/")("playwright");
const qui = new URL(".", import.meta.url).pathname, casa = qui + "../../";
const b64 = (p) => fs.readFileSync(casa + p).toString("base64");
const font = (w) => `@font-face{font-family:G;font-weight:${w};src:url(data:font/woff2;base64,${b64(`sito-principale/qualifiche/node_modules/@astryxdesign/theme-neutral/fonts/figtree-latin-${w}-normal.woff2`)})}`;
const stemma = `<img class=st src="data:image/png;base64,${b64("public/assets/stemma-polizia.png")}">`;
const ins = (g) => `<img src="data:image/svg+xml;base64,${b64(`sito-principale/qualifiche/insegne/${g}.svg`)}">`;
const css = `${font(600)}${font(700)}*{margin:0;box-sizing:border-box}body{width:1600px;height:400px;background:#17181c;font-family:G;color:#fff;position:relative;overflow:hidden}
.l{position:absolute;inset:0 0 10px;display:flex;align-items:center;gap:60px;padding:0 84px 0 76px}.st{height:300px}.t{flex:1}
h1{white-space:nowrap;font-size:86px;line-height:1.1;font-weight:700;letter-spacing:-.02em}p{margin-top:14px;font-size:40px;line-height:1.2;font-weight:600;color:#a4a6ae}
.o{width:330px;display:flex;flex-direction:column;align-items:center}.o>div:first-child img{height:112px}.o>svg{width:330px;height:44px;margin:10px 0;fill:none;stroke:#6d7078;stroke-width:4;stroke-linecap:round}.g{display:flex;width:330px}.g img{width:110px;height:92px;object-fit:contain}
.m{position:relative;width:250px;height:250px}.c{position:absolute;inset:16px 20px 4px 0;border-radius:28px;overflow:hidden;background:#fff}.c i{display:block;height:54px;background:#e2373d}.c div{display:grid;grid-template-columns:repeat(5,28px);gap:9px;justify-content:center;padding-top:16px}.c b{height:24px;border-radius:7px;background:#d5d7dd}.c .on{background:#e2373d}.c .no{background:none}
.m u{position:absolute;top:2px;left:54px;width:14px;height:40px;border-radius:7px;background:#a4a6ae;box-shadow:0 0 0 6px #17181c}.m u+u{left:162px}.clk{position:absolute;right:0;bottom:-8px;width:112px;fill:#17181c;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;background:#17181c;border-radius:50%;padding:7px}.clk circle{fill:#f5b91f;stroke:none}.clk path{stroke:#17181c;stroke-width:2.4}
.b{position:absolute;left:0;right:0;bottom:0;height:10px;background:linear-gradient(90deg,#009246 33.333%,#f1f2f1 33.333% 66.666%,#ce2b37 66.666%)}`;
const testo = (t, sotto = "Polizia di Stato – IPRP XI") => `<div class=t><h1>${t}</h1><p>${sotto}</p></div>`;
// Gerarchia: organigramma, chi comanda in alto.
const organigramma = `<div class=o><div>${ins("vice-questore")}</div><svg viewBox="0 0 330 44"><path d="M165 0v22M55 44V32a10 10 0 0 1 10-10h200a10 10 0 0 1 10 10v12M165 22v22"/></svg><div class=g>${["commissario", "ispettore", "sovrintendente"].map(ins).join("")}</div></div>`;
// Prenotazioni: mese con il giorno scelto e l'orologio.
const orologio = `<svg class=clk viewBox="0 0 24 24"><circle cx="12" cy="12" r="11"/><path d="M12 6.2V12l3.8 2.6"/></svg>`;
const mese = `<div class=m><div class=c><i></i><div>${Array.from({ length: 20 }, (_, n) => `<b${n === 7 ? " class=on" : n > 17 ? " class=no" : ""}></b>`).join("")}</div></div><u></u><u></u>${orologio}</div>`;
const versioni = {
  "gerarchia": stemma + testo("Richiesta Gerarchia") + organigramma,
  "prenotazioni": stemma + testo("Modulo Prenotazioni", "Questura di Roma – IPRP XI") + mese,
};
fs.mkdirSync(qui + "modulo", { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 400 }, deviceScaleFactor: 2 });
for (const [n, html] of Object.entries(versioni)) {
  await p.setContent(`<style>${css}</style><div class=l>${html}</div><div class=b></div>`);
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  await p.screenshot({ path: `${qui}modulo/${n}.png` });
}
await b.close();

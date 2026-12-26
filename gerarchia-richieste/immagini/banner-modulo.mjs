// Intestazioni dei moduli Google (4:1, 1600x400 a 2x), stesso stile delle fasce Discord. Esce in modulo/.
import { createRequire } from "module";
import fs from "fs";
const { chromium } = createRequire("/opt/")("playwright");
const qui = new URL(".", import.meta.url).pathname, casa = qui + "../../";
const b64 = (p) => fs.readFileSync(casa + p).toString("base64");
const font = (w) => `@font-face{font-family:G;font-weight:${w};src:url(data:font/woff2;base64,${b64(`sito-principale/qualifiche/node_modules/@astryxdesign/theme-neutral/fonts/figtree-latin-${w}-normal.woff2`)})}`;
const stemma = `<img class=st src="data:image/png;base64,${b64("public/assets/stemma-polizia.png")}">`;
const css = `${font(600)}${font(700)}*{margin:0;box-sizing:border-box}body{width:1600px;height:400px;background:#17181c;font-family:G;color:#fff;position:relative;overflow:hidden}
.l{position:absolute;inset:0 0 10px;display:flex;align-items:center;gap:60px;padding:0 84px 0 76px}.st{height:300px}.t{flex:1}
h1{white-space:nowrap;font-size:86px;line-height:1.1;font-weight:700;letter-spacing:-.02em}p{margin-top:14px;font-size:40px;line-height:1.2;font-weight:600;color:#a4a6ae}
.q{width:196px;height:196px;border-radius:44px;display:flex;align-items:center;justify-content:center}.q svg{width:112px;fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.b{position:absolute;left:0;right:0;bottom:0;height:10px;background:linear-gradient(90deg,#009246 33.333%,#f1f2f1 33.333% 66.666%,#ce2b37 66.666%)}`;
const testo = (t, sotto = "Polizia di Stato – IPRP XI") => `<div class=t><h1>${t}</h1><p>${sotto}</p></div>`;
// Icona a linea (lucide) su riquadro colorato, come le pillole dello stato nelle fasce.
const icona = (n, c) => {
  const x = fs.readFileSync(`${casa}node_modules/lucide-react/dist/esm/icons/${n}.mjs`, "utf8");
  const forme = [...x.matchAll(/\["(\w+)",\s*(\{[^}]*\})/g)].map(([, t, a]) => `<${t} ${[...a.matchAll(/(\w+):\s*"([^"]*)"/g)].filter(([, k]) => k !== "key").map(([, k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
  return `<div class=q style="background:${c}26"><svg viewBox="0 0 24 24" stroke="${c}">${forme}</svg></div>`;
};
const ger = ["Richiesta Gerarchia"], pre = ["Modulo Prenotazioni", "Questura di Roma – IPRP XI"];
const versioni = {
  gerarchia: stemma + testo("Modulo Richiesta Gerarchia"),
  prenotazioni: stemma + testo(...pre),
  "gerarchia-icona": stemma + testo(...ger) + icona("network", "#f5b91f"),
  "prenotazioni-icona": stemma + testo(...pre) + icona("calendar-clock", "#5aa9f0"),
};
fs.mkdirSync(qui + "modulo", { recursive: true });
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 400 }, deviceScaleFactor: 2 });
for (const [n, html] of Object.entries(versioni)) {
  await p.setContent(`<style>${css}</style><div class=l>${html}</div><div class=b></div>`);
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  await p.screenshot({ path: `${qui}modulo/${n}.png` });
}
await b.close();

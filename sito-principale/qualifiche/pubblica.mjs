// Genera ../pubblico-<pagina>: la pagina già scritta in HTML (React 19 la riattiva nel browser) e i suoi file.
// Uso: node pubblica.mjs [qualifiche | home]
// Barra, piè di pagina e script comuni vengono dalla pagina del sito (repo della-pds). Poi: ../carica.sh pubblico-<pagina>
import { build, transform } from "esbuild";
import { PurgeCSS } from "purgecss";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
const qui = import.meta.dirname, radice = path.join(qui, "../.."), nome = process.argv[2] || "qualifiche", home = nome === "home", esce = path.join(qui, `../pubblico-${nome}`);
if (!["qualifiche", "home"].includes(nome)) throw new Error("Pagina sconosciuta: " + nome);
const sito = process.env.SITO || path.join(radice, "../ryze-glitch/della-pds/sito-statico");
const BASE = `/_next/static/${nome}/`; // cartella che il Worker del sito serve dal KV con cache lunga
fs.rmSync(esce, { recursive: true, force: true });
fs.mkdirSync(path.join(esce, BASE), { recursive: true });
const scrivi = (nome, dati) => {
  const h = crypto.createHash("sha256").update(dati).digest("hex").slice(0, 10), f = nome.replace(/(\.\w+)$/, `-${h}$1`);
  fs.writeFileSync(path.join(esce, BASE, f), dati);
  return BASE + f;
};
const visti = new Map(); // foto e video: un file ciascuno, scritti solo se la pagina li usa
const media = (f) => { const d = fs.readFileSync(f), u = BASE + path.basename(f).replace(/(\.\w+)$/, `-${crypto.createHash("sha256").update(d).digest("hex").slice(0, 10)}$1`); visti.set(u, d); return u; };
const insegne = home ? {} : Object.fromEntries(fs.readdirSync(path.join(qui, "insegne")).filter((f) => f.endsWith(".svg")).map((f) => [f.slice(0, -4), scrivi(f, fs.readFileSync(path.join(qui, "insegne", f)))]));
const kernel = fs.readFileSync(path.join(radice, ".claude/skills/hairline-create/kernel.js"), "utf8") + "\nexport default HL;";
const comuni = {
  bundle: true, minify: true, write: false, outdir: "x", jsx: "automatic", target: "es2022", alias: { "@": radice }, define: { "process.env.NODE_ENV": '"production"' },
  plugins: [{ name: "locali", setup(b) {
    b.onResolve({ filter: /^(insegne|galloni|hairline):/ }, (a) => ({ path: a.path, namespace: "loc" }));
    b.onLoad({ filter: /\.(jpg|png|webp|mp4)$/ }, (a) => ({ contents: "export default " + JSON.stringify(media(a.path)), loader: "js" }));
    b.onLoad({ filter: /.*/, namespace: "loc" }, (a) => ({ contents: a.path === "hairline:kernel" ? kernel : "export default " + JSON.stringify(a.path === "insegne:" ? insegne : {}), loader: "js" }));
  } }],
};
const compila = async (f, o) => (await build({ ...comuni, ...o, entryPoints: [path.join(qui, "src", f)] })).outputFiles[0].text;
const js = await compila(home ? "home-browser.jsx" : "pagina-browser.jsx", { format: "iife", banner: { js: 'var process={env:{NODE_ENV:"production"}};' } });
const temp = path.join(qui, "node_modules/.pagina-server.cjs");
fs.writeFileSync(temp, await compila(home ? "home-server.jsx" : "pagina-server.jsx", { format: "cjs", platform: "node" }));
const { createRequire } = await import("node:module");
const html = createRequire(import.meta.url)(temp).html();

const purga = await new PurgeCSS().purge({ content: [{ raw: js + html, extension: "js" }], css: [{ raw: fs.readFileSync(path.join(qui, "node_modules/@astryxdesign/core/dist/astryx.css"), "utf8") }], safelist: { standard: [/^:/, "html", "body"] } });
const fogli = (home ? ["stile", "home", "moderna", "tris", "film"] : ["stile", "nuove"]).map((f) => fs.readFileSync(path.join(qui, `src/${f}.css`), "utf8"));
const css = (await transform(purga[0].css + "\n" + fogli.join("\n"), { loader: "css", minify: true })).code;
for (const [u, d] of visti) if (js.includes(u)) fs.writeFileSync(path.join(esce, u), d);
const uCss = scrivi("pagina.css", css), uJs = scrivi("pagina.js", js);

const cambia = (s, a, b) => { if (!(a instanceof RegExp ? a.test(s) : s.includes(a))) throw new Error("Modello cambiato: " + a); return s.replace(a, () => b); };
let t = fs.readFileSync(path.join(sito, `${nome}.html`), "utf8");
if (home) {
  // Restano barra, piè di pagina, annunci e avviso "nuove notizie"; via il caricamento animato e gli script della vecchia Home.
  t = cambia(t, /<section class="hero">[\s\S]*(?=<footer class="site-footer">)/, `<main id="main"><div id="home">${html}</div></main>\n\n    `);
  t = cambia(t, /\s*<div class="preloader"[\s\S]*?<\/div>/, "");
  t = cambia(t, /\s*<script src="vendor\/gsap[\s\S]*?gsap\.registerPlugin[\s\S]*?<\/script>/, "");
  t = cambia(t, /\s*<script src="sisfor\/home-hero.js"><\/script>/, "");
  t = cambia(t, /\s*<link rel="stylesheet" href="sisfor\/home-hero.css">\s*<link rel="stylesheet" href="sisfor\/home-servizi.css">/, "");
} else {
  t = cambia(t, /<main class="mz-wrap">[\s\S]*?<\/main>/, `<main id="main"><div id="qualifiche">${html}</div></main>`);
  t = cambia(t, "</title>", `</title>\n    <meta name="description" content="Le 28 qualifiche della Polizia di Stato IPRP: cinque ruoli, uno per piano, con la spallina di ogni grado.">`);
  t = cambia(t, /\s*<link rel="stylesheet" href="sisfor\/pagehead.css">\s*<link rel="stylesheet" href="sisfor\/manutenzione.css">/, "");
}
t = cambia(t, "</head>", `    <link rel="stylesheet" href="${uCss}">\n    <script defer src="${uJs}"></script>\n</head>`);
fs.writeFileSync(path.join(esce, `${nome}.html`), t);
console.log(`css ${css.length >> 10} KB, js ${js.length >> 10} KB, html ${t.length >> 10} KB, insegne ${Object.keys(insegne).length}`);

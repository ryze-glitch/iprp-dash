// Anteprima delle proposte: un solo file HTML con dentro tutto. Uso: node build.mjs <uscita.html> [avvio | avvio-varianti | avvio-nuove | avvio-terze | avvio-home | avvio-moderna | avvio-tris | avvio-vive | avvio-casa | avvio-film]
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
const qui = import.meta.dirname, radice = path.join(qui, "../..");
const sito = path.join(radice, "../ryze-glitch/della-pds/sito-statico");
const gradi = path.join(radice, "public/assets/gradi");
const uri = (f) => `data:image/${f.endsWith("svg") ? "svg+xml" : "png"};base64,${fs.readFileSync(f).toString("base64")}`;
const mappa = (dir, re) => "export default " + JSON.stringify(Object.fromEntries(fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => [f.replace(/\.\w+$/, ""), uri(path.join(dir, f))])));
const fonti = {
  "insegne:": () => mappa(path.join(qui, "insegne"), /\.svg$/),
  "galloni:": () => mappa(gradi, /^(?!.*-spallina).*\.png$/),
  "hairline:kernel": () => fs.readFileSync(path.join(radice, ".claude/skills/hairline-create/kernel.js"), "utf8") + "\nexport default HL;",
};
const r = await build({
  entryPoints: [path.join(qui, `src/${process.argv[3] || "avvio"}.jsx`)], banner: { js: 'var process={env:{NODE_ENV:"production"}};' }, bundle: true, minify: true, write: false, outdir: "x", jsx: "automatic", format: "iife", target: "es2022",
  define: { "process.env": '{"NODE_ENV":"production"}', "globalThis.process": "undefined", "process.env.NODE_ENV": '"production"' }, loader: { ".jpg": "dataurl", ".png": "dataurl", ".webp": "dataurl", ".mp4": "binary" }, alias: { "@": radice },
  plugins: [{ name: "locali", setup(b) {
    b.onResolve({ filter: /^(insegne|galloni|hairline):/ }, (a) => ({ path: a.path, namespace: "loc" }));
    b.onLoad({ filter: /.*/, namespace: "loc" }, (a) => ({ contents: fonti[a.path](), loader: "js" }));
  } }],
});
const js = r.outputFiles[0].text.replace(/<\/script/g, "<\\/script");
const leggi = (f) => fs.readFileSync(path.join(sito, f), "utf8");
const home = /^avvio-(home|moderna|tris|vive|casa|film)$/.test(process.argv[3]), t = leggi("qualifiche.html"), testa = home ? leggi("home.html") : t;
const assoluto = (h) => h.replace(/(href|src)="(?!https?:|data:|#|tel:)([^"]+)"/g, (_, a, v) => (a === "src" ? `src="${uri(path.join(sito, v))}"` : `href="https://polizia-iprp.com/${v}" target="_blank"`));
const barra = assoluto(testa.match(/<div class="navbar-wrapper"[\s\S]*?<\/nav>\s*<\/div>/)[0].replace(/ style="color: var\(--text-hover\);"/, ""));
const piede = assoluto(t.match(/<footer class="site-footer">[\s\S]*?<\/footer>/)[0]);
const font = leggi("sisfor/fonts.css").replace(/url\('\.\.\/(fonts\/[^']+)'\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(sito, f)).toString("base64")})`);
const base = t.match(/<style>([\s\S]*?)<\/style>/)[1];
const astryx = fs.readFileSync(path.join(qui, "node_modules/@astryxdesign/core/dist/astryx.css"), "utf8");
const fs2 = (nome, file, altro) => `@font-face{font-family:"${nome}";${altro};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(qui, "node_modules/@fontsource-variable", file)).toString("base64")}) format("woff2")}`;
const nuovi = /^avvio-(tris|vive)$/.test(process.argv[3]) ? [...["wix-madefor-display/Wix Madefor Display", "geist/Geist", "onest/Onest"].map((x) => x.split("/")).map(([d, n]) => fs2(n, `${d}/files/${d}-latin-wght-normal.woff2`, "font-weight:100 900")), fs2("Archivo", "archivo/files/archivo-latin-wdth-normal.woff2", "font-weight:100 900;font-stretch:62% 125%"), fs2("Archivo", "archivo/files/archivo-latin-wdth-italic.woff2", "font-weight:100 900;font-stretch:62% 125%;font-style:italic"), fs2("Big Shoulders Display", "big-shoulders-display/files/big-shoulders-display-latin-wght-normal.woff2", "font-weight:100 900"), fs2("Atkinson Hyperlegible Next", "atkinson-hyperlegible-next/files/atkinson-hyperlegible-next-latin-wght-normal.woff2", "font-weight:200 800")].join("") : "";
const css = [font, nuovi, base, leggi("sisfor/nav.css"), leggi("sisfor/footer.css"), ".navbar-wrapper{opacity:1}.nav-area .icon-circle i::before{content:\"\";display:block;width:18px;height:18px;background:currentColor;mask:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Ccircle cx='12' cy='8' r='5'/%3E%3Cpath d='M2 22a10 8 0 0 1 20 0z'/%3E%3C/svg%3E\")}", astryx, fs.readFileSync(path.join(qui, "src/stile.css"), "utf8"), /^avvio-(nuove|terze)$/.test(process.argv[3]) ? fs.readFileSync(path.join(qui, "src/nuove.css"), "utf8") : "", home ? ["home", "moderna", "tris", "vive", "casa", "film"].map((f) => fs.readFileSync(path.join(qui, `src/${f}.css`), "utf8")).join("\n") : process.argv[3] === "avvio-terze" ? fs.readFileSync(path.join(qui, "src/terze.css"), "utf8") : ""].join("\n");
fs.writeFileSync(process.argv[2], `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${home ? "Home" : "Qualifiche"}, proposte</title><style>${css}</style></head><body>${barra}<div id="radice"></div>${piede}<script>${js}</script><script>${leggi("sisfor/nav.js")}</script></body></html>`);
console.log((fs.statSync(process.argv[2]).size / 1e6).toFixed(1), "MB");

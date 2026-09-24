import { markdownToHtml } from "./markdown";

// Stampa (o "Salva come PDF") di un contenuto in un iframe nascosto, con
// impaginazione chiara su fondo bianco. Niente popup: non serve il permesso.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const CSS = `
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Lexend", "Segoe UI", Arial, sans-serif; color: #111; font-size: 11pt; line-height: 1.5; }
  h1 { font-size: 18pt; margin: 0 0 4pt; }
  h2 { font-size: 13pt; margin: 18pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5pt solid #1f5f8b; break-after: avoid; }
  h2 small { display: block; font-size: 9.5pt; font-weight: 400; color: #555; }
  h3 { font-size: 11pt; margin: 12pt 0 4pt; break-after: avoid; }
  h3 span { color: #1f5f8b; margin-right: 4pt; }
  p { margin: 0 0 6pt; }
  .meta { color: #555; font-size: 9.5pt; margin-bottom: 12pt; }
  .meta span + span::before { content: " · "; }
  .box { border: 0.75pt solid #bbb; border-radius: 4pt; padding: 8pt 10pt; margin: 8pt 0; break-inside: avoid; }
  .letterhead { text-align: center; margin-bottom: 14pt; }
  .letterhead svg, .letterhead img { width: 72pt; height: auto; margin-bottom: 6pt; }
  .letterhead .min { font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; font-size: 12pt; margin: 0; }
  .letterhead .dip { font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; font-size: 10pt; margin: 0; }
  .letterhead .law { font-style: italic; font-size: 9pt; color: #555; margin: 3pt 0 0; }
  .letterhead h1 { margin-top: 12pt; padding-top: 10pt; border-top: 0.75pt solid #ccc; }
  .article { break-inside: avoid; }
  .dc-quote { border-left: 2pt solid #bbb; padding-left: 8pt; color: #444; }
  .dc-li { padding-left: 12pt; position: relative; }
  .dc-li::before { content: "•"; position: absolute; left: 2pt; }
  .dc-mention { font-weight: 600; }
  table { width: 100%; border-collapse: collapse; font-size: 10pt; }
  td, th { text-align: left; padding: 4pt 6pt; border-bottom: 0.5pt solid #ccc; vertical-align: top; }
  th { font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.06em; color: #555; }
  .foot { margin-top: 18pt; padding-top: 6pt; border-top: 0.5pt solid #ccc; font-size: 8.5pt; color: #777; }
`;

export const md = (text) => markdownToHtml(text || "");

export function printHtml(title, body) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${body}
    <p class="foot">Polizia di Stato · IPRP — documento generato dalla Dashboard Operativa il ${esc(new Date().toLocaleString("it-IT"))}</p></body></html>`);
  doc.close();
  const go = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 1000);
  };
  // immagini (emblema, foto) caricate prima di stampare
  const imgs = [...doc.images].filter((i) => !i.complete);
  if (!imgs.length) setTimeout(go, 50);
  else Promise.all(imgs.map((i) => new Promise((r) => (i.onload = i.onerror = r)))).then(go);
}

export { esc };

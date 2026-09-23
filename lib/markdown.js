// Sottoinsieme del markdown di Discord (grassetto, corsivo, sottolineato,
// barrato, titoli, citazioni, elenchi, menzioni). Il testo viene sempre
// escapato prima: gli unici tag nell'HTML finale sono quelli inseriti qui.
const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(escaped, names) {
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<u>$1</u>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/(^|[^\p{L}\p{N}_])_(.+?)_(?![\p{L}\p{N}_])/gu, "$1<em>$2</em>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>")
    .replace(/&lt;@!?(\d+)&gt;/g, (m, id) => `<span class="dc-mention">@${esc(names[id] || id)}</span>`);
}

export function markdownToHtml(text, names = {}, { headers = true } = {}) {
  return esc(text || "")
    .split("\n")
    .map((line) => {
      const h = headers && /^(#{1,3}) (.+)$/.exec(line);
      if (h) return `<div class="dc-h${h[1].length}">${inline(h[2], names)}</div>`;
      const q = /^&gt; ?(.*)$/.exec(line);
      if (q) return `<div class="dc-quote">${q[1] ? inline(q[1], names) : "&nbsp;"}</div>`;
      const li = /^[-•] (.+)$/.exec(line);
      if (li) return `<div class="dc-li">${inline(li[1], names)}</div>`;
      return `<div class="dc-line">${line ? inline(line, names) : "&nbsp;"}</div>`;
    })
    .join("");
}

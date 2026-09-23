"use client";

import { EMBED_COLOR } from "@/lib/hr";

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Sottoinsieme del markdown di Discord. Il testo viene sempre escapato
// prima: gli unici tag nell'HTML finale sono quelli inseriti qui.
function inline(escaped, names) {
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/__(.+?)__/g, "<u>$1</u>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/(^|[^\p{L}\p{N}_])_(.+?)_(?![\p{L}\p{N}_])/gu, "$1<em>$2</em>")
    .replace(/~~(.+?)~~/g, "<s>$1</s>")
    .replace(/&lt;@!?(\d+)&gt;/g, (m, id) => `<span class="dc-mention">@${esc(names[id] || id)}</span>`);
}

function markdown(text, names, { headers = true } = {}) {
  return esc(text || "")
    .split("\n")
    .map((line) => {
      const h = headers && /^(#{1,3}) (.+)$/.exec(line);
      if (h) return `<div class="dc-h${h[1].length}">${inline(h[2], names)}</div>`;
      return `<div class="dc-line">${line ? inline(line, names) : "&nbsp;"}</div>`;
    })
    .join("");
}

function Md({ text, names, headers, className }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: markdown(text, names, { headers }) }} />;
}

export default function EmbedPreview({ embed, names = {} }) {
  const color = `#${(embed.color ?? EMBED_COLOR).toString(16).padStart(6, "0")}`;

  return (
    <div className="dc-embed" style={{ "--dc-color": color }}>
      <div className="dc-embed-body">
        {embed.author ? (
          <div className="dc-author">
            {embed.author.icon_url ? <img src={embed.author.icon_url} alt="" /> : null}
            <span>{embed.author.name}</span>
          </div>
        ) : null}
        {embed.title ? <div className="dc-title">{embed.title}</div> : null}
        {embed.description ? <Md className="dc-desc" text={embed.description} names={names} headers /> : null}
        {embed.fields?.length ? (
          <div className="dc-fields">
            {embed.fields.map((f, i) => (
              <div key={i} className={`dc-field${f.inline ? " is-inline" : ""}`}>
                <Md className="dc-field-name" text={f.name} names={names} headers={false} />
                <Md className="dc-field-value" text={f.value} names={names} headers={false} />
              </div>
            ))}
          </div>
        ) : null}
        {embed.footer ? <div className="dc-footer">{embed.footer.text}</div> : null}
      </div>
      {embed.thumbnail?.url ? <img className="dc-thumb" src={embed.thumbnail.url} alt="" /> : null}
    </div>
  );
}

"use client";

import { EMBED_COLOR } from "@/lib/hr";
import { markdownToHtml } from "@/lib/markdown";

function Md({ text, names, headers, className }) {
  return <div className={className} dangerouslySetInnerHTML={{ __html: markdownToHtml(text, names, { headers }) }} />;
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
        {embed.footer || embed.timestamp ? (
          <div className="dc-footer">
            {embed.footer?.text}
            {embed.timestamp ? ` • ${new Date(embed.timestamp).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}` : ""}
          </div>
        ) : null}
      </div>
      {embed.thumbnail?.url ? <img className="dc-thumb" src={embed.thumbnail.url} alt="" /> : null}
    </div>
  );
}

"use client";

import { EMBED_FOOTER_ICON, dataServizio, deskLabel, gradoInfo, oreTotali } from "@/lib/reportEmbed";

function EmbedField({ name, value }) {
  return (
    <div className="sr-field">
      <b>{name}</b>
      <span>{value}</span>
    </div>
  );
}

// Rapporto di servizio con la grafica dell'embed che arriva su Discord.
export default function ServiceEmbed({ nome, matricola, qualifica, discordId, data, inizio, fine, desk, eventi, at, number = null, compact = false, aside = null }) {
  const g = gradoInfo(qualifica);
  const mat = matricola ? (/^pds-/i.test(matricola) ? matricola : `PDS-${matricola}`) : "";
  const when = at ? new Date(at).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : "";
  return (
    <article className={`sr-embed${compact ? " is-compact" : ""}`}>
      <div className="sr-embed-author">
        <img src={g.img} alt="" width={24} height={24} loading="lazy" />
        <span>
          [{g.tag}] {nome || "Agente Sconosciuto"}
          {mat ? <i> │ {mat.toUpperCase()}</i> : null}
        </span>
        {aside ? <div className="sr-embed-aside">{aside}</div> : null}
      </div>
      <div className="sr-embed-titlerow">
        <h4 className="sr-embed-title">RAPPORTO DI SERVIZIO</h4>
        {number ? <span className="sr-num">N° {number}</span> : null}
      </div>
      <div className="sr-embed-desc">
        <strong>📝 Elenco e Descrizione Dettagliata degli Eventi Accaduti durante il Servizio:</strong>
        <p>{String(eventi || "").trim() || "Nessun evento riportato."}</p>
      </div>
      <div className="sr-embed-fields">
        <EmbedField name="🕒 Orario Inizio Servizio" value={inizio || "///"} />
        <span aria-hidden="true" />
        <EmbedField name="🕒 Orario Fine Servizio" value={fine || "///"} />
        <EmbedField name="⏳ Orario Desk" value={deskLabel(desk)} />
        <span aria-hidden="true" />
        <EmbedField name="📌 Ore Totali" value={oreTotali(inizio, fine)} />
      </div>
      <footer className="sr-embed-footer">
        <img src={EMBED_FOOTER_ICON} alt="" width={20} height={20} loading="lazy" />
        <span>
          {discordId ? `Compilato da: ${discordId} │ ` : ""}Rapporto del: {dataServizio(data)}
          {when ? ` • ${when}` : ""}
        </span>
      </footer>
    </article>
  );
}

// Risorse Umane: chi gestisce gli accessi e com'è fatto l'embed del
// rilascio equipaggiamento (ricalcato sul messaggio "Nuova Consegna").

// L'unico che decide chi entra in Risorse Umane. Tenere allineato con
// isHrOwner() in firestore.rules.
export const HR_OWNER_ID = "1387684968536477756";

export const EMBED_AUTHOR = "Consegna Equipaggiamento - IPRP X";
export const EMBED_COLOR = 0x9ed7ff;
const BLANK = "⠀";

// Suggerimenti per il campo categoria; si può scrivere qualsiasi valore.
export const CATEGORIE_CONSEGNA = ["🔫 Equipaggiamento Supplementare"];

export function euro(n) {
  const v = Math.round(Number(n) || 0);
  return `€${v.toLocaleString("it-IT")}`;
}

export function titleCase(s) {
  return (s || "").toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, sep, c) => sep + c.toUpperCase());
}

export function itemsTotal(items) {
  return items.reduce((sum, it) => sum + (Number(it.prezzo) || 0), 0);
}

export function buildEquipmentEmbed(form, author, number, iconUrl) {
  const items = form.items.filter((it) => it.oggetto.trim() || Number(it.quantita) || Number(it.prezzo));
  const col = (fn) => (items.length ? items.map(fn).join("\n") : BLANK);

  const description = [
    `**🪪 NOME E COGNOME:** ${form.nome || ""}`,
    `**🆔 ID DISCORD:** ${form.discordId ? `<@${form.discordId}>` : ""}`,
    `**🎖️ MATRICOLA:** ${form.matricola || ""}`,
    `**🔫 N. SERIALE:** ${form.seriale || ""}`,
    `**🖋️ MOTIVO RIC.:** ${form.motivo || ""}`,
    "",
    "",
    `**🧾 CAT. CONSEGNA:** ${form.categoria || ""}`,
    "",
    "# 📦 DETTAGLI CONSEGNA",
  ].join("\n");

  return {
    author: { name: EMBED_AUTHOR, icon_url: iconUrl },
    title: `Nuova Consegna - #${number}`,
    description,
    color: EMBED_COLOR,
    thumbnail: { url: iconUrl },
    fields: [
      { name: BLANK, value: BLANK, inline: false },
      { name: "🔢 QUANTITA'", value: col((it) => `**x${Number(it.quantita) || 0}**`), inline: true },
      { name: "🔫 OGGETTO", value: col((it) => `**${it.oggetto.trim() || "-"}**`), inline: true },
      { name: "💰 PREZZO", value: col((it) => `**${euro(it.prezzo)}**`), inline: true },
      { name: BLANK, value: BLANK, inline: false },
      { name: "💵 PREZZO TOTALE", value: `€ ${Math.round(itemsTotal(items)).toLocaleString("it-IT")}`, inline: false },
    ],
    footer: { text: `Consegnato da: ${titleCase(author.nome)} - ${author.discordId}` },
  };
}

// Limiti di Discord per un embed: meglio fermarsi prima che farsi
// rifiutare l'invio.
export function embedProblems(embed) {
  const out = [];
  if (embed.description.length > 4096) out.push("La descrizione supera i 4096 caratteri.");
  for (const f of embed.fields) {
    if (f.value.length > 1024) out.push(`Il campo ${f.name} supera i 1024 caratteri.`);
  }
  return out;
}

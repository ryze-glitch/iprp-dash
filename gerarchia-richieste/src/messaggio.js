// Messaggio Discord in "Components V2": riquadro con testata, dati, azioni e banner.
// Funzione pura: riceve la richiesta e gli indirizzi, restituisce il corpo da inviare.
export const FLAG_V2 = 1 << 15;

const TIPI = {
  inserimento: { emoji: "📝", titolo: "Richiesta Inserimento in Gerarchia", frase: "chiede di essere inserito in gerarchia." },
  qualifica: { emoji: "⏫", titolo: "Richiesta Aggiornamento Qualifica", frase: "chiede l'aggiornamento della qualifica." },
  giorno: { emoji: "📅", titolo: "Richiesta Modifica Giorno Libero", frase: "chiede di cambiare il giorno libero." }
};
const STATI = {
  attesa: { emoji: "🟡", testo: "In attesa di revisione", colore: 0xc99700 },
  approvata: { emoji: "🟢", testo: "Approvata", colore: 0x23a55a },
  respinta: { emoji: "🔴", testo: "Respinta", colore: 0xda373c }
};

const testo = (content) => ({ type: 10, content });
const riga = { type: 14, divider: true, spacing: 2 };
const bottone = (label, emoji, url, disabled = false) => ({ type: 2, style: 5, label, emoji: { name: emoji }, url, disabled });
const sezione = (content, accessory) => ({ type: 9, components: [testo(content)], accessory });
// I testi arrivano dal modulo: niente grassetti rotti o titoli finti.
const pulito = (s) => String(s).replace(/([\\*_~`|>#[\]])/g, "\\$1").replace(/\s+/g, " ").trim();

export function creaMessaggioV2(rec, { origin, stemma, banner, versione, ruolo, dataItaliana, linkValuta }) {
  const t = TIPI[rec.tipo];
  const s = STATI[rec.stato];
  const link = linkValuta || ((e) => `${origin}/valuta?r=${rec.id}&e=${e}`);
  const chi = `**${pulito(rec.nome || "—")}**${rec.did ? ` <@${rec.did}>` : ""}`;

  const dati = [
    ...rec.righe.map(([k, v]) => `${k.replace(/\s*│\s*/, " ").replace(/:?\s*$/, ":")} **${pulito(v)}**`),
    `🕓 Data Richiesta: **${dataItaliana(rec.ts)}**`,
    `${s.emoji} Stato: **${s.testo}**`
  ].join("\n");

  const registro = sezione("📖 Consulta tutte le richieste nel **registro**.", bottone("Registro", "📖", `${origin}/log`));
  const azioni = rec.stato === "attesa"
    ? [
        sezione("✅ I dati sono corretti? **Approva** la richiesta.", bottone("Approva", "✅", link("approvata"))),
        sezione("❌ Qualcosa non va? **Respingi** la richiesta.", bottone("Respingi", "❌", link("respinta"))),
        registro
      ]
    : [
        sezione(
          `${rec.stato === "approvata" ? "✅ Approvata" : "❌ Respinta"} da **${pulito(rec.val || "—")}** il ${dataItaliana(rec.vts)}.`,
          bottone(s.testo, rec.stato === "approvata" ? "✅" : "❌", link(rec.stato), true)
        ),
        registro
      ];

  const riquadro = {
    type: 17,
    accent_color: s.colore,
    components: [
      {
        type: 9,
        components: [testo(`## ${t.emoji} ${t.titolo}\n> ${chi} ${t.frase}`)],
        accessory: { type: 11, media: { url: stemma }, description: "Stemma della Polizia di Stato" }
      },
      riga,
      testo(dati),
      riga,
      ...azioni,
      riga,
      { type: 12, items: [{ media: { url: banner }, description: `${t.titolo}: ${s.testo}` }] },
      testo(`-# ${["by Ryze", rec.did && `ID Discord: ${rec.did}`, versione].filter(Boolean).join(" │ ")}`)
    ]
  };
  // Con i Components V2 "content" non esiste: il tag al ruolo sta sopra il riquadro.
  return { flags: FLAG_V2, components: [...(ruolo ? [testo(`<@&${ruolo}>`)] : []), riquadro] };
}

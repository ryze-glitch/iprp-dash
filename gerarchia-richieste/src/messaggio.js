// Messaggio Discord in Components V2. Le immagini stanno nel KV e si servono da /img/<nome>.png.
const IMMAGINI = "3"; // da aumentare quando cambiano le immagini: Discord le tiene in memoria

const TITOLI = {
  inserimento: "Inserimento in Gerarchia",
  qualifica: "Aggiornamento Qualifica",
  giorno: "Modifica Giorno Libero"
};
const STATI = { attesa: "In Attesa", approvata: "Approvata", respinta: "Respinta" };

export const GRADI = [
  "agente", "agente-scelto", "assistente", "assistente-capo", "assistente-capo-coordinatore",
  "vice-sovrintendente", "sovrintendente", "sovrintendente-capo", "sovrintendente-capo-coordinatore",
  "vice-ispettore", "ispettore", "ispettore-capo", "ispettore-superiore", "sostituto-commissario",
  "sostituto-commissario-coordinatore", "vice-commissario", "commissario", "commissario-capo",
  "vice-questore-aggiunto", "vice-questore", "primo-dirigente", "dirigente-superiore", "dirigente-generale-di-p-s"
];
const GIORNI = ["lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato", "domenica"];

const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
// GABRIEL MARTINELLI -> Gabriel Martinelli, D'ANGELO -> D'Angelo
const nomeProprio = (s) => String(s).toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
// I testi arrivano dal modulo: niente grassetti rotti, citazioni o titoli finti.
const pulito = (s) => String(s).replace(/([\\*_~`|>#[\]])/g, "\\$1").replace(/\s+/g, " ").trim();

const testo = (content) => ({ type: 10, content });
const bottone = (label, url, disabled = false) => ({ type: 2, style: 5, label: label.slice(0, 80), url, disabled });

function quadratino(rec, val) {
  if (rec.tipo === "giorno") {
    const g = slug(val(/nuovo/i));
    return GIORNI.includes(g) ? `giorno-${g}` : "giorno-nessuno";
  }
  const g = slug(val(rec.tipo === "qualifica" ? /nuova/i : /qualifica/i));
  return GRADI.includes(g) ? `grado-${g}` : "stemma";
}

function campi(rec, val) {
  const cambio = (da, a) => [da && pulito(da), a && `**${pulito(a)}**`].filter(Boolean).join("  →  ") || "—";
  if (rec.tipo === "qualifica") return [["Qualifica", cambio(val(/attuale/i), val(/nuova/i))]];
  if (rec.tipo === "giorno") return [["Giorno Libero", cambio(val(/attuale/i), val(/nuovo/i))]];
  return [["Qualifica", cambio("", val(/qualifica/i))], ["Giorno Libero", cambio("", val(/giorno/i))]];
}

export function creaMessaggio(rec, { origin, ruolo, data }) {
  const val = (re) => (rec.righe.find(([k]) => re.test(k)) || [])[1] || "";
  const link = (e) => `${origin}/valuta?r=${rec.id}&e=${e}`;
  const img = (nome) => ({ url: `${origin}/img/${nome}.png?v=${IMMAGINI}` });
  const titolo = TITOLI[rec.tipo];
  const nome = rec.nome ? pulito(nomeProprio(rec.nome)) : "—";
  const mini = quadratino(rec, val);

  const righe = [
    `-# Richiedente\n**${nome}**${rec.did ? `  <@${rec.did}>` : ""}`,
    ...campi(rec, val).map(([k, v]) => `-# ${k}\n${v}`)
  ].join("\n");

  const tasti = rec.stato === "attesa"
    ? [bottone("Approva", link("approvata")), bottone("Respingi", link("respinta"))]
    : [bottone(`${STATI[rec.stato]} da ${nomeProprio(rec.val || "—")}`, link(rec.stato), true)];

  const riquadro = {
    type: 17,
    components: [
      { type: 12, items: [{ media: img(`fascia-${rec.tipo}-${rec.stato}`), description: `${titolo}: ${STATI[rec.stato]}` }] },
      { type: 9, components: [testo(righe)], accessory: { type: 11, media: img(mini), description: mini.replace(/^(grado|giorno)-/, "").replace(/-/g, " ") } },
      { type: 14, divider: true, spacing: 1 },
      { type: 1, components: tasti },
      testo(`-# ${[data, rec.did && `ID ${rec.did}`, "by Ryze"].filter(Boolean).join("  │  ")}`)
    ]
  };
  // Nei Components V2 "content" non esiste: il tag al ruolo è un testo sopra il riquadro.
  return { flags: 1 << 15, components: [...(ruolo ? [testo(`<@&${ruolo}>`)] : []), riquadro] };
}

// In modifica vanno svuotati i campi del vecchio formato, così anche i messaggi già inviati si convertono.
export const inModifica = (m) => ({ ...m, content: null, embeds: [], attachments: [], allowed_mentions: { parse: [] } });

// Messaggio Discord in Components V2. `immagini`: i nomi dei file da allegare (nel KV, img:<nome>).

export const TITOLI = {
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
// Gradi senza segni: le sigle della spallina, sopra l'aquila.
export const SIGLE = {
  "allievo-agente": "AA", "agente-in-prova": "AP", "allievo-sovrintendente": "AS",
  "allievo-ispettore": "AI", "allievo-commissario": "AC"
};
const GIORNI = ["lunedi", "martedi", "mercoledi", "giovedi", "venerdi", "sabato", "domenica"];

const slug = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]+/g, "-").replace(/^-|-$/g, "");
// GABRIEL MARTINELLI -> Gabriel Martinelli, D'ANGELO -> D'Angelo
export const nomeProprio = (s) => String(s).toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
// I testi arrivano dal modulo: niente grassetti rotti, citazioni o titoli finti.
const pulito = (s) => String(s).replace(/([\\*_~`|>#[\]])/g, "\\$1").replace(/\s+/g, " ").trim();

const testo = (content) => ({ type: 10, content });
const bottone = (label, url, disabled = false) => ({ type: 2, style: 5, label: label.slice(0, 80), url, disabled });

// Nome dell'insegna o del calendario da mostrare per un valore del modulo.
function figura(tipo, valore) {
  if (tipo === "giorno") {
    const g = slug(valore);
    return GIORNI.includes(g) ? `giorno-${g}` : "giorno-nessuno";
  }
  // Il modulo scrive "Allievo Vice Ispettore", la dash "Allievo Ispettore".
  const g = slug(valore).replace(/^allievo-vice-/, "allievo-");
  return GRADI.includes(g) || Object.hasOwn(SIGLE, g) ? `grado-${g}` : "stemma";
}

// [voce, valore, nuovo?]: i valori nuovi vanno in grassetto.
function campi(rec, val) {
  if (rec.tipo === "qualifica") return [["Qualifica Attuale", val(/attuale/i)], ["Nuova Qualifica", val(/nuova/i), true]];
  if (rec.tipo === "giorno") return [["Giorno Libero Attuale", val(/attuale/i)], ["Nuovo Giorno Libero", val(/nuovo/i), true]];
  return [["Qualifica Ricoperta", val(/qualifica/i), true], ["Giorno Libero", val(/giorno/i), true]];
}

// L'opzione del modulo è scritta "Nessuno Giorno Libero": si corregge solo dove si legge.
export const corretto = (v) => String(v).replace(/nessuno giorno/i, "Nessun Giorno");

// Le stesse voci e figure servono anche alla dashboard.
export function dettagli(rec) {
  const val = (re) => corretto((rec.righe.find(([k]) => re.test(k)) || [])[1] || "");
  const voci = campi(rec, val);
  const figure = voci.map(([, v]) => figura(rec.tipo, v));
  return { voci, figure: rec.tipo === "inserimento" ? figure.slice(0, 1) : figure };
}

export function creaMessaggio(rec, { origin, ruolo, data, versione, tasti = true }) {
  const link = (e) => `${origin}/valuta?r=${rec.id}&e=${e}`;
  const img = (nome) => ({ url: `attachment://${nome}.png` });
  const titolo = TITOLI[rec.tipo];
  const nome = rec.nome ? pulito(nomeProprio(rec.nome)) : "—";
  const fascia = `fascia-${rec.tipo}-${rec.stato}`;

  // Nei cambi: fascetta Prima e Dopo sotto i dati. Nell'inserimento: insegna a destra.
  const { voci, figure: [prima, dopo] } = dettagli(rec);
  const figure = rec.tipo === "inserimento" ? prima : `cambio_${prima}_${dopo}`;

  const righe = [
    `-# Operatore Richiedente\n**${nome}**${rec.did ? `  –  <@${rec.did}>` : ""}`,
    ...voci.map(([k, v, nuovo]) => `-# ${k}\n${!v ? "—" : nuovo ? `**${pulito(v)}**` : pulito(v)}`)
  ].join("\n");

  const bottoni = rec.stato === "attesa"
    ? [bottone("Approva", link("approvata")), bottone("Respingi", link("respinta"))]
    : [bottone(`${STATI[rec.stato]} da ${nomeProprio(rec.val || "—")}`, link(rec.stato), true)];

  const riquadro = {
    type: 17,
    components: [
      { type: 12, items: [{ media: img(fascia), description: `${titolo}: ${STATI[rec.stato]}` }] },
      ...(rec.tipo === "inserimento"
        ? [{ type: 9, components: [testo(righe)], accessory: { type: 11, media: img(figure), description: voci[0][1].slice(0, 200) || "Stemma" } }]
        : [testo(righe), { type: 12, items: [{ media: img(figure), description: `Prima: ${voci[0][1]}. Dopo: ${voci[1][1]}`.slice(0, 200) }] }]),
      { type: 14, divider: true, spacing: 1 },
      ...(tasti ? [{ type: 1, components: bottoni }] : []),
      testo(`-# ${[!tasti && rec.stato !== "attesa" && `${STATI[rec.stato]} da ${pulito(nomeProprio(rec.val || "—"))}`, data, versione].filter(Boolean).join("  │  ")}`)
    ]
  };
  // Nei Components V2 "content" non esiste: il tag al ruolo è un testo sopra il riquadro.
  return { immagini: [fascia, figure], flags: 1 << 15, components: [...(ruolo ? [testo(`<@&${ruolo}>`)] : []), riquadro] };
}

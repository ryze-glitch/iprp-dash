// Sezioni e frasi rapide dell'Assistente Rapporti.
export const ALTRO = "Altro da aggiungere";
const t = (s) => (s ?? "").trim();

// Allineato alla versione aggiornata del sito Rapporto-Servizio (3 dic 2026).
const FORMO = {
  label: "Formo pattuglia",
  base: "Formo pattuglia",
  campi: ["Grado", "Nome e Cognome"],
  fmt: (v) => {
    const chi = [t(v.Grado), t(v["Nome e Cognome"])].filter(Boolean).join(" ");
    return chi ? `Formo pattuglia con [${chi}]` : "Formo pattuglia";
  },
};
const INIZIO_ADD = { label: "Inizio Addestramento", base: "Inizio Addestramento" };
const FINE_ADD = { label: "Fine Addestramento", base: "Fine Addestramento" };
const INTERVENTO = { label: "Intervento", base: "Interveniamo", campi: ["Civico", "Motivo"] };
const RIENTRO = { label: "Rientro in questura", base: "Rientro in questura" };
const SCIOGLIE = {
  label: "Si scioglie",
  base: "La pattuglia si scioglie",
  campi: ["Pattuglia"],
  fmt: (v) => `La ${t(v.Pattuglia) || "pattuglia"} si scioglie`,
};
const NULLA = { label: "Nulla da segnalare", base: "Nulla da segnalare" };
const COMUNI = [FORMO, INIZIO_ADD, FINE_ADD, INTERVENTO, RIENTRO, NULLA];
const reparto = (label, emoji, titolo) => ({ label, emoji, titolo, rapidi: COMUNI });

export const SEZIONI = {
  entrata: { label: "Entrata", emoji: "🟢", titolo: null, rapidi: [{ label: "Entro in servizio", base: "Entro in servizio.", noAltro: true }] },
  attesa: { label: "Attesa Collega", emoji: "⏳", titolo: null, rapidi: [{ label: "Attesa Collega", base: "Attendo un Collega per Effettuare Pattugliamento.", noAltro: true }] },
  volante: {
    label: "Squadra Volante",
    emoji: "🚓",
    titolo: "SQUADRA VOLANTE",
    rapidi: [
      FORMO,
      INIZIO_ADD,
      FINE_ADD,
      { label: "Fermo stradale", base: "Effettuiamo il fermo stradale", campi: ["Veicolo", "Targa", "Colore", "Civico"] },
      { label: "Sequestro veicolo", base: "Effettuiamo il sequestro di un veicolo", campi: ["Veicolo", "Targa", "Colore", "Civico", "Motivo"] },
      { label: "Intervento", base: "Convergiamo sul posto", campi: ["Civico", "Motivo"] },
      { label: "Torniamo al normale", base: "Torniamo al normale" },
      RIENTRO,
      SCIOGLIE,
      NULLA,
    ],
  },
  uopi: reparto("U.O.P.I.", "🚨", "U.O.P.I."),
  desk: {
    label: "Desk",
    emoji: "🗂️",
    titolo: "DESK",
    rapidi: [{ label: "Inizio servizio", base: "Inizio servizio Desk" }, { label: "Fine servizio", base: "Fine servizio Desk" }, INIZIO_ADD, FINE_ADD, INTERVENTO, RIENTRO, NULLA],
  },
  nocs: reparto("NOCS", "🎯", "NOCS"),
  mobile: reparto("Reparto Mobile", "🛡️", "REPARTO MOBILE"),
  artificeri: reparto("Artificeri - Scientifica", "🧪", "ARTIFICERI - SCIENTIFICA"),
  penitenziaria: reparto("Polizia Penitenziaria", "🔒", "POLIZIA PENITENZIARIA"),
  co21: reparto("CO21", "📡", "CO21"),
  aereo: reparto("Servizio Aereo", "🚁", "SERVIZIO AEREO"),
  digos: reparto("DIGOS", "🕵️", "DIGOS"),
  squadramobile: reparto("Squadra Mobile", "🔎", "SQUADRA MOBILE"),
  nos: reparto("NOS", "👮🏻‍♀️", "NOS"),
  uscita: { label: "Uscita", emoji: "🔴", titolo: null, rapidi: [{ label: "Esco di servizio", base: "Esco di servizio.", noAltro: true }] },
};

export const GRUPPI = [
  { titolo: "Servizio", sezioni: ["entrata", "attesa", "uscita"] },
  { titolo: "Reparti", sezioni: ["volante", "desk", "uopi", "nocs", "mobile", "artificeri", "penitenziaria", "co21", "aereo", "digos", "squadramobile", "nos"] },
];

export const campiDi = (r) => (r.noAltro ? r.campi ?? [] : [...(r.campi ?? []), ALTRO]);

export function testoRapido(r, v) {
  const parti = (r.campi ?? []).filter((c) => t(v[c])).map((c) => `${c}: ${t(v[c])}`);
  const base = r.fmt ? r.fmt(v) : parti.length ? `${r.base} (${parti.join(", ")})` : r.base;
  const altro = t(v[ALTRO]);
  return altro && !r.noAltro ? `${base} – ${altro}` : base;
}

// Testo finale: righe "[HH:MM] evento", con l'intestazione del reparto quando cambia.
export function costruisciRapporto(eventi) {
  const out = [];
  let ultima = null;
  for (const e of eventi) {
    if (e.sezione !== ultima) {
      const s = SEZIONI[e.sezione];
      if (s.titolo) out.push(`――――――― ${s.emoji} ${s.titolo} ―――――――`);
      else if (ultima && SEZIONI[ultima].titolo) out.push("");
      ultima = e.sezione;
    }
    out.push(`[${e.ora}] ${e.testo}`);
  }
  return out.join("\n");
}

// Dati per il modulo: orari di inizio/fine servizio e fascia Desk, ricavati dagli eventi.
export function ricavaOrari(eventi) {
  const entrata = eventi.find((e) => e.sezione === "entrata");
  const uscita = [...eventi].reverse().find((e) => e.sezione === "uscita");
  const dI = eventi.find((e) => e.sezione === "desk" && /^Inizio servizio Desk/.test(e.testo));
  const dF = [...eventi].reverse().find((e) => e.sezione === "desk" && /^Fine servizio Desk/.test(e.testo));
  return { start: entrata?.ora || "", end: uscita?.ora || "", desk: dI && dF ? `${dI.ora} - ${dF.ora}` : "" };
}

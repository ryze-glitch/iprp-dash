// Valutazioni della revisione dei rapporti: stesso testo della risposta
// che il bot pubblica su Discord (DR_VALUTAZIONI in ModuloRapporti.gs).
// "status" è l'esito che vede la dashboard.
export const RATINGS = [
  { key: "eccellente", emoji: "😍", label: "Rapporto Eccellente", status: "approved", tone: "ok" },
  { key: "corretto", emoji: "✅", label: "Rapporto Corretto", status: "approved", tone: "ok" },
  { key: "parziale", emoji: "🔨", label: "Rapporto Parzialmente Corretto", status: "revise", tone: "warn" },
  { key: "errato", emoji: "❌", label: "Rapporto Completamente Errato", status: "rejected", tone: "danger" },
];

export const ratingOf = (key) => RATINGS.find((r) => r.key === key) || null;

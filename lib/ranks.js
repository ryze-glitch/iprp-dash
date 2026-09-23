// Gradi da Vice Questore Aggiunto in su. Tenere allineato con la funzione
// isHighRank() in firestore.rules.
const HIGH_RANK = /questore|dirigente|prefetto|capo della polizia/i;

export function canManagePhotos(qualifica) {
  return HIGH_RANK.test(qualifica || "");
}

// Gerarchia dall'alto, con i nomi esatti del menu "Qualifica" del foglio,
// divisa per fascia. La fascia decide il metallo del
// distintivo, la posizione dentro la fascia il livello (I = il più basso).
const TIERS = [
  { key: "dir", name: "Dirigenti", ranks: ["Dirigente Generale di P.S", "Dirigente Superiore", "Primo Dirigente"] },
  {
    key: "fun",
    name: "Funzionari",
    ranks: ["Vice Questore", "Vice Questore Aggiunto", "Commissario Capo", "Commissario", "Vice Commissario", "Allievo Vice Commissario"],
  },
  {
    key: "isp",
    name: "Ispettori",
    ranks: [
      "Sostituto Commissario Coordinatore",
      "Sostituto Commissario",
      "Ispettore Superiore",
      "Ispettore Capo",
      "Ispettore",
      "Vice Ispettore",
      "Allievo Vice Ispettore",
    ],
  },
  {
    key: "sov",
    name: "Sovrintendenti",
    ranks: ["Sovrintendente Capo Coordinatore", "Sovrintendente Capo", "Sovrintendente", "Vice Sovrintendente", "Allievo Vice Sovrintendente"],
  },
  {
    key: "age",
    name: "Agenti e Assistenti",
    ranks: ["Assistente Capo Coordinatore", "Assistente Capo", "Assistente", "Agente Scelto", "Agente", "Agente in Prova", "Allievo Agente"],
  },
];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const TOTAL = TIERS.reduce((n, t) => n + t.ranks.length, 0);

const norm = (s) =>
  (s || "")
    .toLowerCase()
    .replace(/\s+di\s+p\.?\s*s\.?$/, "")
    .replace(/[^a-z]+/g, " ")
    .trim();

const BY_NAME = new Map();
let pos = 0;
for (const tier of TIERS) {
  tier.ranks.forEach((rank, i) => {
    pos += 1;
    const level = tier.ranks.length - i;
    BY_NAME.set(norm(rank), {
      rank,
      tier: tier.key,
      tierName: tier.name,
      level,
      roman: ROMAN[level - 1],
      pos,
      total: TOTAL,
    });
  });
}

// Stesso grado scritto senza "Vice" (così si chiamano i ruoli Discord).
const ALIASES = {
  "Allievo Commissario": "Allievo Vice Commissario",
  "Allievo Ispettore": "Allievo Vice Ispettore",
  "Allievo Sovrintendente": "Allievo Vice Sovrintendente",
};
for (const [alias, rank] of Object.entries(ALIASES)) {
  BY_NAME.set(norm(alias), BY_NAME.get(norm(rank)));
}

// null quando la qualifica del roster non è un grado della gerarchia.
export function rankInfo(qualifica) {
  return BY_NAME.get(norm(qualifica)) || null;
}

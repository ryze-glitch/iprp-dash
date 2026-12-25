import { BASE } from "@/lib/base";
// Gradi da Vice Questore Aggiunto in su. Tenere allineato con la funzione
// isHighRank() in firestore.rules.
const HIGH_RANK = /questore|dirigente|prefetto|capo della polizia/i;

export function canManagePhotos(qualifica) {
  return HIGH_RANK.test(qualifica || "");
}

// Gerarchia dall'alto con i nomi da mostrare, divisa per fascia. La fascia decide il metallo del
// distintivo, la posizione dentro la fascia il livello (I = il più basso).
export const TIERS = [
  { key: "dir", name: "Dirigenti", ranks: ["Dirigente Generale di P.S.", "Dirigente Superiore", "Primo Dirigente"] },
  {
    key: "fun",
    name: "Funzionari",
    ranks: ["Vice Questore", "Vice Questore Aggiunto", "Commissario Capo", "Commissario", "Vice Commissario", "Allievo Commissario"],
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
      "Allievo Ispettore",
    ],
  },
  {
    key: "sov",
    name: "Sovrintendenti",
    ranks: ["Sovrintendente Capo Coordinatore", "Sovrintendente Capo", "Sovrintendente", "Vice Sovrintendente", "Allievo Sovrintendente"],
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

// Come sono scritti nel menu "Qualifica" del foglio. "Dirigente Generale
// di P.S" senza punto è già coperto da norm().
const ALIASES = {
  "Allievo Vice Commissario": "Allievo Commissario",
  "Allievo Vice Ispettore": "Allievo Ispettore",
  "Allievo Vice Sovrintendente": "Allievo Sovrintendente",
};
for (const [alias, rank] of Object.entries(ALIASES)) {
  BY_NAME.set(norm(alias), BY_NAME.get(norm(rank)));
}

// null quando la qualifica del roster non è un grado della gerarchia.
export function rankInfo(qualifica) {
  return BY_NAME.get(norm(qualifica)) || null;
}

// Nome del grado da mostrare: quello ufficiale se riconosciuto, altrimenti
// la qualifica così com'è nel roster.
export function rankLabel(qualifica) {
  return rankInfo(qualifica)?.rank || qualifica;
}

// Insegne dei gradi (Wikipedia, "Qualifiche della Polizia di Stato"): gallone ("soggolo") e spallina.
// Gli allievi e l'agente in prova non hanno insegne: restano con il distintivo normale.
const INSEGNE = {
  "Dirigente Generale di P.S.": "dirigente-generale-di-p-s",
  "Dirigente Superiore": "dirigente-superiore",
  "Primo Dirigente": "primo-dirigente",
  "Vice Questore": "vice-questore",
  "Commissario Capo": "commissario-capo",
  "Commissario": "commissario",
  "Vice Commissario": "vice-commissario",
  "Sostituto Commissario Coordinatore": "sostituto-commissario-coordinatore",
  "Sostituto Commissario": "sostituto-commissario",
  "Ispettore Superiore": "ispettore-superiore",
  "Ispettore Capo": "ispettore-capo",
  "Ispettore": "ispettore",
  "Vice Ispettore": "vice-ispettore",
  "Sovrintendente Capo Coordinatore": "sovrintendente-capo-coordinatore",
  "Sovrintendente Capo": "sovrintendente-capo",
  "Sovrintendente": "sovrintendente",
  "Vice Sovrintendente": "vice-sovrintendente",
  "Assistente Capo Coordinatore": "assistente-capo-coordinatore",
  "Assistente Capo": "assistente-capo",
  "Assistente": "assistente",
  "Agente Scelto": "agente-scelto",
  "Agente": "agente",
  "Vice Questore Aggiunto": "vice-questore-aggiunto"
};
// Interruttore: false = distintivi di prima (rombo e numero romano). Le immagini restano pronte.
export const INSEGNE_ATTIVE = true;
export const galloneOf = (rank) => (INSEGNE_ATTIVE && INSEGNE[rank] ? `${BASE}/assets/gradi/${INSEGNE[rank]}.png` : null);
export const spallinaOf = (rank) => (INSEGNE_ATTIVE && INSEGNE[rank] ? `${BASE}/assets/gradi/${INSEGNE[rank]}-spallina.png` : null);

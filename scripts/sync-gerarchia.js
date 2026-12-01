// Legge la scheda "GERARCHIA GENERALE" e copia ogni persona nella collezione
// Firestore "gerarchiaFoglio" (nome, giorno libero, incarico, grado e blocco
// secondo il riquadro in cui sta nel foglio). Ogni giro rimette in pari la
// collezione: chi non c'è più nel foglio viene tolto.
//
// Uso:
//   GOOGLE_APPLICATION_CREDENTIALS=/percorso/service-account.json \
//   SHEETS_API_KEY=xxxx \
//   node scripts/sync-gerarchia.js

const SHEET_ID = "12VhLXV-f8J7BfaGREjSn9DiH91hafzGqcpo_K9D6Ej8";
const SHEET_RANGE = "GERARCHIA GENERALE!A1:L260";

// Riquadri del foglio (righe, estremi compresi). Tenere allineato con SEGMENTI
// dello script Apps Script che aggiorna il foglio dopo le approvazioni.
const SEGMENTI = [
  [11, 13, "Dirigente Generale", "Dirigenti"],
  [15, 17, "Dirigente Superiore", "Dirigenti"],
  [19, 21, "Primo Dirigente", "Dirigenti"],
  [23, 25, "Vice Questore", "Vice Questori"],
  [27, 29, "Vice Questore Aggiunto", "Vice Questori"],
  [31, 33, "Commissario Capo", "Commissari"],
  [35, 38, "Commissario", "Commissari"],
  [40, 42, "Vice Commissario", "Commissari"],
  [44, 46, "Allievo Commissario", "Commissari"],
  [48, 50, "Sostituto Commissario Coordinatore", "Ispettori"],
  [52, 54, "Sostituto Commissario", "Ispettori"],
  [56, 59, "Ispettore Superiore", "Ispettori"],
  [61, 63, "Ispettore Capo", "Ispettori"],
  [65, 67, "Ispettore", "Ispettori"],
  [69, 71, "Vice Ispettore", "Ispettori"],
  [73, 76, "Allievo Ispettore", "Ispettori"],
  [78, 80, "Sovrintendente Capo Coordinatore", "Sovrintendenti"],
  [82, 84, "Sovrintendente Capo", "Sovrintendenti"],
  [86, 90, "Sovrintendente", "Sovrintendenti"],
  [92, 94, "Vice Sovrintendente", "Sovrintendenti"],
  [96, 104, "Allievo Sovrintendente", "Sovrintendenti"],
  [106, 119, "Assistente Capo Coordinatore", "Assistenti"],
  [121, 127, "Assistente Capo", "Assistenti"],
  [129, 140, "Assistente", "Assistenti"],
  [142, 152, "Agente Scelto", "Agenti"],
  [154, 168, "Agente", "Agenti"],
  [170, 174, "Agente in Prova", "Agenti"],
  [179, 200, "Allievo Agente", "Allievi Agenti"],
];

const col = { nome: 5, giorno: 7, id: 9, incarico: 11 }; // F, H, J, L (da 0)

// righe: matrice di valori come la restituisce l'API (riga 1 = indice 0)
function parseGerarchia(righe) {
  const out = [];
  for (const [da, a, grado, blocco] of SEGMENTI) {
    for (let r = da; r <= a; r++) {
      const row = righe[r - 1] || [];
      const nome = String(row[col.nome] || "").replace(/\s+/g, " ").trim();
      if (!nome) continue;
      const id = String(row[col.id] || "").replace(/\D/g, "");
      out.push({
        riga: r,
        nome,
        giorno: String(row[col.giorno] || "").trim() || "//",
        incarico: String(row[col.incarico] || "").trim(),
        discordId: id.length >= 17 ? id : "",
        grado,
        blocco,
      });
    }
  }
  return out;
}

async function fetchRighe(apiKey) {
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(SHEET_RANGE)}` +
    `?valueRenderOption=FORMATTED_VALUE&key=${apiKey}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Sheets API error ${res.status}: ${await res.text()}`);
  return (await res.json()).values || [];
}

async function main() {
  const { initializeApp, applicationDefault } = require("firebase-admin/app");
  const { getFirestore, FieldValue } = require("firebase-admin/firestore");
  const apiKey = process.env.SHEETS_API_KEY;
  if (!apiKey) throw new Error("Manca la variabile SHEETS_API_KEY");

  initializeApp({ credential: applicationDefault() });
  const db = getFirestore();

  const persone = parseGerarchia(await fetchRighe(apiKey));
  if (persone.length < 20) throw new Error(`Solo ${persone.length} persone lette: foglio vuoto o cambiato, non aggiorno.`);
  console.log(`Lette ${persone.length} persone dal foglio.`);

  const col_ = db.collection("gerarchiaFoglio");
  const want = new Map(persone.map((p) => [p.discordId || `riga-${p.riga}`, p]));
  const existing = await col_.get();

  const ops = [];
  for (const [id, p] of want) ops.push({ ref: col_.doc(id), set: { ...p, syncedAt: FieldValue.serverTimestamp() } });
  existing.forEach((d) => {
    if (!want.has(d.id)) ops.push({ ref: d.ref, del: true });
  });
  ops.push({ ref: db.collection("meta").doc("gerarchiaFoglio"), set: { count: persone.length, syncedAt: FieldValue.serverTimestamp() } });

  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    for (const op of ops.slice(i, i + 400)) (op.del ? batch.delete(op.ref) : batch.set(op.ref, op.set));
    await batch.commit();
  }
  console.log(`Sincronizzati ${want.size} documenti, tolti ${existing.size - [...want.keys()].filter((k) => existing.docs.some((d) => d.id === k)).length}.`);
}

module.exports = { parseGerarchia, SEGMENTI };
if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

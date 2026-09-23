// Legge il foglio "MATRICOLE OPERATORI" e sincronizza ogni riga come documento
// nella collezione Firestore "roster" (chiave = ID Discord).
//
// Uso:
//   GOOGLE_APPLICATION_CREDENTIALS=/percorso/service-account.json \
//   SHEETS_API_KEY=xxxx \
//   node scripts/sync-roster.js

const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

const SHEET_ID = "12VhLXV-f8J7BfaGREjSn9DiH91hafzGqcpo_K9D6Ej8";
const SHEET_RANGE = "MATRICOLE OPERATORI!A9:J1000";

// La cella e' evidenziata di rosso chiaro (licenziato), non il testo rosso
// scuro usato per l'alta dirigenza: guardiamo lo sfondo, non il font.
function isDisabledFill(bg) {
  if (!bg) return false;
  const { red = 1, green = 1, blue = 1 } = bg;
  if (red > 0.97 && green > 0.97 && blue > 0.97) return false;
  return red > green + 0.03 && red > blue + 0.03;
}

async function fetchRoster(apiKey) {
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}` +
    `?ranges=${encodeURIComponent(SHEET_RANGE)}` +
    `&fields=${encodeURIComponent("sheets.data.rowData.values(formattedValue,effectiveFormat.backgroundColor)")}` +
    `&key=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Sheets API error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const rows = data.sheets?.[0]?.data?.[0]?.rowData || [];

  const roster = [];
  for (const row of rows) {
    const cells = row.values || [];
    const filled = cells
      .map((c) => ({
        value: c.formattedValue,
        bg: c.effectiveFormat?.backgroundColor,
      }))
      .filter((c) => c.value && c.value.trim() !== "");

    if (filled.length < 4) continue;

    const [nome, matricola, qualifica, discordId] = filled;
    if (/^nome/i.test(nome.value) || /^id\s*discord$/i.test(discordId.value)) {
      continue; // riga di intestazione
    }

    roster.push({
      nome: nome.value.trim(),
      matricola: matricola.value.trim(),
      qualifica: qualifica.value.trim(),
      discordId: discordId.value.trim(),
      disabled: filled.some((c) => isDisabledFill(c.bg)),
    });
  }
  return roster;
}

async function main() {
  const apiKey = process.env.SHEETS_API_KEY;
  if (!apiKey) {
    throw new Error("Manca la variabile SHEETS_API_KEY");
  }

  initializeApp({ credential: applicationDefault() });
  const db = getFirestore();

  console.log("Leggo il foglio...");
  const roster = await fetchRoster(apiKey);
  console.log(`Trovate ${roster.length} matricole.`);

  const batchSize = 400;
  for (let i = 0; i < roster.length; i += batchSize) {
    const batch = db.batch();
    for (const entry of roster.slice(i, i + batchSize)) {
      const ref = db.collection("roster").doc(entry.discordId);
      batch.set(ref, {
        nome: entry.nome,
        matricola: entry.matricola,
        qualifica: entry.qualifica,
        disabled: entry.disabled,
        syncedAt: FieldValue.serverTimestamp(),
      });
    }
    await batch.commit();
  }

  console.log(`Sincronizzati ${roster.length} documenti nella collezione "roster".`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

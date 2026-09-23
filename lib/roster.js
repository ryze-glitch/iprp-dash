const SHEET_ID = "12VhLXV-f8J7BfaGREjSn9DiH91hafzGqcpo_K9D6Ej8";
const SHEET_RANGE = "MATRICOLE OPERATORI!A9:J1000";

// La cella e' evidenziata di rosso chiaro (licenziato), non il testo rosso scuro
// usato per l'alta dirigenza: guardiamo lo sfondo, non il colore del font.
function isDisabledFill(bg) {
  if (!bg) return false;
  const { red = 1, green = 1, blue = 1 } = bg;
  if (red > 0.97 && green > 0.97 && blue > 0.97) return false; // bianco/nessun colore
  return red > green + 0.03 && red > blue + 0.03;
}

export async function fetchRoster() {
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}` +
    `?ranges=${encodeURIComponent(SHEET_RANGE)}` +
    `&fields=${encodeURIComponent("sheets.data.rowData.values(formattedValue,effectiveFormat.backgroundColor)")}` +
    `&key=${process.env.SHEETS_API_KEY}`;

  const res = await fetch(url, { cache: "no-store" });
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

const MESI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const GIORNI = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

const pad = (n) => String(n).padStart(2, "0");

// "YYYY-MM-DD" nel fuso del browser (non UTC: evita il giorno sbagliato
// a cavallo della mezzanotte).
export function isoDay(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(iso) {
  const [y, m, d] = (iso || "").split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(iso, n) {
  const d = parseDay(iso);
  d.setDate(d.getDate() + n);
  return isoDay(d);
}

// Lunedì della settimana che contiene il giorno.
export function weekStart(iso) {
  const d = parseDay(iso);
  const shift = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - shift);
  return isoDay(d);
}

export function fmtDay(iso, { weekday = false } = {}) {
  if (!iso) return "—";
  const d = parseDay(iso);
  return `${weekday ? `${GIORNI[d.getDay()]} ` : ""}${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}`;
}

export function dayLabel(iso) {
  const d = parseDay(iso);
  return { weekday: GIORNI[d.getDay()], day: d.getDate(), month: MESI[d.getMonth()] };
}

export function tsMillis(ts) {
  return ts?.toMillis?.() ?? (typeof ts === "number" ? ts : 0);
}

export function fmtTimestamp(ts) {
  const ms = tsMillis(ts);
  if (!ms) return "adesso";
  const d = new Date(ms);
  return `${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function daysBetween(fromIso, toIso) {
  return Math.round((parseDay(toIso) - parseDay(fromIso)) / 86400000) + 1;
}

// Orario se è di oggi, altrimenti giorno e mese.
export function fmtShort(ts) {
  const ms = tsMillis(ts);
  if (!ms) return "adesso";
  const d = new Date(ms);
  if (isoDay(d) === isoDay()) return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return `${d.getDate()} ${MESI[d.getMonth()]}`;
}

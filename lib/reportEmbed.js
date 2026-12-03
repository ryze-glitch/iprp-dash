// Embed "RAPPORTO DI SERVIZIO" come lo pubblica su Discord lo script del
// modulo (sendToDiscord): stessi stemmi, sigle dei gradi e colore.
export const EMBED_COLOR = "#0c54ac";
export const EMBED_FOOTER_ICON = "https://dash.polizia-iprp.com/icon-512.png?v=5";
const DEFAULT_LOGO = "https://lh3.googleusercontent.com/d/1yCD5XnvRzgPjLRnwGPGepjuEpDFO0ecE";

const STEMMI = {
  "Allievo Agente": "https://i.ibb.co/LXTV9w6f/Allievo-Agente.png",
  "Agente in Prova": "https://i.ibb.co/7Nxt2VBd/Agente.png",
  Agente: "https://i.ibb.co/7Nxt2VBd/Agente.png",
  "Agente Scelto": "https://i.ibb.co/7tJwZ77d/Agente-Scelto.png",
  Assistente: "https://i.ibb.co/V0GYVmGp/Assistente.png",
  "Assistente Capo": "https://i.ibb.co/VWvB6CKS/Assistente-Capo.png",
  "Assistente Capo Coordinatore": "https://i.ibb.co/WvDs2kJ1/Assistente-Capo-Coordinatore.png",
  "Allievo Vice Sovrintendente": "https://i.ibb.co/v67C6qh6/Allievo-Sovrintendente.png",
  "Allievo Sovrintendente": "https://i.ibb.co/FfsCDw3/Senza-titolo-2.png",
  "Vice Sovrintendente": "https://i.ibb.co/W4QWJwjy/Vice-Sovrintendente.png",
  Sovrintendente: "https://i.ibb.co/F4G4H5sv/Sovrintendente.png",
  "Sovrintendente Capo": "https://i.ibb.co/sd2nfw5L/Sovrintendente-Capo.png",
  "Sovrintendente Capo Coordinatore": "https://i.ibb.co/5XmDBfbG/Sovrintendente-Capo-Coordinatore.png",
  "Allievo Vice Ispettore": "https://i.ibb.co/hRf3hDDV/Allievo-Ispettore.png",
  "Vice Ispettore": "https://i.ibb.co/tPT6r6hh/Vice-Ispettore.png",
  Ispettore: "https://i.ibb.co/d481SqnM/Ispettore.png",
  "Ispettore Capo": "https://i.ibb.co/ch0X0fkS/Ispettore-Capo.png",
  "Ispettore Superiore": "https://i.ibb.co/1YJb6GRm/Ispettore-Superiore.png",
  "Sostituto Commissario": "https://i.ibb.co/d02BnXMZ/Sostituto-Commissario.png",
  "Sostituto Commissario Coordinatore": "https://i.ibb.co/Z1L2jjs2/Sostituto-Commissario-Coordinatore.png",
  "Allievo Vice Commissario": "https://i.ibb.co/qMr1QW2t/Allievo-Commissario.png",
  "Vice Commissario": "https://i.ibb.co/0ywbQJZZ/Vice-Commissario.png",
  Commissario: "https://i.ibb.co/m57L1qbZ/Commissario.png",
  "Commissario Capo": "https://i.ibb.co/qFNgdpGF/Commissario-Capo.png",
  "Vice Questore Aggiunto": "https://i.ibb.co/prhzcsV8/Vice-Questore-Aggiunto.png",
  "Vice Questore": "https://i.ibb.co/5h6JMpJ7/Vice-Questore.png",
  "Primo Dirigente": "https://i.ibb.co/SDJ9VcgJ/Primo-Dirigente.png",
  "Dirigente Superiore": "https://i.ibb.co/WpDjJrSN/Dirigente-Superiore.png",
  "Dirigente Generale": "https://i.ibb.co/zHCmgD8K/Dirigente-Generale.png",
};

const TAG = {
  "Vice Questore Aggiunto": "Vice Quest. Agg.",
  "Commissario Capo": "Comm. Capo",
  "Vice Commissario": "Vice Comm.",
  "Allievo Vice Commissario": "All. Comm.",
  "Sostituto Commissario Coordinatore": "Sost. Comm. C.",
  "Sostituto Commissario": "Sost. Commis.",
  "Ispettore Superiore": "Ispet. Sup.",
  "Ispettore Capo": "Ispet. Capo",
  "Vice Ispettore": "Vice Ispet.",
  "Allievo Vice Ispettore": "All. Ispet.",
  "Sovrintendente Capo Coordinatore": "Sovr. C.C.",
  "Sovrintendente Capo": "Sovr. Capo",
  "Vice Sovrintendente": "Vice Sovr.",
  "Allievo Vice Sovrintendente": "All. Sovr.",
  "Assistente Capo Coordinatore": "Ass. C.C.",
  "Assistente Capo": "Ass. Capo",
  "Agente Scelto": "Ag. Scelto",
  "Agente in Prova": "Ag. In Prova",
  Agente: "Ag.",
  "Allievo Agente": "All. Ag.",
};

const NAMES = Object.keys(STEMMI).sort((a, b) => b.length - a.length);

// Grado più lungo contenuto nella qualifica (Agente Scelto prima di Agente).
export function gradoInfo(qualifica) {
  const q = String(qualifica || "").toLowerCase();
  const nome = NAMES.find((n) => q.includes(n.toLowerCase()));
  if (nome) return { nome, tag: TAG[nome] || nome, img: STEMMI[nome] };
  const clean = String(qualifica || "").trim() || "Agente";
  return { nome: clean, tag: clean.toUpperCase(), img: DEFAULT_LOGO };
}

function toMin(v) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Minuti di servizio, anche a cavallo della mezzanotte.
export function serviceMinutes(start, end) {
  const a = toMin(start);
  const b = toMin(end);
  if (a === null || b === null) return null;
  return b >= a ? b - a : b + 1440 - a;
}

export function oreTotali(start, end) {
  const m = serviceMinutes(start, end);
  return m === null ? "N/D" : `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function dataServizio(v) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(v || ""));
  return m ? `${m[3].padStart(2, "0")}/${m[2].padStart(2, "0")}/${m[1]}` : String(v || "—");
}

export function deskLabel(v) {
  const s = String(v || "").trim();
  return !s || /^\/+$/.test(s) ? "Non Svolto" : s;
}

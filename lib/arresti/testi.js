// Testi da copiare: il report completo e la richiesta di correzione da mandare a mano a un operatore.
import { dataIt } from "./lettura.js";
import { euro } from "./motore.js";

export const ETICHETTE = { corretto: "Corretto", materiale: "Errore materiale", sostanziale: "Errore sostanziale", verificare: "Da verificare", assente: "Non richiesto" };
const mesi = (n) => `${n} ${n === 1 ? "mese" : "mesi"}`;
const elenco = (titolo, l) => (l.length ? [`**${titolo}**`, ...l.map((r) => `- ${r.titolo}: ${r.testo}`), ""] : []);

export function testoReport(v, r) {
  const attivi = r.rilievi.filter((x) => x.escluso === undefined);
  const di = (t) => attivi.filter((x) => x.tipo === t);
  const p = r.pene;
  return [
    `**Verifica arresto – ${v.nome || "nome non leggibile"}**`,
    `Esito: **${r.esito}** · Valutazione: **${String(r.voto).replace(".", ",")}/10**`,
    "",
    "**Reati**",
    ...(r.reati.length ? r.reati.map((x) => `- ${x.art} ${x.nome}: ${ETICHETTE[x.esito].toLowerCase()} (${mesi(x.mesi)}, ${euro(x.multa)}). ${x.motivo}`) : ["- Nessuno"]),
    ...(r.cds.length ? ["", "**Illeciti stradali**", ...r.cds.map((x) => `- ${x.art} ${x.nome}: ${euro(x.multa)}${x.accessoria ? `, ${x.accessoria.toLowerCase()}` : ""}`)] : []),
    "",
    "**Pena**",
    `- Prevista: ${mesi(p.applicabile)} (${p.teorica} teorici) e ${euro(p.multa)}`,
    `- Riportata: ${p.mesiRiportati === null ? "non leggibile" : mesi(p.mesiRiportati)} e ${p.multaRiportata === null ? "non leggibile" : euro(p.multaRiportata)}`,
    "",
    ...elenco("Errori sostanziali", di("sostanziale")),
    ...elenco("Errori materiali", di("materiale")),
    ...elenco("Da verificare", di("verificare")),
    ...elenco("Promemoria", r.avvisi),
    `Norme: versione ${r.norme.versione} del ${dataIt(r.norme.aggiornata)}. Il report è un supporto: la decisione spetta a un superiore.`,
  ].join("\n");
}

export function richiestaCorrezione(v, r) {
  const attivi = r.rilievi.filter((x) => x.escluso === undefined);
  const voci = attivi.filter((x) => x.tipo !== "verificare");
  const dubbi = attivi.filter((x) => x.tipo === "verificare");
  const riga = (x) => `- ${x.titolo}: ${x.testo}${x.correzione ? ` ${x.correzione}` : ""}`;
  return [
    `**Richiesta di correzione – verbale di ${v.nome || "(nome da completare)"}**`,
    v.arresto ? `Arresto del ${dataIt(v.arresto)}` : "",
    "",
    ...(voci.length ? ["Punti da correggere:", ...voci.map(riga), ""] : []),
    ...(dubbi.length ? ["Punti da chiarire:", ...dubbi.map(riga), ""] : []),
    "Si possono correggere solo sviste ed errori materiali, con autorizzazione. Dopo 24 ore dalla registrazione può farlo soltanto il referente competente.",
    "Reati, mesi, multe e oggetti sequestrati non si modificano: per questi vanno informati i superiori e l'Autorità Giudiziaria.",
  ]
    .filter((x, i, a) => x !== "" || a[i - 1] !== "")
    .join("\n");
}

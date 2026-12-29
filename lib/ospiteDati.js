// Dati INVENTATI per l'accesso temporaneo (lib/ospite.js). Nessun nome, ID o numero qui è di una persona vera.
import { OSPITE_ID } from "./hr";

const ORA = Date.now();
const MIN = 60000;
const ORE = 60 * MIN;
const G = 24 * ORE;
const ts = (fa) => ({ __ts: ORA - fa });
const sec = (fa) => Math.floor((ORA - fa) / 1000);
const giorno = (fra) => new Date(ORA + fra * G).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
const esteso = (fra) => {
  const t = new Date(ORA + fra * G).toLocaleDateString("it-IT", { timeZone: "Europe/Rome", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const id = (n) => `1000000000000001${String(n).padStart(2, "0")}`;
const mat = (n) => `PDS-9${String(n).padStart(3, "0")}`;

const PERSONE = [
  ["Aldo Esempio", "Dirigente Superiore"],
  ["Bruno Prova", "Primo Dirigente"],
  ["Carla Modello", "Vice Questore"],
  ["Dario Campione", "Commissario Capo"],
  ["Elisa Bozza", "Commissario"],
  ["Fabio Esempio", "Vice Commissario"],
  ["Gina Prova", "Sostituto Commissario"],
  ["Ivo Modello", "Ispettore Capo"],
  ["Lara Campione", "Ispettore"],
  ["Mauro Bozza", "Vice Ispettore"],
  ["Nadia Esempio", "Sovrintendente Capo"],
  ["Oreste Prova", "Sovrintendente"],
  ["Paola Modello", "Vice Sovrintendente"],
  ["Quinto Campione", "Assistente Capo Coordinatore"],
  ["Rita Bozza", "Assistente Capo"],
  ["Sandro Esempio", "Assistente Capo"],
  ["Tina Prova", "Assistente"],
  ["Ugo Modello", "Assistente"],
  ["Vera Campione", "Agente Scelto"],
  ["Zeno Bozza", "Agente Scelto"],
  ["Amelia Esempio", "Agente"],
  ["Biagio Prova", "Agente"],
  ["Clara Modello", "Agente in Prova"],
  ["Diego Campione", "Allievo Agente"],
  ["Emma Bozza", "Allievo Agente"],
].map(([nome, qualifica], i) => ({ id: id(i + 1), nome: nome.toUpperCase(), matricola: mat(i + 1), qualifica }));
const chi = (n) => PERSONE[n - 1];
const IO = { id: OSPITE_ID, nome: "OSPITE TEMPORANEO", matricola: "PDS-0000", qualifica: "Vice Questore Aggiunto" };

const senzaId = ({ id: _id, ...d }) => d;
const raccolta = (righe) => righe.map(([k, data]) => ({ id: k, data, ver: 1 }));

const rapporto = (n, p, stato, fa, titolo, luogo, testo) => [
  `prova${n}`,
  {
    type: "Rapporto di Servizio", title: titolo, date: giorno(-Math.floor(fa / G)), place: luogo, involved: [], body: testo, start: "21:00", end: "23:00", desk: "",
    status: stato, modo: n % 2 ? "manuale" : "assistente", by: p.id, nome: p.nome, matricola: p.matricola, qualifica: p.qualifica, revision: 1, createdAt: ts(fa), updatedAt: ts(fa),
    ...(stato === "submitted" ? {} : { reviewedBy: chi(4).id, reviewedNome: chi(4).nome, reviewedAt: ts(fa - ORE) }),
  },
];
const EVENTI = "21:00 Entrata in servizio.\n21:20 Pattuglia in centro, controllati tre veicoli.\n22:10 Intervento per una lite, situazione risolta sul posto.\n23:00 Fine servizio.";

const articolo = (n, sezione, titolo, testo) => [
  `art${n}`,
  { book: "esempio", section: sezione, num: n, title: titolo, body: testo, deleted: false, updatedBy: chi(1).id, updatedNome: chi(1).nome, updatedAt: ts(n * G) },
];

const consegna = (n, p, categoria, items, fa) => [
  String(n),
  {
    number: n, by: chi(4).id, byNome: chi(4).nome, destinatario: { discordId: p.id, nome: p.nome, matricola: p.matricola }, seriale: `ESEMPIO -> 000000AAA00000${n}`, motivo: "",
    categoria, armadietto: "", items, multa: 0, totale: items.reduce((t, x) => t + x.prezzo * x.quantita, 0), status: "sent", createdAt: ts(fa), deleted: false,
  },
];

const turno = (n, p, fa, start, end, minutes) => [
  `turno${n}`,
  { by: p.id, nome: p.nome, matricola: p.matricola, date: giorno(-fa), start, end, minutes, tipo: "funzionari", rapporto: "", deleted: false, createdAt: ts(fa * G + ORE) },
];

const pratica = (codice, tipo, stato, fa, assegnataA) => [
  `POL-2026-${codice}`,
  {
    tipo, stato, creatoIl: ts(fa), aggiornatoIl: ts(fa / 2),
    aggiornamenti: stato === "ricevuta" ? [] : [{ stato, nota: "Nota di esempio per il cittadino.", agente: assegnataA, data: ts(fa / 2) }],
    ...(assegnataA ? { assegnataA } : {}),
  },
];

const DATI = {
  roster: raccolta([IO, ...PERSONE].map((p) => [p.id, { ...senzaId(p), disabled: false, syncedAt: ts(5 * MIN) }])),
  gerarchiaFoglio: raccolta(PERSONE.map((p, i) => [p.id, { riga: i + 2, nome: p.nome, giorno: "Domenica", incarico: "", discordId: p.id, grado: p.qualifica, blocco: "", syncedAt: ts(5 * MIN) }])),
  reports: raccolta([
    rapporto(1, chi(21), "submitted", 2 * ORE, "Servizio di pattuglia", "Centro", EVENTI),
    rapporto(2, chi(19), "submitted", 5 * ORE, "Posto di controllo", "Zona nord", EVENTI),
    rapporto(3, chi(17), "submitted", 20 * ORE, "Servizio notturno", "Porto", EVENTI),
    rapporto(4, chi(20), "approved", 2 * G, "Servizio di pattuglia", "Stazione", EVENTI),
    rapporto(5, chi(22), "approved", 3 * G, "Scorta", "Tribunale", EVENTI),
    rapporto(6, chi(16), "revise", 4 * G, "Servizio di pattuglia", "Zona sud", EVENTI),
    rapporto(7, IO, "approved", 6 * G, "Servizio in Questura", "Questura", EVENTI),
  ]),
  pratiche: raccolta([
    pratica("AAAAA2", "denuncia", "ricevuta", 3 * ORE, ""),
    pratica("BBBBB3", "pda", "ricevuta", 9 * ORE, ""),
    pratica("CCCCC4", "colloquio", "in_lavorazione", 2 * G, chi(8).nome),
    pratica("DDDDD5", "denuncia", "in_attesa", 6 * G, chi(9).nome),
    pratica("EEEEE6", "pda", "conclusa", 9 * G, chi(8).nome),
    pratica("FFFFF7", "colloquio", "respinta", 12 * G, chi(4).nome),
  ]),
  regulations: raccolta([
    [
      "esempio",
      {
        title: "Regolamento di esempio", desc: "Testo inventato per mostrare la grafica", order: 1, deleted: false, updatedBy: chi(1).id, updatedNome: chi(1).nome, updatedAt: ts(G),
        sections: [{ id: "s1", title: "Disposizioni generali", subtitle: "Regole valide per tutti" }, { id: "s2", title: "Servizio", subtitle: "Come si svolge il turno" }],
      },
    ],
  ]),
  regolamento: raccolta([
    articolo(1, "s1", "Scopo", "Questo è un articolo di esempio.\n\nServe a vedere come si presenta un testo lungo nella pagina del regolamento, con più paragrafi e un elenco:\n\n- primo punto\n- secondo punto\n- terzo punto"),
    articolo(2, "s1", "Divisa", "La divisa si indossa completa e in ordine per tutta la durata del servizio. Testo di esempio."),
    articolo(3, "s1", "Rispetto dei gradi", "Ci si rivolge ai colleghi con il grado e il cognome. Testo di esempio."),
    articolo(4, "s2", "Inizio del turno", "All'inizio del turno si avvisa la centrale e si controlla il veicolo. Testo di esempio."),
    articolo(5, "s2", "Fine del turno", "A fine turno si compila il Rapporto di Servizio. Testo di esempio."),
  ]),
  hrEquipment: raccolta([
    consegna(3, chi(24), "👮🏻 Equipaggiamento di Ordinanza", [{ quantita: 1, oggetto: "Pistola", prezzo: 5000 }, { quantita: 1, oggetto: "Manganello", prezzo: 3000 }], 4 * ORE),
    consegna(2, chi(21), "🔫 Equipaggiamento Supplementare", [{ quantita: 100, oggetto: "Munizioni 9mm", prezzo: 20 }], 2 * G),
    consegna(1, chi(25), "👮🏻 Equipaggiamento di Ordinanza", [{ quantita: 1, oggetto: "Pistola", prezzo: 5000 }], 5 * G),
  ]),
  hrConfig: raccolta([["equipCounter", { value: 3 }], ["main", {}]]),
  staffShifts: raccolta([turno(1, chi(4), 1, "21:00", "23:30", 150), turno(2, chi(5), 2, "20:00", "22:00", 120), turno(3, chi(4), 4, "21:30", "23:00", 90)]),
  notifications: raccolta([
    ["avviso1", { to: ["*"], kind: "regolamento", title: "Modificato l'art. 2: Divisa", text: "Regolamento di esempio", view: "regolamento", param: "esempio/2", by: chi(1).id, byNome: chi(1).nome, createdAt: ts(3 * ORE) }],
    ["avviso2", { to: ["managers"], kind: "rapporto", title: "Nuovo rapporto da revisionare: Servizio di pattuglia", text: chi(21).nome, view: "rapporti", param: "", by: chi(21).id, byNome: chi(21).nome, createdAt: ts(2 * ORE) }],
  ]),
};
// chi risulta online: l'ora si aggiorna a ogni lettura
const ONLINE = [2, 4, 8, 15, 19, 21].map(chi);

const RICHIESTE = [
  { id: "r1", tipo: "qualifica", stato: "attesa", nome: chi(16).nome, did: chi(16).id, ts: sec(2 * ORE), figure: ["grado-assistente-capo", "grado-assistente-capo-coordinatore"], voci: [["Qualifica Attuale", "Assistente Capo"], ["Nuova Qualifica", "Assistente Capo Coordinatore", true]] },
  { id: "r2", tipo: "inserimento", stato: "attesa", nome: "NICOLA ESEMPIO", did: id(90), ts: sec(5 * ORE), figure: ["grado-agente"], voci: [["Qualifica", "Agente"], ["Giorno Libero", "Martedì"]] },
  { id: "r3", tipo: "giorno", stato: "attesa", nome: chi(19).nome, did: chi(19).id, ts: sec(26 * ORE), figure: ["giorno-lunedi", "giorno-domenica"], voci: [["Giorno Libero Attuale", "Lunedì"], ["Nuovo Giorno Libero", "Domenica", true]] },
  { id: "r4", tipo: "qualifica", stato: "approvata", nome: chi(9).nome, did: chi(9).id, ts: sec(3 * G), val: chi(2).nome, vts: sec(2 * G), foglio: "ok", figure: ["grado-vice-ispettore", "grado-ispettore"], voci: [["Qualifica Attuale", "Vice Ispettore"], ["Nuova Qualifica", "Ispettore", true]] },
  { id: "r5", tipo: "giorno", stato: "respinta", nome: chi(20).nome, did: chi(20).id, ts: sec(5 * G), val: chi(3).nome, vts: sec(4 * G), figure: ["giorno-venerdi", "giorno-sabato"], voci: [["Giorno Libero Attuale", "Venerdì"], ["Nuovo Giorno Libero", "Sabato", true]] },
];

const prenotazione = (n, servizio, nome, fra, ora, stato, note = "") => ({
  id: `p${n}`, servizio, stato, nome, telefono: `000 000 00${String(n).padStart(2, "0")}`, nascita: "01/01/1990", did: id(80 + n), didValido: true, data: giorno(fra), giorno: esteso(fra), ora, note, ts: sec(n * 3 * ORE),
  ...(stato === "attesa" ? {} : { val: chi(4).nome, vts: sec(n * 2 * ORE) }),
});
const PRENOTAZIONI = [
  prenotazione(1, "richiesta-armi", "PAOLO ESEMPIO", 1, "21:00 - 21:30", "attesa"),
  prenotazione(2, "colloquio", "ELENA PROVA", 2, "18:00 - 18:30", "attesa", "Nota di esempio."),
  prenotazione(3, "denuncia", "SARA MODELLO", 3, "19:00 - 19:30", "attesa"),
  prenotazione(4, "urp", "LUCA CAMPIONE", -1, "18:30 - 19:00", "confermata"),
  prenotazione(5, "questore", "ANNA BOZZA", -2, "21:30 - 22:00", "rifiutata"),
];

const righe = (col) => (col === "presence" ? raccolta(ONLINE.map((p) => [p.id, { nome: p.nome, qualifica: p.qualifica, online: true, lastSeen: { __ts: Date.now() } }])) : DATI[col] || []);
const valore = (v) => (v && typeof v === "object" && "__ts" in v ? v.__ts : v);
const campo = (d, f) => valore(f.split(".").reduce((o, k) => (o == null ? undefined : o[k]), d));
const confronti = {
  "==": (a, b) => a === b,
  "!=": (a, b) => a !== undefined && a !== b,
  ">": (a, b) => a > b,
  ">=": (a, b) => a >= b,
  "<": (a, b) => a < b,
  "<=": (a, b) => a <= b,
  "array-contains": (a, b) => Array.isArray(a) && a.includes(b),
};

function cerca({ col, where = [], orderBy, limit }) {
  let l = righe(col).filter((d) => where.every(([f, op, v]) => confronti[op]?.(campo(d.data, f), valore(v))));
  if (orderBy) {
    const segno = orderBy[1] === "desc" ? -1 : 1;
    l = [...l].sort((a, b) => {
      const x = campo(a.data, orderBy[0]);
      const y = campo(b.data, orderBy[0]);
      return x === y ? 0 : x > y ? segno : -segno;
    });
  }
  return limit ? l.slice(0, limit) : l;
}

// Stesse risposte del Worker, ma da qui. Tutto ciò che modifica viene rifiutato.
export function rispondi(percorso, corpo = {}) {
  if (percorso === "/api/get") {
    const d = righe(corpo.col).find((x) => x.id === corpo.id);
    return d ? { exists: true, data: d.data, ver: d.ver } : { exists: false };
  }
  if (percorso === "/api/q") return { docs: cerca(corpo) };
  if (percorso === "/api/gerarchia" && !corpo.id) return { richieste: RICHIESTE };
  if (percorso === "/api/prenotazioni" && !corpo.id) return { prenotazioni: PRENOTAZIONI };
  const err = new Error("Accesso temporaneo: non puoi modificare niente");
  err.code = "permission-denied";
  throw err;
}

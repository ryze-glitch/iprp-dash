// Aggiornamento delle norme: una proposta è un elenco di modifiche, che valgono solo dopo l'approvazione.
import { leggiImporto, trovaCds, trovaReati } from "./lettura.js";

const CAMPI = { reati: { mesi: 200, multa: 1000000 }, cds: { mesi: 200, multa: 1000000 } };
const REGOLE_NUMERO = { mesiMassimi: "Massimo di reclusione (mesi)", minutiRegistrazione: "Termine di registrazione (minuti)", firmeMinime: "Firme minime", ergastoloMesi: "Soglia ergastolo (mesi)", bustineUsoPersonale: "Dosi per uso personale", contantiSenzaBorsa: "Contanti senza borsa (€)", contantiConBorsa: "Contanti con borsa (€)", sequestroVeicolo: "Sequestro veicolo (€)", minutiAttesaReparto: "Attesa del reparto (minuti)", tentativiReparto: "Altri tentativi al reparto" };
export const NOMI_REGOLE = REGOLE_NUMERO;
const ha = (o, k) => typeof k === "string" && Object.hasOwn(o, k);
const num = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
const testo = (t, a, b) => typeof t === "string" && t.trim().length >= a && t.length <= b;

// Modifiche ammesse:
// {dove:"reati"|"cds", id, campo:"mesi"|"multa", a} · {dove:"reati", nuovo:{art,nome,mesi,multa,testo}} · {dove:"reati", togli:id}
// {dove:"regole", id, a} · {dove:"armadietti", id:<corpo>, a:[da,a]} · {dove:"direttive", a:[righe]}
export function controllaModifica(m, norme) {
  if (m?.dove === "reati" || m?.dove === "cds") {
    if (m.nuovo) return m.dove === "reati" && testo(m.nuovo.art, 4, 60) && /\d/.test(m.nuovo.art) && testo(m.nuovo.nome, 3, 200) && num(m.nuovo.mesi, 200) && num(m.nuovo.multa, 1000000) && String(m.nuovo.testo || "").length <= 1500 && !trovaReati(m.nuovo.art, norme).ids.length ? "" : "Reato nuovo non valido o già presente.";
    if (m.togli) return norme[m.dove].some((r) => r.id === m.togli) ? "" : "Voce inesistente.";
    if (!norme[m.dove].some((r) => r.id === m.id)) return "Voce inesistente.";
    return ha(CAMPI[m.dove], m.campo) && num(m.a, CAMPI[m.dove][m.campo]) ? "" : "Valore non valido.";
  }
  if (m?.dove === "regole") return ha(REGOLE_NUMERO, m.id) && num(m.a, 100000) ? "" : "Valore non valido.";
  if (m?.dove === "armadietti") return ha(norme.regole.armadietti, m.id) && Array.isArray(m.a) && m.a.length === 2 && num(m.a[0], 99999) && num(m.a[1], 99999) && m.a[0] <= m.a[1] ? "" : "Numerazione non valida.";
  if (m?.dove === "direttive") return Array.isArray(m.a) && m.a.length >= 1 && m.a.length <= 40 && m.a.every((r) => testo(r, 5, 600)) ? "" : "Criteri non validi.";
  return "Modifica non riconosciuta.";
}

export function applicaModifiche(norme, modifiche) {
  const n = structuredClone(norme);
  for (const m of modifiche) {
    const no = controllaModifica(m, n);
    if (no) throw new Error(no);
    if (m.nuovo) {
      const { art, nome, mesi, multa, testo: t } = m.nuovo;
      const base = art.toLowerCase().replace(/^artt?\.?\s*|\s*c\.?p\.?\s*$/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      n.reati.push({ id: base, art: art.trim(), nome: nome.trim(), mesi, multa, gruppo: "Aggiunti dalla dirigenza", testo: String(t || "").trim(), note: "" });
    } else if (m.togli) n[m.dove] = n[m.dove].filter((r) => r.id !== m.togli);
    else if (m.dove === "reati" || m.dove === "cds") n[m.dove].find((r) => r.id === m.id)[m.campo] = m.a;
    else if (m.dove === "regole") n.regole[m.id] = m.a;
    else if (m.dove === "armadietti") n.regole.armadietti[m.id] = m.a;
    else n.direttive = m.a.map((r) => r.trim());
  }
  return n;
}

const numIt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
export function descriviModifica(m, norme) {
  const voce = (id) => norme[m.dove]?.find((r) => r.id === id);
  if (m.nuovo) return `Aggiungi ${m.nuovo.art} ${m.nuovo.nome}: ${m.nuovo.mesi} mesi, ${numIt(m.nuovo.multa)} €`;
  if (m.togli) return `Togli ${voce(m.togli)?.art || m.togli} ${voce(m.togli)?.nome || ""}`.trim();
  if (m.dove === "reati" || m.dove === "cds") return `${voce(m.id)?.art || m.id}: ${m.campo === "mesi" ? "mesi" : "sanzione"} da ${numIt(m.da ?? voce(m.id)?.[m.campo] ?? 0)} a ${numIt(m.a)}`;
  if (m.dove === "regole") return `${REGOLE_NUMERO[m.id]}: da ${numIt(m.da ?? norme.regole[m.id])} a ${numIt(m.a)}`;
  if (m.dove === "armadietti") return `Armadietti ${m.id}: da ${(m.da ?? norme.regole.armadietti[m.id]).join("–")} a ${m.a.join("–")}`;
  return `Criteri di lettura: ${m.a.length} righe`;
}

// Righe del foglio ufficiale -> differenze rispetto alle norme in uso. Google lascia vuote le celle che non sa
// leggere: una cella vuota dove c'è un valore non diventa mai "0", finisce tra le voci da controllare a mano.
export function confrontaFoglio(righe, norme) {
  const modifiche = [];
  const dubbi = [];
  const nuovi = [];
  const visti = new Set();
  const celle = (v) => (v === null || v === undefined || String(v).trim() === "" ? null : /^\s*\/\s*$/.test(v) ? 0 : leggiImporto(v));
  for (const { dove, art, nome, mesi, multa } of righe) {
    const a = String(art || "").trim();
    if (!/\d/.test(a)) continue;
    const id = (dove === "reati" ? trovaReati(`${a} | ${nome || ""}`, norme).ids : trovaCds(a, norme))[0];
    if (!id) {
      if (!/142 co\. 1 /.test(`${a} `)) nuovi.push(`${a} ${String(nome || "").trim()}`.trim());
      continue;
    }
    visti.add(id);
    const v = norme[dove].find((r) => r.id === id);
    for (const [campo, cella] of [["mesi", mesi], ["multa", multa]]) {
      if (dove === "cds" && campo === "mesi") continue;
      const n = celle(cella);
      if (n === null) {
        if (v[campo]) dubbi.push(`${v.art}: ${campo === "mesi" ? "mesi" : "sanzione"} non leggibile dal foglio (ora ${v[campo]})`);
      } else if (n !== v[campo]) modifiche.push({ dove, id, campo, da: v[campo], a: n });
    }
  }
  const mancanti = [...norme.reati, ...norme.cds].filter((r) => !visti.has(r.id) && r.id !== "cds-116-15").map((r) => `${r.art} ${r.nome}`);
  return { modifiche, dubbi, nuovi, mancanti };
}

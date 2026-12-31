// Forma di un verbale trascritto. Il codice di autenticazione del modulo non ne fa parte: non serve e non si conserva.
import { CORPI } from "./regole.js";
import { leggiData, leggiDataOra, leggiImporto, togliCodice, trovaCds, trovaReati, vuoto } from "./lettura.js";

export const VERBALE_VUOTO = {
  nome: "", nascita: "", reati: [], cds: [], ignoti: [], mesi: null, multa: null, sequestri: "", armadietto: "", seriali: "", descrizione: "", complici: "",
  fatti: "", arresto: "", note: "", corpi: [], firme: "", registrato: "", rettifica: false, registratoOriginale: "", fedina: null, precedenti: "", pda: "",
};

const TESTI = { nome: 120, sequestri: 1500, armadietto: 12, seriali: 200, descrizione: 6000, complici: 1500, note: 2000, firme: 800 };
const testo = (t, n) => togliCodice(String(t ?? "").replace(/\u0000/g, "")).slice(0, n);
const intero = (n, max) => (Number.isFinite(n) && n >= 0 ? Math.min(Math.round(n), max) : null);
const lista = (l, ok, n) => (Array.isArray(l) ? [...new Set(l.filter((x) => typeof x === "string" && ok(x)))].slice(0, n) : []);

// Tiene solo i campi previsti, nei formati previsti.
export function pulisciVerbale(x, norme) {
  const v = { ...VERBALE_VUOTO };
  for (const [k, n] of Object.entries(TESTI)) v[k] = testo(x?.[k], n);
  v.reati = lista(x?.reati, (id) => norme.reati.some((r) => r.id === id), 40);
  v.cds = lista(x?.cds, (id) => norme.cds.some((r) => r.id === id), 30);
  v.ignoti = lista(x?.ignoti, (t) => t.trim(), 10).map((t) => t.slice(0, 160));
  v.corpi = lista(x?.corpi, (c) => CORPI.includes(c), 6);
  v.mesi = intero(x?.mesi, 9999);
  v.multa = intero(x?.multa, 99999999);
  v.fedina = intero(x?.fedina, 9999);
  v.nascita = leggiData(x?.nascita);
  for (const k of ["fatti", "arresto", "registrato", "registratoOriginale"]) v[k] = leggiDataOra(String(x?.[k] || "").replace("T", " "));
  v.rettifica = x?.rettifica === true;
  v.precedenti = ["si", "no"].includes(x?.precedenti) ? x.precedenti : "";
  v.pda = ["valido", "assente"].includes(x?.pda) ? x.pda : "";
  return v;
}

const CAMPI = { nome: "Nome e cognome", nascita: "Data di nascita", mesi: "Mesi di reclusione", multa: "Sanzioni pecuniarie", fatti: "Data e ora dell'accaduto", arresto: "Data e ora dell'arresto", registrato: "Registrazione su Discord", firme: "Firme", corpi: "Corpo" };

// Da quello che l'AI ha letto nello screenshot al verbale. "dubbi" elenca i campi da controllare a mano.
export function daLettura(l, norme) {
  const s = (k) => (Array.isArray(l?.[k]) ? l[k].filter(Boolean).join("\n") : String(l?.[k] ?? "")).trim();
  const accuse = s("reati");
  const { ids, ignoti } = trovaReati(accuse, norme);
  const corpi = CORPI.filter((c) => s("corpi").toLowerCase().includes(c.toLowerCase().split(" ").pop()));
  const v = pulisciVerbale(
    {
      nome: s("nome"), nascita: s("nascita"), reati: ids, cds: trovaCds(accuse, norme), ignoti, mesi: leggiImporto(l?.mesi), multa: leggiImporto(l?.multa),
      sequestri: s("sequestri"), descrizione: s("descrizione"), complici: s("complici"), note: s("note"), firme: s("firme"), corpi,
      fatti: leggiDataOra(s("fatti")).replace("T", " "), arresto: leggiDataOra(s("arresto")).replace("T", " "), registrato: leggiDataOra(s("registrato")).replace("T", " "),
    },
    norme
  );
  const dubbi = Object.entries(CAMPI)
    .filter(([k]) => (Array.isArray(v[k]) ? !v[k].length : v[k] === "" || v[k] === null))
    .map(([campo, nome]) => ({ campo, nome, letto: vuoto(s(campo)) ? "" : s(campo).slice(0, 80) }));
  return { verbale: v, dubbi };
}

// Correzione delle esercitazioni della Scuola Allievi: confronta il modulo compilato con la soluzione del caso.
// Solo codice, nessuna AI e nessun invio: a parità di risposte il voto è sempre lo stesso.
import { DECISIONI } from "./casi.js";
import { contaFirme, dataIt, leggiArmadietto, leggiComplici, piano, vuoto } from "./lettura.js";
import { calcolaPene, euro } from "./motore.js";

export const MODULO_VUOTO = { nome: "", nascita: "", reati: [], mesi: "", multa: "", oggetti: "", descrizione: "", complici: "", fatti: "", arresto: "", note: "", corpi: [], firme: "" };
export const PAGINE = ["Generalità", "Reati", "Sanzioni", "Accaduto"];

const PAROLE_MINIME = 25;
const mesiTesto = (n) => `${n} ${n === 1 ? "mese" : "mesi"}`;
const cifra = (t) => (/^\s*€?\s*\d[\d.\s]*(?:€|euro|mesi|mese)?\s*$/i.test(String(t)) ? Number(String(t).replace(/\D/g, "")) : null);
const numeri = (t) => (String(t).match(/\d[\d.]*/g) || []).map((n) => Number(n.replace(/\./g, "")));
const stesseParole = (a, b) => piano(a).split(" ").sort().join(" ") === piano(b).split(" ").sort().join(" ");

export function peneDelCaso(caso, norme) {
  const p = calcolaPene(caso.soluzione.reati.map((id) => norme.reati.find((r) => r.id === id)), [], norme.regole);
  return { teorici: p.teorica, mesi: p.applicabile, multa: p.multa };
}

export function correggi(caso, r, norme, decisione) {
  const s = caso.soluzione;
  const voci = [];
  // esito: "corretto" punti pieni, "incompleto" metà (o quota), "sbagliato" zero
  const dai = (campo, pagina, nome, peso, esito, tua, giusta, testo = "", quota) => voci.push({ campo, pagina, nome, peso, esito, tua, giusta, testo, punti: peso * (quota ?? { corretto: 1, incompleto: 0.5, sbagliato: 0 }[esito]) });
  const reato = (id) => norme.reati.find((x) => x.id === id);

  dai("decisione", -1, "Decisione iniziale", 1.5, decisione === caso.decisione ? "corretto" : "sbagliato", DECISIONI[decisione], DECISIONI[caso.decisione], caso.perche);

  // ---- 1. generalità
  const nomeOk = piano(r.nome) === piano(s.nome);
  const invertito = !nomeOk && stesseParole(r.nome, s.nome);
  dai("nome", 0, "Nome e cognome", 0.5, nomeOk ? "corretto" : invertito ? "incompleto" : "sbagliato", r.nome, s.nome, invertito ? "Prima il nome, poi il cognome." : "");
  dai("nascita", 0, "Data di nascita", 0.5, r.nascita === s.nascita ? "corretto" : "sbagliato", dataIt(r.nascita), dataIt(s.nascita));

  // ---- 2. reati
  const giusti = s.reati.filter((id) => r.reati.includes(id));
  const mancanti = s.reati.filter((id) => !r.reati.includes(id));
  const inPiu = r.reati.filter((id) => !s.reati.includes(id));
  const reatiOk = !mancanti.length && !inPiu.length;
  const quota = Math.max(0, (giusti.length - inPiu.length) / s.reati.length);
  const sigle = (l) => l.map((id) => reato(id)?.art || id).join(", ");
  dai("reati", 1, "Reati e capi d'accusa", 3, reatiOk ? "corretto" : quota > 0 ? "incompleto" : "sbagliato", sigle(r.reati), sigle(s.reati), "", quota);
  const reati = [
    ...giusti.map((id) => ({ id, esito: "corretto", testo: caso.motivi[id] })),
    ...mancanti.map((id) => ({ id, esito: "mancante", testo: caso.motivi[id] })),
    ...inPiu.map((id) => ({ id, esito: "in più", testo: caso.trappole?.[id] || "Nel caso non ci sono gli elementi di questo reato." })),
  ].map((x) => ({ ...x, art: reato(x.id).art, nome: reato(x.id).nome }));

  // ---- 3. sanzioni
  const pene = peneDelCaso(caso, norme);
  const mie = calcolaPene(r.reati.map(reato).filter(Boolean), [], norme.regole);
  const conto = s.reati.map((id) => reato(id));
  const somma = (k, f) => (conto.length > 1 ? `${conto.map((x) => f(x[k])).join(" + ")} = ${f(conto.reduce((t, x) => t + x[k], 0))}` : "");
  const tetto = pene.teorici > pene.mesi ? `La somma è ${pene.teorici}, ma il massimo è ${norme.regole.mesiMassimi} mesi.` : "";
  const contoMio = "Il conto è giusto per i reati che hai scelto, ma i reati non sono quelli del caso.";
  const mesi = cifra(r.mesi);
  const multa = cifra(r.multa);
  const suiMiei = (val, k) => !reatiOk && r.reati.length > 0 && val === mie[k];
  dai("mesi", 2, "Mesi di reclusione", 1, mesi === pene.mesi ? "corretto" : suiMiei(mesi, "applicabile") ? "incompleto" : "sbagliato", r.mesi === "" ? "" : mesi === null ? r.mesi : mesiTesto(mesi), mesiTesto(pene.mesi), mesi === pene.mesi ? tetto : suiMiei(mesi, "applicabile") ? contoMio : [somma("mesi", String), tetto].filter(Boolean).join(". "));
  dai("multa", 2, "Sanzioni pecuniarie", 1, multa === pene.multa ? "corretto" : suiMiei(multa, "multa") ? "incompleto" : "sbagliato", r.multa === "" ? "" : multa === null ? r.multa : euro(multa), euro(pene.multa), multa === pene.multa ? (tetto ? "Il limite di 45 vale solo per i mesi: la multa resta intera." : "") : suiMiei(multa, "multa") ? contoMio : somma("multa", euro));

  const ogg = piano(r.oggetti);
  const elenco = [...s.oggetti.map(([n]) => n), ...(s.contanti ? [`${euro(s.contanti)} in contanti`] : [])];
  if (!elenco.length) dai("oggetti", 2, "Oggetti sequestrati", 1, /^\s*\/{3,}\s*$/.test(r.oggetti) ? "corretto" : vuoto(r.oggetti) ? "incompleto" : "sbagliato", r.oggetti, "///", "Se non è stato sequestrato nulla si scrive ///.");
  else {
    const senza = s.oggetti.filter(([, p]) => !p.some((x) => ogg.includes(x))).map(([n]) => n);
    const testi = senza.length ? [`Manca: ${senza.join(", ")}.`] : [];
    let ok = elenco.length - senza.length;
    if (s.contanti) {
      const cifre = numeri(r.oggetti);
      if (!cifre.includes(s.contanti) || cifre.includes(s.contanti + norme.regole.contantiSenzaBorsa)) {
        ok -= 1;
        testi.push(`Senza borsa si lasciano ${euro(norme.regole.contantiSenzaBorsa)}: si sequestra solo la parte in più, cioè ${euro(s.contanti)}.`);
      }
    }
    dai("oggetti", 2, "Oggetti sequestrati", 1, ok === elenco.length ? "corretto" : ok > 0 ? "incompleto" : "sbagliato", r.oggetti, elenco.join(", "), testi.join(" "));
  }
  if (s.seriale) dai("seriale", 2, "Seriale dell'arma", 0.5, piano(`${r.oggetti} ${r.note} ${r.descrizione}`).replace(/ /g, "").includes(piano(s.seriale)) ? "corretto" : "sbagliato", "", s.seriale, "Per ogni arma da fuoco sequestrata va riportato il numero seriale.");
  if (s.armadietto) {
    const n = leggiArmadietto(r.oggetti) || leggiArmadietto(r.note) || leggiArmadietto(r.descrizione);
    dai("armadietto", 2, "Armadietto", 0.5, n === s.armadietto ? "corretto" : "sbagliato", n ? `Armadietto ${n}` : "", `Armadietto ${s.armadietto}`, "Con oggetti sequestrati il numero è obbligatorio: scrivi «armadietto» e il numero negli oggetti o nelle note.");
  }

  // ---- 4. informazioni aggiuntive
  const d = piano(r.descrizione);
  const parole = d ? d.split(" ").length : 0;
  const manca = s.elementi.filter(([, p]) => !p.some((x) => ` ${d}`.includes(` ${x}`))).map(([n]) => n);
  const corta = parole < PAROLE_MINIME;
  const testoDescr = [manca.length ? `Non trovo: ${manca.join("; ")}.` : "", parole && corta ? "È troppo breve: racconta cosa è successo, dove, quando e come è stato fermato." : ""].filter(Boolean).join(" ");
  dai("descrizione", 3, "Descrizione dell'accaduto", 1.5, !manca.length && !corta ? "corretto" : manca.length === s.elementi.length ? "sbagliato" : "incompleto", parole ? `${parole} parole` : "", "", testoDescr, manca.length || corta ? Math.min(corta ? 0.5 : 1, (s.elementi.length - manca.length) / s.elementi.length) : 1);

  const complici = leggiComplici(r.complici);
  const attesi = s.complici.map(([n, x]) => `${n} ${dataIt(x)}`).join(", ") || "///";
  if (!s.complici.length) dai("complici", 3, "Complici noti", 0.5, complici.length ? "sbagliato" : "corretto", r.complici, "///", complici.length ? "Nel caso non ci sono complici." : "");
  else {
    const trovati = s.complici.map(([n, x]) => {
      const c = complici.find((y) => stesseParole(y.nome, n));
      return c ? (c.nascita === x ? 1 : 0.5) : 0;
    });
    const q = trovati.reduce((a, b) => a + b, 0) / trovati.length;
    dai("complici", 3, "Complici noti", 0.5, q === 1 ? "corretto" : q ? "incompleto" : "sbagliato", r.complici, attesi, q === 1 ? "" : "Per ogni complice servono nome, cognome e data di nascita.", q);
  }
  dai("fatti", 3, "Data e ora dell'accaduto", 0.5, r.fatti === s.fatti ? "corretto" : "sbagliato", dataIt(r.fatti), dataIt(s.fatti));
  dai("arresto", 3, "Data e ora dell'arresto", 0.5, r.arresto === s.arresto ? "corretto" : "sbagliato", dataIt(r.arresto), dataIt(s.arresto), r.arresto === s.arresto ? "" : "È il momento della condanna, quando inizia la pena.");
  dai("note", 3, "Note", 0.25, r.note.trim() ? "corretto" : "sbagliato", r.note, "///", r.note.trim() ? "" : "È obbligatorio: se non c'è nulla da segnalare si scrive ///.");
  const corpiOk = s.corpi.length === r.corpi.length && s.corpi.every((c) => r.corpi.includes(c));
  dai("corpi", 3, "Corpo che ha eseguito l'arresto", 0.5, corpiOk ? "corretto" : s.corpi.some((c) => r.corpi.includes(c)) ? "incompleto" : "sbagliato", r.corpi.join(", "), s.corpi.join(", "), corpiOk ? "" : "Vanno indicati tutti i corpi intervenuti, e solo quelli.");

  const firme = contaFirme(r.firme);
  const cognome = (n) => piano(n).split(" ").pop();
  const presenti = s.operatori.filter((o) => firme.some((f) => piano(f).split(" ").includes(cognome(o))));
  const estranei = firme.filter((f) => !s.operatori.some((o) => piano(f).split(" ").includes(cognome(o))));
  const soloAllievi = presenti.length > 0 && presenti.every((o) => /^allievo/i.test(o));
  const pochi = presenti.length < norme.regole.firmeMinime;
  dai("firme", 3, "Firma operatori", 1, !pochi && !soloAllievi && !estranei.length ? "corretto" : pochi || soloAllievi ? "sbagliato" : "incompleto", r.firme, s.operatori.join(", "), pochi ? "Servono almeno due firme di operatori presenti." : soloAllievi ? "Almeno un firmatario non deve essere un Allievo." : estranei.length ? `Non era presente: ${estranei.join(", ")}.` : "");

  const totale = voci.reduce((t, x) => t + x.peso, 0);
  const presi = voci.reduce((t, x) => t + x.punti, 0);
  return { voto: Math.floor((presi / totale) * 20 + 1e-9) / 2, voci, reati, giuste: voci.filter((x) => x.esito === "corretto").length, pene };
}

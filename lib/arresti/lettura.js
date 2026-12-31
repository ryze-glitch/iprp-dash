// Trasforma i testi scritti nei moduli in dati: date, importi, firme, complici, reati.
// Regola di tutto il file: se un dato non è chiaro si restituisce vuoto, non lo si indovina.

export const piano = (t) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const NULLO = /^(?:[/\-–—._\s]*|nessun[oaie]?|n\s*\/?\s*a|assent[ei]|vuoto)$/i;
export const vuoto = (t) => NULLO.test(String(t ?? "").trim());

const due = (n) => String(n).padStart(2, "0");
const bisestile = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
const dataVera = (a, m, g) => a >= 1900 && a <= 2100 && m >= 1 && m <= 12 && g >= 1 && g <= [31, bisestile(a) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

export function leggiData(t) {
  const s = String(t || "");
  const iso = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  const it = /(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})/.exec(s);
  const [a, m, g] = iso ? [+iso[1], +iso[2], +iso[3]] : it ? [+it[3], +it[2], +it[1]] : [];
  return a && dataVera(a, m, g) ? `${a}-${due(m)}-${due(g)}` : "";
}

export function leggiDataOra(t) {
  const giorno = leggiData(t);
  const resto = String(t || "").replace(/\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4}/, " ");
  const o = /(?:^|\D)([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d)/.exec(resto);
  return giorno && o ? `${giorno}T${due(o[1])}:${o[2]}` : "";
}

export function leggiImporto(t) {
  if (typeof t === "number") return Number.isFinite(t) && t >= 0 ? Math.round(t) : null;
  const m = /\d[\d.,\s]*/.exec(String(t ?? ""));
  if (!m) return null;
  const n = m[0].trim().replace(/[.,]\d{1,2}$/, "").replace(/\D/g, "");
  return n && n.length <= 9 ? Number(n) : null;
}

const minutiDi = (s) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s || "");
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000 : null;
};
export const minutiTra = (da, a) => (minutiDi(da) === null || minutiDi(a) === null ? null : minutiDi(a) - minutiDi(da));

export const dataIt = (s) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d:\d\d))?/.exec(s || "");
  return m ? `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}` : ""}` : "";
};

const TITOLO = /^(?:firmat[oi]|f\.?to|operator[ei]|firme?)\s*:?\s*/i;
export function contaFirme(t) {
  if (vuoto(t)) return [];
  return String(t)
    .split(/[\n,;|/]+|\s+[-–]\s+|\s+(?:ed?|&)\s+/)
    .map((x) => x.replace(TITOLO, "").trim())
    .filter((x) => /[a-zà-ù]{2}/i.test(x));
}

export function leggiComplici(t) {
  if (vuoto(t)) return [];
  const out = [];
  const righe = String(t)
    .replace(/(\d{1,2}[/.\-]\d{1,2}[/.\-]\d{4})\s*[,;)]*/g, "$1\n")
    .split(/\n|;/);
  for (const r of righe) {
    const nascita = leggiData(r);
    const nomi = r
      .replace(/\d{1,2}[/.\-]\d{1,2}[/.\-]\d{2,4}/, " ")
      .replace(/\b(?:nat[oa]\s+(?:il|a)?|data di nascita|nascita|complic[ei](?: noti)?)\b/gi, " ")
      .split(",")
      .map((x) => x.replace(/[^\p{L}'’.\s]/gu, " ").replace(/\s+/g, " ").trim())
      .filter((x) => /\p{L}{2}/u.test(x));
    nomi.forEach((nome, i) => out.push({ nome, nascita: i === nomi.length - 1 ? nascita : "" }));
  }
  return out;
}

export function leggiArmadietto(t) {
  const m = /armad\w*\s*(?:n(?:umero|ro|r|\.|°)?\s*\.?)?\s*[:#°(]*\s*(\d{1,6})/i.exec(String(t || ""));
  return m ? Number(m[1]) : null;
}

const RE_FUOCO = /\b(?:pistol[ae]|revolver|fucil[ei]|mitra|mitragliett[ae]|carabin[ae]|glock|beretta|ak[\s-]?47|uzi|smg|desert eagle|arm[ai] da fuoco)\b/gi;
export const armiDaFuoco = (t) => String(t || "").match(RE_FUOCO) || [];
// "seriale 123ABC" oppure solo il codice tra parentesi dopo l'arma: "1x Beretta (123456ABC789)"
export const haSeriale = (t) => /(?:serial[ei]?|matricol[ae]|s\/n)\D{0,12}[a-z0-9]*\d[a-z0-9-]*|\((?=[^)]*\d)[a-z0-9-]{6,}\)/i.test(String(t || ""));
export const LAME = /\b(?:coltell[oi]\w*|machete|pugnal[ei]|lam[ae]|katana|ascia|accetta)\b/i;
export const MAZZA = /\bmazz[ae]\b/i;
export const CIBO = /\b(?:acqua|panin[oi]|bottigliett[ae]|birr[ae]|cibo|bevand[ae]|pizz[ae]|caff[eè]|hamburger|snack|merendin[ae])\b/i;
export const GRIMALDELLI = /\b(?:grimaldell[oi]|chiav[ei] alterat[ae]|lockpick)\b/i;

const NUMERI = { una: 1, un: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10 };
export function contaBustine(t) {
  let tot = null;
  for (const m of String(t || "").matchAll(/(\d+|un[ao]?|due|tre|quattro|cinque|sei|sette|otto|nove|dieci)\s*x?\s*(?:bustin[ae]|dos[ei])/gi)) tot = (tot || 0) + (NUMERI[m[1].toLowerCase()] ?? Number(m[1]));
  for (const m of String(t || "").matchAll(/(?:bustin[ae]|dos[ei])[^,;\n\d]{0,25}x\s*(\d+)/gi)) tot = (tot || 0) + Number(m[1]);
  return tot;
}

// Il codice di autenticazione non serve al controllo e non va conservato.
export const togliCodice = (t) => String(t || "").replace(/.*codice\s+di\s+autenticazione.*(?:\n|$)/gi, "").trim();

// Numero dell'articolo in forma confrontabile: "Artt. 56, 575 e 576 c.p." -> "56-575-576", "648 ter 1" -> "648-ter-1"
function chiaveArticolo(t) {
  const s = piano(t).replace(/\bter 1\b/g, "ter1");
  if (/\b(?:l|legge) ?152\b/.test(s) || /152 1975/.test(s)) return "5-L152";
  const legge = /\btulps\b/.test(s) ? "-tulps" : /\btus\b|d ?p ?r ?309/.test(s) ? "-tus" : "";
  const num = [...s.matchAll(/\b(\d{1,3})(?: ?(bis|ter1|ter|quater))?\b/g)].map((m) => m[1] + (m[2] ? `-${m[2].replace("ter1", "ter-1")}` : ""));
  if (!num.length) return "";
  if (num[0] === "56") return `56-${num.slice(1).filter((n) => n === "575" || n === "576").join("-")}`;
  return num[0] + legge;
}

const RE_CDS = /\bc ?d ?s\b|codice della strada/;

export function trovaReati(testo, norme) {
  const ids = [];
  const ignoti = [];
  const pezzi = String(testo || "")
    .split(/\n|;|,?\s*(?=\bArtt?\.?\s*\d)/i)
    .map((x) => x.replace(/^[\s,•\-–]+|[\s,]+$/g, ""))
    .filter((x) => x && !vuoto(x));
  for (const p of pezzi) {
    const testa = p.split("|")[0];
    let k = chiaveArticolo(testa);
    // nel modulo il tentato omicidio a pubblico ufficiale è scritto senza il 576: si distingue dal nome
    if (k === "56-575" && /pubblico ufficiale|a p ?u\b/.test(piano(p))) k = "56-575-576";
    let r = RE_CDS.test(piano(testa)) ? null : norme.reati.find((x) => x.id === k);
    if (!r && !k) r = norme.reati.find((x) => piano(x.nome) === piano(p));
    if (r) {
      if (!ids.includes(r.id)) ids.push(r.id);
    } else if (!RE_CDS.test(piano(p)) && !/^c\.?p/i.test(p)) ignoti.push(p.slice(0, 160));
  }
  return { ids, ignoti };
}

export function trovaCds(testo, norme) {
  const ids = [];
  for (const p of String(testo || "").split(/\n|;|,?\s*(?=\bArtt?\.?\s*\d)/i)) {
    const s = piano(p);
    if (!RE_CDS.test(s)) continue;
    const firmaDi = (t) => (piano(t).replace(/\bco\b|\bcomma\b/g, "c").split(/\bc ?d ?s\b|codice della strada/)[0].match(/\d+|bis/g) || []).join("-");
    const k = firmaDi(p);
    const r = norme.cds.find((x) => firmaDi(x.art) === k);
    if (r && !ids.includes(r.id)) ids.push(r.id);
  }
  return ids;
}

// Compone la foto della scheda: fondo già pronto per lo stato (immagini/genera.py) + i dati scritti lettera per lettera.
import operativo from "./file/scheda-operativo.bin";
import promosso from "./file/scheda-promosso.bin";
import congedato from "./file/scheda-congedato.bin";
import rimandato from "./file/scheda-rimandato.bin";
import altro from "./file/scheda-altro.bin";
import lettere from "./file/lettere.bin";
import INDICE from "./file/lettere.json";

const W = 566, H = 350, RISERVA = 48;
const FONDI = { operativo, promosso, congedato, rimandato, altro };
const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });

let pronte; // le lettere aperte restano in memoria fra una foto e l'altra
const passa = async (dati, filtro) => new Uint8Array(await new Response(new Blob([dati]).stream().pipeThrough(filtro)).arrayBuffer());
const apri = (dati) => passa(dati, new DecompressionStream("deflate"));

function blocco(tipo, dati) {
  const b = new Uint8Array(dati.length + 12), v = new DataView(b.buffer);
  v.setUint32(0, dati.length);
  for (let i = 0; i < 4; i++) b[4 + i] = tipo.charCodeAt(i);
  b.set(dati, 8);
  let c = ~0;
  for (let i = 4; i < dati.length + 8; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
  v.setUint32(dati.length + 8, ~c);
  return b;
}

// "OPERATIVO ✅" -> operativo; uno stato mai visto -> altro, scritto com'è nel foglio
export function qualeStato(stato) {
  const s = String(stato || "").toUpperCase().replace(/[^A-ZÀ-Ü ]/g, " ").replace(/\s+/g, " ").trim();
  if (s === "OPERATIVO") return { tipo: "operativo" };
  for (const k of ["promosso", "congedato", "rimandato"]) if (s.startsWith(k.toUpperCase())) return { tipo: k };
  return { tipo: "altro", scritta: s && s[0] + s.slice(1).toLowerCase() };
}

// Un carattere che manca perde l'accento; se manca ancora si salta.
const SENZA_ACCENTO = { Đ: "D", đ: "d", Ð: "D", Ł: "L", ł: "l", Ø: "O", ø: "o", ß: "ss" };
const scrivibile = (t) => [...String(t).normalize("NFC").replace(/[ĐđÐŁłØøß]/g, (c) => SENZA_ACCENTO[c])].map((c) => (INDICE[36][c] ? c : [...c.normalize("NFD")][0])).filter((c) => INDICE[36][c]).join("").replace(/\s+/g, " ").trim();
const larghezza = (t, corpo) => [...t].reduce((n, c) => n + (INDICE[corpo][c]?.[5] ?? 0), 0);
const CORPI = Object.keys(INDICE).map(Number).sort((a, b) => b - a);

function scrivi(righe, pixel, t, x, y, corpo, spazio, { centro = false, rampa = 0 } = {}) {
  t = scrivibile(t) || "—";
  for (const c of CORPI) if (c < corpo && larghezza(t, corpo) > spazio) corpo = c;
  while (larghezza(t, corpo) > spazio) t = t.slice(0, -1);
  if (centro) x -= Math.round(larghezza(t, corpo) / 2);
  for (const c of t) {
    const [pos, w, h, sx, su, avanti] = INDICE[corpo][c] || [0, 0, 0, 0, 0, 0];
    for (let r = 0; r < h; r++) {
      const riga = (y - su + r) * (W + 1) + 1 + x + sx;
      for (let k = 0; k < w; k++) {
        const v = pixel[pos + r * w + k];
        if (v && (righe[riga + k] < rampa || righe[riga + k] >= rampa + RISERVA || righe[riga + k] < rampa + v)) righe[riga + k] = rampa + v;
      }
    }
    x += avanti;
  }
}

// Massimiliano Bartolomeo Castiglione -> Massimiliano B. Castiglione, solo se intero sarebbe troppo piccolo
function nomeCorto(nome, spazio) {
  const t = scrivibile(nome), p = t.split(" ");
  if (larghezza(t, 38) <= spazio || p.length < 3) return t;
  return [p[0], ...p.slice(1, -1).map((x) => `${x[0]}.`), p.at(-1)].join(" ");
}

export async function fotoScheda(a) {
  const { tipo, scritta } = qualeStato(a.stato);
  const [fondo, pixel] = await Promise.all([apri(FONDI[tipo]), (pronte ||= apri(lettere))]);
  const righe = fondo.subarray(1024); // prima la tavolozza (768) e le trasparenze (256)
  scrivi(righe, pixel, nomeCorto(a.nome, 522), 22, 172, 38, 522);
  scrivi(righe, pixel, a.ore ?? "—", 22, 302, 64, 280, { rampa: RISERVA });
  scrivi(righe, pixel, a.matricola, 342, 250, 26, 206);
  scrivi(righe, pixel, a.ingresso ?? "—", 342, 330, 26, 206);
  if (scritta) scrivi(righe, pixel, scritta, 466, 59, 20, 140, { centro: true, rampa: 2 * RISERVA });
  const testa = new Uint8Array(13), v = new DataView(testa.buffer);
  v.setUint32(0, W); v.setUint32(4, H); testa.set([8, 3, 0, 0, 0], 8);
  return new Blob([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    blocco("IHDR", testa), blocco("PLTE", fondo.subarray(0, 768)), blocco("tRNS", fondo.subarray(768, 1024)),
    blocco("IDAT", await passa(righe, new CompressionStream("deflate"))), blocco("IEND", new Uint8Array(0)),
  ], { type: "image/png" });
}

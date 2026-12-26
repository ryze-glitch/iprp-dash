// Fascetta "Prima e Dopo": unisce le figure già pronte nel KV (immagini/pezzi.py) in un solo PNG.
// Le figure usano tutti la stessa tavolozza, quindi basta copiarne i pixel al posto giusto.
import MISURE from "./misure.json";

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });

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

export async function fascettaCambio(leggi, prima, dopo) {
  const { larga, alta, pezzo, y, x } = MISURE;
  const [tavolozza, base, a, b] = await Promise.all([leggi("tavolozza"), leggi("base"), leggi(`prima-${prima}`), leggi(`dopo-${dopo}`)]);
  if (!tavolozza || !base || !a || !b) return null;
  // Ogni riga del PNG inizia con un byte di filtro (0): "base" lo contiene già.
  const righe = new Uint8Array(base);
  [a, b].forEach((dati, n) => {
    const p = new Uint8Array(dati);
    for (let r = 0; r < pezzo[1]; r++) righe.set(p.subarray(r * pezzo[0], (r + 1) * pezzo[0]), (y + r) * (larga + 1) + 1 + x[n]);
  });
  const compressi = new Uint8Array(await new Response(new Blob([righe]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
  const testa = new Uint8Array(13), v = new DataView(testa.buffer);
  v.setUint32(0, larga); v.setUint32(4, alta); testa.set([8, 3, 0, 0, 0], 8);
  return new Blob([
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    blocco("IHDR", testa), blocco("PLTE", new Uint8Array(tavolozza)), blocco("IDAT", compressi), blocco("IEND", new Uint8Array(0))
  ]).arrayBuffer();
}

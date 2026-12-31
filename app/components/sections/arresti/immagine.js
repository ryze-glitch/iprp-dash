// Prepara uno screenshot per la lettura: lo riduce quanto basta e lo tiene leggibile.
const LATO = 2000;
const TIPI = ["image/png", "image/jpeg", "image/webp"];

export const immagineValida = (f) => TIPI.includes(f?.type) && f.size <= 15 * 1024 * 1024;

export async function preparaImmagine(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, LATO / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * k));
  c.height = Math.max(1, Math.round(bmp.height * k));
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  x.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  for (const q of [0.9, 0.75, 0.6]) {
    const u = c.toDataURL("image/jpeg", q);
    if (u.length < 1900000) return u;
  }
  throw new Error("Immagine troppo pesante: ritagliala sul verbale.");
}

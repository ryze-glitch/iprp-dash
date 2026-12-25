/**
 * Figura Hairline: la Questura vista dall'alto, senza tetto. Sei stanze, una per servizio: quella scelta si alza
 * e si accende. Costruita sul motore di hairline-create (kernel.js, MIT).
 */
import HL from "hairline:kernel";

const { Cam, disposer, facing, fit, mk, poly, prism, proj, put, register, rings, solid, tdone, tset, tval, tween } = HL;
const W = 48, D = 42, G = 9, GY = 24, MURO = 17, SU = 11;
// arredi: [x0, y0, x1, y1, z0, z1], coordinate dentro la stanza
const sedia = (x, y) => [[x, y, x + 5, y + 5, 0, 4], [x, y, x + 1.2, y + 5, 4, 9]];
export const ARREDI = {
  denuncia: [[14, 10, 20, 15, 0, 9], [8, 18, 38, 24, 0, 9], [12, 20, 13, 21, 9, 17], [33, 20, 34, 21, 9, 17], [12, 20, 34, 21, 16, 17.4], ...sedia(14, 30), ...sedia(27, 30)],
  armi: [[8, 4, 26, 9, 0, 14], [30, 4, 42, 9, 0, 14], [12, 22, 36, 32, 0, 8], [19, 25, 28, 30, 8, 9]],
  colloquio: [...sedia(6, 18), [15, 14, 33, 28, 0, 8], [21, 17, 27, 22, 8, 11.5], ...sedia(37, 18)],
  concorso: [[10, 3, 36, 4.4, 5, 15], ...[0, 1, 2].flatMap((r) => [0, 1, 2].flatMap((c) => sedia(9 + c * 12, 13 + r * 9)))],
  pratica: [0, 1, 2].flatMap((r) => [[8, 6 + r * 12, 38, 10 + r * 12, 0, 6], [8, 6 + r * 12, 38, 10 + r * 12, 6, 12]]),
  urp: [[6, 14, 14, 36, 0, 9], [14, 14, 40, 20, 0, 9], [20, 15.5, 25, 17, 9, 13], [31, 15.5, 36, 17, 9, 13], ...sedia(24, 28), ...sedia(33, 28)],
};
export const ORDINE = ["pratica", "armi", "concorso", "denuncia", "urp", "colloquio"];

const cam = () => {
  const C = Cam(38, 0.56, 2.08), X = 3 * W + 2 * G, Y = 2 * D + GY;
  fit(C, [[0, 0, -4], [X, 0, -4], [0, Y, -4], [X, Y, -4], [0, 0, MURO + SU], [X, 0, MURO], [0, Y, MURO]], 200, 160);
  return C;
};
const angolo = (k) => [(k % 3) * (W + G), Math.floor(k / 3) * (D + GY)];
// dove appoggiare le etichette, in percentuale del riquadro 400 × 280
export const ETICHETTE = (() => { const P = proj(cam()); return ORDINE.map((id, k) => { const [x, y] = angolo(k), p = P(x + W / 2, y + D + 9, -4); return { id, x: p[0] / 4, y: (p[1] - 20) / 2.8 }; }); })();

export function stanze(stage, svg, { scelta, onScegli }) {
  const bag = disposer(), C = cam(), P = proj(C), front = facing(C), base = mk("g", {}, svg);
  const lista = ORDINE.map((id, k) => {
    const [x, y] = angolo(k), g = mk("g", { class: "stanza" }, base);
    const pezzo = (a, r = 0.4, cls) => { const el = solid(g); if (cls) el.sil.classList.add(cls); return { el, r: rings(x + a[0], y + a[1], x + a[2], y + a[3], r, 0.5), z: [a[4], a[5]] }; };
    const pezzi = [pezzo([0, 0, W, D, -4, 0], 2, "suolo"), pezzo([0, 0, W, 1.6, 0, MURO], 0.4, "muro"), pezzo([0, 1.6, 1.6, D, 0, MURO], 0.4, "muro"), ...ARREDI[id].map((a) => pezzo(a))];
    const click = () => onScegli(id);
    g.addEventListener("click", click); bag.add(() => g.removeEventListener("click", click));
    return { id, g, pezzi, t: tween(0), ultimo: null };
  });
  const B = register(stage, (_dt, now) => {
    let ancora = false;
    for (const s of lista) {
      const su = tval(s.t, now);
      if (su !== s.ultimo) { s.ultimo = su; s.pezzi.forEach((p) => put(p.el, prism(P, front, p.r[0], p.r[1], p.z[0] + su, p.z[1] + su))); }
      if (!tdone(s.t, now)) ancora = true;
    }
    return ancora;
  });
  bag.add(B.unregister);
  const scegli = (id) => { const now = performance.now(); lista.forEach((s) => { const on = s.id === id; s.g.classList.toggle("on", on); tset(s.t, on ? SU : 0, now, 0); }); B.wake(); };
  bag.add(() => svg.replaceChildren());
  scegli(scelta);
  return { scegli, destroy: bag.dispose };
}

/**
 * Figura Hairline: la Questura. Un piano per ruolo, una finestra per grado. Il piano scelto si apre
 * e la finestra del grado si accende. Costruita sul motore di hairline-create (kernel.js, MIT).
 */
import HL from "hairline:kernel";
import { GRADI, RUOLI } from "./dati.js";

const { Cam, disposer, facing, fit, mk, open, pointer, poly, prism, proj, put, register, rings, ringAt, run, seg, solid, tdone, tset, tval, tween } = HL;
const X = 92, Y = 40, H = 19, BASE = 7, APRE = 9; // larghezza, profondità, altezza di un piano, basamento, apertura

export function palazzo(stage, svg, { scelto, onScegli }) {
  const bag = disposer(), C = Cam(24, 0.42, 2.02), front = facing(C);
  const TETTO = BASE + 5 * H + 2 * APRE;
  fit(C, [[-6, Y + 12, 0], [X + 6, Y + 12, 0], [X + 6, -4, 0], [-4, -4, TETTO + 6], [X / 2, Y / 2, TETTO + 36]], 200, 160);
  const P = proj(C), g0 = mk("g", {}, svg);

  const [r0, i0] = rings(-5, -4, X + 5, Y + 5, 3, 1.2);
  put(solid(g0), prism(P, front, r0, i0, 0, 3));
  const [r1, i1] = rings(-2, -2, X + 2, Y + 2, 2, 1);
  put(solid(g0), prism(P, front, r1, i1, 3, BASE));
  // gradini davanti al portone
  [[12, 2.4], [9, 4.8], [6, 7]].forEach(([p, z], k) => {
    const [a, b] = rings(X / 2 - 13 + k * 2, Y, X / 2 + 13 - k * 2, Y + p, 1, 0.6);
    put(solid(g0), prism(P, front, a, b, 0, z));
  });

  const [ring, inner] = rings(0, 0, X, Y, 2, 1.4);
  const piani = RUOLI.map((r, k) => {
    const g = mk("g", {}, g0), n = r.gradi.length, passo = (X - 8) / n, largo = Math.min(9, passo * 0.62);
    const s = solid(g), corn = mk("path", { class: "nf lo" }, g), lato = mk("path", { class: "nf lo" }, g);
    const fin = r.gradi.map((nome, c) => ({ i: GRADI.find((x) => x.nome === nome).i, x: 4 + passo * (c + 0.5), l: largo, el: mk("path", { class: "finestra" }, g), croce: mk("path", { class: "nf lo" }, g) }));
    return { k, z: BASE + k * H, t: tween(0), s, corn, lato, fin, ultimo: null };
  });
  const tetto = { ...solid(g0), asta: mk("path", { class: "nf" }, g0), bandiera: mk("path", { class: "sil" }, g0), colori: ["b-verde", "b-bianco", "b-rosso"].map((c) => mk("path", { class: `fo ${c}` }, g0)) };
  const [tr, ti] = rings(-2, -2, X + 2, Y + 2, 2.4, 1.6);

  const disegna = (p, su) => {
    if (p.ultimo === su) return;
    p.ultimo = su;
    const z = p.z + su;
    put(p.s, prism(P, front, ring, inner, z, z + H - 0.6));
    p.corn.setAttribute("d", open(ringAt(P, run(ring, front), z + H - 3)));
    p.lato.setAttribute("d", [10, 24].map((y) => poly([[y, 4], [y + 7, 4], [y + 7, 13], [y, 13]].map(([v, w]) => P(X, v, z + w)))).join(""));
    p.fin.forEach((f) => {
      const a = f.x - f.l / 2, b = f.x + f.l / 2, q = (x, w) => P(x, Y, z + w);
      f.el.setAttribute("d", poly([q(a, 3), q(b, 3), q(b, 14), q(a, 14)]));
      f.croce.setAttribute("d", seg(q(f.x, 3), q(f.x, 14)) + seg(q(a, 10), q(b, 10)));
    });
    if (p.k === 4) {
      const t = z + H, cx = X / 2, cy = Y / 2, w = (x, h) => P(x, cy, t + h);
      put(tetto, prism(P, front, tr, ti, t - 0.6, t + 3));
      tetto.asta.setAttribute("d", seg(w(cx, 3), w(cx, 33)));
      tetto.bandiera.setAttribute("d", poly([w(cx, 20), w(cx + 21, 20), w(cx + 21, 33), w(cx, 33)]));
      tetto.colori.forEach((el, c) => el.setAttribute("d", poly([[0, 20], [7, 20], [7, 33], [0, 33]].map(([x, h]) => w(cx + c * 7 + x, h)))));
    }
  };
  const B = register(stage, (_dt, now) => {
    let ancora = false;
    for (const p of piani) { disegna(p, tval(p.t, now)); if (!tdone(p.t, now)) ancora = true; }
    return ancora;
  });
  bag.add(B.unregister);

  let piano = -1;
  const alza = (k) => (k > piano ? 2 * APRE : k === piano ? APRE : 0);
  const scegli = (i) => {
    const now = performance.now();
    piano = GRADI[i].riga;
    piani.forEach((p) => {
      tset(p.t, alza(p.k), now, Math.abs(p.k - piano) * 45);
      p.s.sil.classList.toggle("hi", p.k === piano);
      p.fin.forEach((f) => f.el.classList.toggle("accesa", f.i === i));
    });
    B.wake();
  };
  // il bersaglio è la posa d'arrivo, non quella in movimento
  const tocca = ([u, v]) => {
    const x = 70 + (u / 400) * 260, y = 4 + (v / 320) * 312; // la pagina inquadra solo il palazzo (viewBox 70 4 260 312)
    let m = -1, d = 16;
    piani.forEach((p) => p.fin.forEach((f) => { const [a, b] = P(f.x, Y, p.z + alza(p.k) + 8.5), q = Math.hypot(a - x, (b - y) * 0.8); if (q < d) { d = q; m = f.i; } }));
    if (m >= 0) onScegli(m);
  };
  bag.add(pointer(stage, { move: () => {}, down: tocca, leave: () => {} }));
  bag.add(() => svg.replaceChildren());
  scegli(scelto);
  return { scegli, destroy: bag.dispose };
}

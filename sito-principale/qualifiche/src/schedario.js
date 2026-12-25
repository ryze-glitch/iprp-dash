/**
 * Figura Hairline: lo schedario. Una scheda per grado, in ordine; quelle che rispondono alla ricerca
 * si alzano, a partire dalla prima trovata. Costruita sul motore di hairline-create (kernel.js, MIT).
 */
import HL from "hairline:kernel";
import { GRADI } from "./dati.js";

const { Cam, disposer, facing, fillet, fit, hull, mk, open, pointer, poly, proj, register, ringAt, rrect, run, tdone, tset, tval, tween } = HL;
const N = GRADI.length, W = 62, H = 38, G = 5.4, TW = 10, TH = 6, LIFT = 19, BORDO = 17;
const X0 = -5, X1 = W + 5, Y0 = -7, Y1 = (N - 1) * G + 8;
const SX = (p) => (p[0][0] <= p[p.length - 1][0] ? p : p.slice().reverse());

export function schedario(stage, svg, { trovati, onScegli }) {
  const bag = disposer(), C = Cam(38, 0.5, 1.98), front = facing(C);
  fit(C, [[X0, Y0, 0], [X1, Y1, 0], [X1, Y0, 0], [X0, Y1, 0], [X0, Y0, H + TH + LIFT], [X1, Y0, H + TH + LIFT]], 200, 160);
  const P = proj(C), g = mk("g", {}, svg);
  const fuori = rrect(X0, Y0, X1, Y1, 5, 6), dentro = rrect(X0 + 2.4, Y0 + 2.4, X1 - 2.4, Y1 - 2.4, 2.6, 6);
  mk("path", { d: poly(hull(ringAt(P, fuori, 0).concat(ringAt(P, fuori, BORDO)))), class: "sil" }, g);
  mk("path", { d: poly(ringAt(P, dentro, BORDO)), class: "fondo" }, g);

  const schede = GRADI.map((x) => {
    const t0 = 3 + x.riga * 11.4, primo = x.col === 0, h = H + TH;
    const s = primo ? fillet([[0, 0], [W, 0], [W, H], [t0 + TW, H], [t0 + TW, h], [t0, h], [t0, H], [0, H]], [1, 1, 2.6, 1, 2, 2, 1, 2.6]) : fillet([[0, 0], [W, 0], [W, H], [0, H]], [1, 1, 2.6, 2.6]);
    const e = mk("path", { class: "scheda" }, g);
    return { i: x.i, y: x.i * G, s, e, t: tween(0), ultimo: null };
  });
  const iF = SX(ringAt(P, run(dentro, front), BORDO)), oT = SX(ringAt(P, run(fuori, front), BORDO)), oB = SX(ringAt(P, run(fuori, front), 0));
  mk("path", { d: poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), class: "fo davanti" }, g);
  mk("path", { d: open(iF), class: "nf" }, g);
  mk("path", { d: open([oT[0], ...oB, oT[oT.length - 1]]), class: "nf sil" }, g);
  mk("path", { d: open(oT), class: "nf lo" }, g);
  const m = W / 2, faccia = (r) => r.map((q) => P(q.u, Y1, q.v));
  mk("path", { d: poly(faccia(rrect(m - 10, 5, m + 10, 11, 3, 5))), class: "nf" }, g);

  const B = register(stage, (_dt, now) => {
    let ancora = false;
    for (const c of schede) {
      const z = tval(c.t, now);
      if (z !== c.ultimo) { c.ultimo = z; c.e.setAttribute("d", poly(c.s.map(([u, v]) => P(u, c.y, v + 2 + z)))); }
      if (!tdone(c.t, now)) ancora = true;
    }
    return ancora;
  });
  bag.add(B.unregister);
  const riposo = (i) => 2.5 + 2.5 * Math.sin(i * 0.55); // nessuna ricerca: un'onda leggera
  const mostra = (ids) => {
    const now = performance.now(), tutte = ids.length === N, primo = ids[0] ?? 0;
    schede.forEach((c) => {
      const su = !tutte && ids.includes(c.i);
      c.e.classList.toggle("hi", su);
      tset(c.t, tutte ? riposo(c.i) : su ? LIFT : 0, now, Math.abs(c.i - primo) * 22);
    });
    B.wake();
  };
  // bersaglio: il bordo alto a riposo, che non si muove
  const bande = schede.map((c) => [P(0, c.y, H), P(W, c.y, H)]);
  bag.add(pointer(stage, { move: () => {}, leave: () => {}, down: ([x, y]) => {
    let k = -1, d = 14;
    bande.forEach(([a, b], i) => { const t = (x - a[0]) / (b[0] - a[0]); if (t < -0.05 || t > 1.05) return; const q = Math.abs(a[1] + t * (b[1] - a[1]) + 2 - y); if (q < d) { d = q; k = i; } });
    if (k >= 0) onScegli(k);
  } }));
  bag.add(() => svg.replaceChildren());
  mostra(trovati);
  return { mostra, destroy: bag.dispose };
}

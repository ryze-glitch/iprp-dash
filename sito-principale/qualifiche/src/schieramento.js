/**
 * Figura Hairline: le 28 qualifiche in formazione, una fila per ruolo. La spallina sotto il puntatore
 * si alza e le vicine la seguono per distanza. Costruita sul motore di hairline-create (kernel.js, MIT).
 */
import HL from "hairline:kernel";
import { GRADI, RUOLI } from "./dati.js";

const { Cam, clamp, disposer, facing, fillet, fit, hull, mk, open, place, pointer, poly, prism, proj, put, reflect, register, rings, ringAt, run, seg, solid, tdone, tset, tval, tween } = HL;
const L = 12, H = 21, PX = 16.5, PY = 25, GR = 5, SU = 13, SPESSO = 2;
const X0 = -7, X1 = 6 * PX + L + 7;

// contorno semplificato dell’aquila vera (agente-spallina.png)
const AQUILA = [[-0.18, 1.42], [-0.41, 1.79], [-1.04, 1.31], [-1.11, 1.71], [-1.67, 1.54], [-2.09, 2.23], [-2.67, 1.95], [-1.66, 2.94], [-2.09, 3.63], [-1.68, 4.18], [-3.41, 5.41], [-3.9, 7.72], [-3.4, 9.32], [-2.42, 10.24], [-1.06, 7.78], [-0.98, 6.64], [-0.35, 7.98], [-0.93, 8.5], [-0.98, 9.5], [0.21, 9.58], [0.56, 9.54], [0.29, 8.74], [0.97, 6.64], [1.04, 7.78], [2.4, 10.24], [3.38, 9.32], [3.9, 6.9], [2.93, 4.82], [1.66, 4.18], [2.07, 3.63], [1.6, 2.94], [2.54, 2.06], [2.06, 2.25], [1.04, 1.3], [0.37, 1.83], [0.03, 1.2]];

const casa = (g) => {
  const n = RUOLI[g.riga].gradi.length, r = RUOLI.length - 1 - g.riga; // r 0 = in fondo
  return { x: ((7 - n) * PX) / 2 + g.col * PX, y: r * PY, z: g.riga * GR };
};

// I segni sulla faccia, in coordinate della spallina (u 0..12, v 0..21).
function segni(g) {
  const c = L / 2, out = [];
  const rombo = (u, v, a = 1.9, b = 2.6) => [[u, v - b], [u + a, v], [u, v + b], [u - a, v]];
  const penta = (u, v, R = 2.2) => Array.from({ length: 5 }, (_, i) => { const t = Math.PI / 2 + (i * 2 * Math.PI) / 5; return [u + R * Math.cos(t), v + R * Math.sin(t)]; });
  const stella = (u, v, R = 2.4) => Array.from({ length: 16 }, (_, i) => { const t = (i * Math.PI) / 8, q = i % 2 ? R * 0.72 : R; return [u + q * Math.cos(t), v + q * Math.sin(t)]; });
  const barra = (v) => [[1.8, v], [L - 1.8, v], [L - 1.8, v + 1.6], [1.8, v + 1.6]];
  const posti = { 1: [[c, 12]], 2: [[c - 2.6, 12], [c + 2.6, 12]], 3: [[c - 2.8, 14.6], [c + 2.8, 14.6], [c, 10.6]], 4: [[c, 17], [c - 2.8, 13.4], [c + 2.8, 13.4], [c, 10]] }[g.quanti] || [];
  if (g.segno === "barra") for (let i = 0; i < g.quanti; i++) out.push(barra(9.4 + i * 2.7));
  if (g.segno === "rombo") posti.forEach(([u, v]) => out.push(rombo(u, v)));
  if (g.segno === "pentagono") posti.forEach(([u, v]) => out.push(penta(u, v)));
  if (g.segno === "stella") posti.forEach(([u, v]) => out.push(stella(u, v)));
  if (g.segno) out.push(AQUILA.map(([u, v]) => [c + u, v]));
  return out;
}

export function schieramento(stage, svg, { scelto, onScegli }) {
  const bag = disposer();
  const C = Cam(45, 0.5, 1.95), front = facing(C);
  const Y0 = -8, Y1 = 4 * PY + 10;
  fit(C, [[X0, Y0, 0], [X1, Y1, 0], [X1, Y0, 0], [X0, Y1, 0], [X0 + 30, 0, 4 * GR + H + SU]], 200, 160);
  const P = proj(C), g0 = mk("g", {}, svg);

  // pedane: una per ruolo, più alta verso il fondo
  const pezzi = [];
  RUOLI.forEach((_, riga) => {
    const r = RUOLI.length - 1 - riga, y0 = r * PY - 8, y1 = r * PY + PY - 8 + (r === 4 ? 3 : 0), z = riga * GR;
    const [ring, inner] = rings(X0, y0, X1, y1, 3, 1);
    pezzi.push({ ordine: r * 10, fai: () => {
      if (r === 4) reflect(svg, g0, P, front, ring, -3, 12);
      put(solid(g0), prism(P, front, ring, inner, -3, z));
    } });
  });
  const sagoma = fillet([[0, 0], [L, 0], [L - 0.6, H], [0.6, H]], [0.6, 0.6, 1.4, 1.4]);
  const carte = GRADI.map((g) => ({ g, ...casa(g), s: segni(g), t: tween(0), ultimo: null }));
  [...carte].sort((a, b) => a.y - b.y || a.x - b.x).forEach((c) => {
    pezzi.push({ ordine: ((c.y / PY) * 10) + 1 + c.x / 1000, fai: () => {
      const g = mk("g", {}, g0);
      c.dietro = mk("path", { class: "lo" }, g);
      c.faccia = mk("path", { class: "sil" }, g);
      c.segno = mk("path", { class: c.g.segno ? "nf" : "nf dash" }, g);
    } });
  });
  pezzi.sort((a, b) => a.ordine - b.ordine).forEach((q) => q.fai());

  const disegna = (c, su) => {
    if (c.ultimo === su) return;
    c.ultimo = su;
    const w = (u, v) => P(c.x + u, c.y, c.z + v + su), d = (u, v) => P(c.x + u, c.y - SPESSO, c.z + v + su);
    c.dietro.setAttribute("d", poly(hull(sagoma.map((p) => d(...p)).concat(sagoma.map((p) => w(...p))))));
    c.faccia.setAttribute("d", poly(sagoma.map((p) => w(...p))));
    c.segno.setAttribute("d", c.g.segno ? c.s.map((l) => poly(l.map((p) => w(...p)))).join("") : seg(w(3, 10), w(L - 3, 10)));
  };
  const B = register(stage, (_dt, now) => {
    let ancora = false;
    for (const c of carte) { disegna(c, tval(c.t, now)); if (!tdone(c.t, now)) ancora = true; }
    return ancora;
  });
  bag.add(B.unregister);

  let att = -1;
  const scegli = (i) => {
    if (i === att) return;
    const now = performance.now(), a = carte[i];
    att = i;
    carte.forEach((c) => {
      const dist = Math.hypot(c.x - a.x, (c.y - a.y) * 1.2);
      tset(c.t, c === a ? SU : c.y === a.y ? 4 * clamp(1 - dist / 42, 0, 1) : 0, now, (dist / PX) * 35);
      c.faccia.classList.toggle("hi", c === a); c.segno.classList.toggle("hi", c === a);
    });
    B.wake();
  };
  // il bersaglio è la posa ferma: non si muove mai
  const centri = carte.map((c) => P(c.x + L / 2, c.y, c.z + H * 0.55));
  const tocca = ([x, y]) => {
    let m = -1, d = 26;
    centri.forEach(([a, b], i) => { const q = Math.hypot((a - x) * 1.5, b - y); if (q < d) { d = q; m = i; } });
    if (m >= 0 && m !== att) onScegli(m);
  };
  bag.add(pointer(stage, { move: tocca, down: tocca, leave: () => {} }));
  bag.add(() => svg.replaceChildren());
  scegli(scelto);
  return { scegli, destroy: bag.dispose };
}

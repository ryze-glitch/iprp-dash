/**
 * Figura Hairline: la Questura a tre piani, due uffici per piano. Il piano scelto perde la facciata, quelli sopra
 * si alzano e l'ufficio si accende. Costruita sul motore di hairline-create (kernel.js, MIT).
 */
import HL from "hairline:kernel";
import { ARREDI } from "./stanze.js";

const { Cam, disposer, facing, fit, mk, poly, prism, proj, put, register, rings, seg, solid, tdone, tset, tval, tween } = HL;
const W = 48, X = 2 * W, Y = 42, H = 19, BASE = 6, SU = 23;
export const PIANI = [["denuncia", "urp"], ["armi", "colloquio"], ["concorso", "pratica"]];
const cam = () => { const C = Cam(27, 0.47, 2); fit(C, [[-6, Y + 10, 0], [X + 6, Y + 10, 0], [X + 6, -4, 0], [-4, -4, BASE + 3 * H + SU + 4], [X / 2, Y / 2, BASE + 3 * H + SU + 26]], 200, 180); return C; };

export function piani(stage, svg, { scelta, onScegli, segni }) {
  const bag = disposer(), C = cam(), P = proj(C), front = facing(C), g0 = mk("g", {}, svg);
  const blocco = (su, a, z0, z1, r = 1, cls) => { const el = solid(su); if (cls) el.sil.classList.add(cls); const an = rings(a[0], a[1], a[2], a[3], r, r * 0.6); return { metti: (dz) => put(el, prism(P, front, an[0], an[1], z0 + dz, z1 + dz)) }; };
  blocco(g0, [-6, -5, X + 6, Y + 6], 0, 3, 3, "suolo").metti(0);
  blocco(g0, [-2, -2, X + 2, Y + 2], 3, BASE, 2).metti(0);
  [[9, 2], [6, 4]].forEach(([p, z], k) => blocco(g0, [X / 2 - 12 + k * 2, Y, X / 2 + 12 - k * 2, Y + p], 0, z, 1).metti(0));
  const lista = PIANI.map((ids, k) => {
    const g = mk("g", { class: "piano-q" }, g0), z = BASE + k * H, dentro = mk("g", { class: "dentro" }, g), fuori = mk("g", { class: "fuori" }, g);
    const uffici = ids.map((id, c) => {
      const u = mk("g", { class: "ufficio" }, dentro), x = c * W;
      const pezzi = [blocco(u, [x, 0, x + W, Y], z, z + 1, 0.5, "suolo"), blocco(u, [x, 0, x + W, 1.4], z + 1, z + H - 1, 0.3, "muro"), blocco(u, [x, 1.4, x + 1.4, Y], z + 1, z + H - 1, 0.3, "muro"), ...ARREDI[id].map((a) => blocco(u, [x + a[0], a[1], x + a[2], a[3]], z + 1 + a[4], z + 1 + a[5], 0.4))];
      const click = (e) => { e.stopPropagation(); onScegli(id); };
      u.addEventListener("click", click); bag.add(() => u.removeEventListener("click", click));
      return { id, u, pezzi };
    });
    const corpo = blocco(fuori, [0, 0, X, Y], z, z + H - 0.6, 1.6);
    const fin = ids.flatMap((id, c) => [0, 1, 2, 3].map((n) => ({ id, x: c * W + 7.5 + n * 11, el: mk("path", { class: "finestra" }, fuori), croce: mk("path", { class: "nf lo" }, fuori) })));
    const lato = [0, 1, 2].map((n) => ({ y: 6 + n * 12, el: mk("path", { class: "finestra" }, fuori) }));
    const porta = k ? null : mk("path", { class: "porta" }, fuori);
    fin.forEach((f) => { const c = () => onScegli(f.id); f.el.addEventListener("click", c); bag.add(() => f.el.removeEventListener("click", c)); });
    const c = (e) => { if (!e.target.classList.contains("finestra")) onScegli(ids[0]); }; fuori.addEventListener("click", c); bag.add(() => fuori.removeEventListener("click", c));
    return { k, z, g, uffici, corpo, fin, lato, porta, t: tween(0), ultimo: null };
  });
  const tz = BASE + 3 * H, tetto = [blocco(g0, [-2.5, -2.5, X + 2.5, Y + 2.5], tz - 0.6, tz + 3, 2), blocco(g0, [14, 10, 32, 24], tz + 3, tz + 8, 1), blocco(g0, [66, 12, 80, 26], tz + 3, tz + 7, 1)];
  const asta = mk("path", { class: "nf" }, g0), colori = ["b-verde", "b-bianco", "b-rosso"].map((c) => mk("path", { class: `fo ${c}` }, g0)), telo = mk("path", { class: "nf" }, g0);
  const disegna = (p, su) => {
    if (p.ultimo === su) return;
    p.ultimo = su; const z = p.z + su, q = (x, h) => P(x, Y, z + h);
    p.uffici.forEach((u) => u.pezzi.forEach((b) => b.metti(su))); p.corpo.metti(su);
    p.fin.forEach((f) => { if (p.porta && Math.abs(f.x + 2 - X / 2) < 9) { f.el.setAttribute("d", ""); f.croce.setAttribute("d", ""); return; } f.el.setAttribute("d", poly([q(f.x - 3.6, 3.5), q(f.x + 3.6, 3.5), q(f.x + 3.6, 14.5), q(f.x - 3.6, 14.5)])); f.croce.setAttribute("d", seg(q(f.x, 3.5), q(f.x, 14.5)) + seg(q(f.x - 3.6, 10.5), q(f.x + 3.6, 10.5))); });
    p.lato.forEach((f) => f.el.setAttribute("d", poly([[f.y, 4], [f.y + 6, 4], [f.y + 6, 14], [f.y, 14]].map(([v, w]) => P(X, v, z + w)))));
    p.porta?.setAttribute("d", poly([q(X / 2 - 6, 0), q(X / 2 + 6, 0), q(X / 2 + 6, 14), q(X / 2 - 6, 14)]));
  };
  // c'è sempre un piano aperto, quindi il tetto resta sempre alzato
  {
    { tetto.forEach((b) => b.metti(SU)); const w = (x, h) => P(X / 2 + x, Y / 2, tz + SU + h); asta.setAttribute("d", seg(w(0, 3), w(0, 25))); telo.setAttribute("d", poly([w(0, 13), w(21, 13), w(21, 25), w(0, 25)])); colori.forEach((el, c) => el.setAttribute("d", poly([w(c * 7, 13), w(c * 7 + 7, 13), w(c * 7 + 7, 25), w(c * 7, 25)]))); }
  }
  const etichette = (p) => {
    p.uffici.forEach((u, c) => { const el = segni[u.id]; if (el) { const a = P(c ? X + 1 : -1, c ? Y / 2 : Y, p.z + p.ultimo + 9); el.style.left = `${(a[0] - 66) / 2.72}%`; el.style.top = `${(a[1] - 52) / 2.58}%`; } });
  };
  const B = register(stage, (_dt, now) => { let ancora = false; for (const p of lista) { { disegna(p, tval(p.t, now)); etichette(p); } if (!tdone(p.t, now)) ancora = true; } return ancora; });
  bag.add(B.unregister);
  const scegli = (id) => { const now = performance.now(), k = PIANI.findIndex((p) => p.includes(id)); lista.forEach((p) => { tset(p.t, p.k > k ? SU : 0, now, 0); p.g.classList.toggle("aperto", p.k === k); p.uffici.forEach((u) => u.u.classList.toggle("on", u.id === id)); }); B.wake(); };
  bag.add(() => svg.replaceChildren());
  scegli(scelta);
  return { scegli, destroy: bag.dispose };
}

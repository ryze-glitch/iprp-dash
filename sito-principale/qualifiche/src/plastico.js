// Il plastico 3D della Questura, modellato guardando le foto del server.
import { AmbientLight, BoxGeometry, CanvasTexture, CapsuleGeometry, Clock, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const C = { cielo: 0xb9d5f6, prato: 0x86b879, piazza: 0xdfe5ee, strada: 0x4b5568, riga: 0xf6f8fb, muro: 0xeef1f6, muro2: 0xcfd6e2, pietra: 0x8791a3, vetro: 0x22314f, blu: 0x3f6fc4, bianco: 0xfafbfd, nero: 0x1b2130, legno: 0xc9bfb0, foglia: 0xd9772f, foglia2: 0xc2562a, luce: 0x2f6bff, caldo: 0xffd58a, pelle: 0xe0ac86, divisa: 0x1d2b52 };
export const PUNTI = {
  denuncia: { p: [0.4, 4.3, 3.2], cam: [5, 6, 20], t: [0.4, 2.6, 2] },
  colloquio: { p: [-9.5, 8.3, 4.2], cam: [-16, 11, 21], t: [-9, 4, 0] },
  armi: { p: [11, 7.3, 1.5], cam: [18, 10, 20], t: [8, 3.6, 0] },
  concorso: { p: [-12.4, 2.9, 9.6], cam: [-19, 6, 22], t: [-12, 1, 9] },
  urp: { p: [13.2, 4.2, 8.4], cam: [21, 7, 21], t: [13, 1.6, 8] },
};
const CASA = { cam: [25, 21, 35], t: [0, 1.6, 2.4] };

export function plastico(tela, etichette, { fermo }) {
  const r = new WebGLRenderer({ canvas: tela, antialias: true, alpha: true });
  r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap; r.outputColorSpace = SRGBColorSpace;
  const s = new Scene(), cam = new PerspectiveCamera(27, 1, 1, 160);
  const m = {}, mat = (c, o = {}) => (m[c + JSON.stringify(o)] ??= new MeshStandardMaterial({ color: c, roughness: 0.75, ...o }));
  const metti = (g, c, x, y, z, su = s, o) => { const k = new Mesh(g, c.isMaterial ? c : mat(c, o)); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; su.add(k); return k; };
  const box = (w, h, d, c, x, y, z, su, o) => metti(new BoxGeometry(w, h, d), c, x, y, z, su, o);
  const tondo = (w, h, d, ra, c, x, y, z, su, o) => metti(new RoundedBoxGeometry(w, h, d, 3, ra), c, x, y, z, su, o);
  const scritta = (t, w, h, colore, corsivo) => { const c = document.createElement("canvas"); c.width = 512; c.height = Math.round((512 * h) / w); const x = c.getContext("2d"); x.fillStyle = colore; x.textAlign = "center"; x.textBaseline = "middle"; x.font = `${corsivo ? "italic " : ""}900 ${c.height * 0.86}px Archivo, Arial, sans-serif`; x.fillText(t, 256, c.height / 2, 500); const e = new CanvasTexture(c); e.colorSpace = SRGBColorSpace; e.anisotropy = 4; return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: e, transparent: true })); };

  s.add(new HemisphereLight(0xeaf3ff, 0xa9b48f, 1.7), new AmbientLight(0xffffff, 0.35));
  const sole = new DirectionalLight(0xfff1dc, 2.7); sole.position.set(16, 26, 18); sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048); sole.shadow.radius = 5; sole.shadow.normalBias = 0.05;
  Object.assign(sole.shadow.camera, { left: -26, right: 26, top: 24, bottom: -24, near: 1, far: 80 }); s.add(sole);

  // base, prato, piazzale, strada
  tondo(40, 1.6, 31, 0.8, C.bianco, 0, -0.95, 1.5);
  tondo(38.6, 0.4, 29.6, 0.2, C.prato, 0, -0.1, 1.5);
  box(24, 0.1, 9.2, C.piazza, 2.6, 0.1, 7.3);
  box(38.6, 0.12, 4.4, C.strada, 0, 0.13, 13.6);
  for (let x = -18; x < 19; x += 3) box(1.4, 0.02, 0.16, C.riga, x, 0.2, 13.6).castShadow = false;
  box(17.2, 0.06, 5, C.strada, 2.6, 0.18, 8.6);
  for (let i = 0; i < 6; i++) box(0.12, 0.02, 4.4, C.riga, -4.4 + i * 2.8, 0.22, 8.5).castShadow = false;
  box(2.8, 0.08, 1.2, C.strada, 2.6, 0.2, 11.5);

  // Questura: due ali e l'ingresso arretrato
  const ala = (x, w, h, piani) => {
    box(w, h, 8, C.muro, x, h / 2 + 0.1, -0.4);
    box(w + 0.1, 1.3, 8.1, C.pietra, x, 0.75, -0.4);
    tondo(w + 1, 0.55, 9, 0.12, C.bianco, x, h + 0.3, -0.4);
    for (let p = 0; p < piani; p++) { const y = 2.9 + p * 2.35; box(w - 0.7, 1.55, 8.16, C.vetro, x, y, -0.4, s, { roughness: 0.18, metalness: 0.35 }); box(w + 0.16, 1.4, 6.9, C.vetro, x, y, -0.4, s, { roughness: 0.18, metalness: 0.35 }); const n = Math.round(w / 1.25); for (let i = 1; i < n; i++) box(0.09, 1.55, 8.24, C.muro2, x - w / 2 + (i * w) / n, y, -0.4); }
  };
  ala(-9, 12.6, 7.1, 2); ala(8.4, 9.4, 6.5, 2);
  box(5, 6.2, 6, C.muro2, 0.4, 3.2, -1.2); tondo(5.2, 0.4, 7.2, 0.1, C.bianco, 0.4, 6.5, -0.8);
  box(3.6, 1.5, 6.1, C.vetro, 0.4, 5.1, -1.2, s, { roughness: 0.18, metalness: 0.35 });
  box(3.4, 2.5, 6.1, C.caldo, 0.4, 1.7, -1.18, s, { emissive: C.caldo, emissiveIntensity: 0.55 });
  for (let i = 0; i < 5; i++) box(0.1, 2.5, 6.2, C.nero, -1.3 + i * 0.85, 1.7, -1.16);
  tondo(4.8, 0.95, 1.6, 0.1, C.bianco, 0.4, 3.55, 2.2);
  const q = scritta("QUESTURA", 3.8, 0.6, "#22314f"); q.position.set(0.4, 3.56, 3.02); s.add(q);
  for (let i = 0; i < 3; i++) box(5 + i * 0.8, 0.22, 1.2 + i * 0.5, C.muro2, 0.4, 0.62 - i * 0.2, 2.4 + i * 0.35);
  const bandiere = [[0x2447b5], [0x1f8a4c, 0xfafbfd, 0xcf2b2f], [0xfafbfd]].map((colori, i) => { const g = new Group(); g.position.set(-1.1 + i * 1.5, 3.9, 3); metti(new CylinderGeometry(0.04, 0.04, 3, 8), C.pietra, 0, 1.5, 0, g); const w = 1.05 / colori.length, v = new Group(); v.position.y = 2.6; colori.forEach((c, k) => { const f = metti(new PlaneGeometry(w, 0.7), new MeshStandardMaterial({ color: c, side: DoubleSide, roughness: 0.9 }), w / 2 + k * w, 0, 0, v); f.receiveShadow = false; }); g.add(v); s.add(g); return v; });
  tondo(2.4, 0.9, 1.6, 0.1, C.muro2, -11, 8.1, -1.5); tondo(1.6, 0.7, 1.6, 0.1, C.muro2, 9.6, 7.3, -1.8);

  // alberi d'autunno
  const albero = (x, z, k) => { const g = new Group(); g.position.set(x, 0.1, z); g.scale.setScalar(k); metti(new CylinderGeometry(0.17, 0.28, 2.6, 8), C.legno, 0, 1.3, 0, g); [[0, 3.6, 0, 1.55], [1, 3.2, 0.3, 1.05], [-0.95, 3.25, -0.2, 1.1], [0.1, 3.1, 0.95, 1], [0.2, 4.4, -0.3, 1]].forEach(([a, b, c, d], i) => metti(new IcosahedronGeometry(d, 1), i % 2 ? C.foglia2 : C.foglia, a, b, c, g, { flatShading: true })); s.add(g); };
  albero(16.4, 3.4, 1.35); albero(-17, 4.2, 1.1); albero(-16.6, -7.6, 1.2); albero(16.8, -8.4, 1.05); albero(-6.6, 6.6, 0.85); albero(17, 11, 0.7);

  // volanti
  const lampi = [];
  const auto = (x, z, giro) => {
    const g = new Group(); g.position.set(x, 0.22, z); g.rotation.y = giro;
    tondo(4, 0.78, 1.7, 0.24, C.blu, 0, 0.72, 0, g, { roughness: 0.35 }); tondo(3.9, 0.3, 1.74, 0.12, C.bianco, 0, 1, 0, g, { roughness: 0.35 });
    tondo(2.2, 0.74, 1.5, 0.28, C.vetro, -0.15, 1.4, 0, g, { roughness: 0.15, metalness: 0.3 }); tondo(1.6, 0.14, 1.36, 0.06, C.bianco, -0.15, 1.76, 0, g);
    const l = new MeshStandardMaterial({ color: C.luce, emissive: C.luce, emissiveIntensity: 0.7 }); tondo(0.3, 0.17, 1.06, 0.06, l, -0.15, 1.9, 0, g); lampi.push(l);
    [[1.2, 0.8], [1.2, -0.8], [-1.2, 0.8], [-1.2, -0.8]].forEach(([a, b]) => { const w = metti(new CylinderGeometry(0.38, 0.38, 0.26, 18), C.nero, a, 0.38, b, g); w.rotation.x = Math.PI / 2; });
    [1, -1].forEach((v) => { const t = scritta("POLIZIA", 1.75, 0.34, "#fafbfd", true); t.position.set(-0.1, 0.6, v * 0.862); if (v < 0) t.rotation.y = Math.PI; g.add(t); box(0.06, 0.16, 0.36, C.caldo, 2, 0.72, v * 0.5, g, { emissive: C.caldo, emissiveIntensity: 0.6 }); });
    s.add(g); return g;
  };
  [[-3, 1], [2.6, 1], [5.4, -1]].forEach(([x, v]) => auto(x, 8.4, (v * Math.PI) / 2));
  const ronda = auto(-6, 14.6, 0);

  // agenti schierati sul prato, chiosco URP
  for (let i = 0; i < 6; i++) { const g = new Group(); g.position.set(-15.2 + (i % 3) * 1.9, 0.1, 8.6 + Math.floor(i / 3) * 1.6); metti(new CapsuleGeometry(0.3, 0.72, 4, 12), C.divisa, 0, 0.72, 0, g); metti(new CylinderGeometry(0.315, 0.315, 0.09, 18), C.bianco, 0, 0.72, 0, g); metti(new SphereGeometry(0.24, 16, 12), C.pelle, 0, 1.5, 0, g); metti(new CylinderGeometry(0.31, 0.26, 0.17, 16), C.divisa, 0, 1.71, 0, g); s.add(g); }
  tondo(3.2, 2.2, 2.4, 0.16, C.bianco, 13.2, 1.2, 8.4); box(2.4, 0.95, 2.5, C.vetro, 13.2, 1.55, 8.4, s, { roughness: 0.18 }); tondo(3.8, 0.28, 3, 0.1, C.blu, 13.2, 2.45, 8.4); const u = scritta("URP", 1.3, 0.5, "#2f569f"); u.position.set(13.2, 0.72, 9.62); s.add(u);

  const ctl = new OrbitControls(cam, tela); Object.assign(ctl, { enableZoom: false, enablePan: false, enableDamping: true, dampingFactor: 0.06, minPolarAngle: 0.6, maxPolarAngle: 1.4, rotateSpeed: 0.6 }); tela.style.touchAction = "pan-y";
  let lontano = 1; const verso = { c: new Vector3(...CASA.cam), t: new Vector3(...CASA.t) }; let volo = 0; const da = { c: new Vector3(), t: new Vector3() };
  const punta = (id) => { const k = PUNTI[id] || CASA; verso.t.set(...k.t); verso.c.set(...k.cam).sub(verso.t).multiplyScalar(id ? Math.max(1, lontano * 0.78) : lontano).add(verso.t); da.c.copy(cam.position); da.t.copy(ctl.target); volo = fermo ? 1 : 0.0001; if (fermo) { cam.position.copy(verso.c); ctl.target.copy(verso.t); volo = 0; } };
  let scelto = null; const mezzo = {};
  const misura = () => { const w = tela.clientWidth, h = tela.clientHeight; if (!w || !h) return; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(w, h, false); cam.aspect = w / h; const largo = innerWidth > 900; lontano = largo ? Math.max(w > 1600 ? 1.62 : 1.46, 2.5 / cam.aspect) : Math.max(1, 1.62 / cam.aspect); if (largo) cam.setViewOffset(w, h, -w * 0.215, h * 0.02, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); for (const [k, el] of Object.entries(etichette)) if (el) mezzo[k] = el.offsetWidth / 2 + 8; punta(scelto); if (volo) { cam.position.copy(verso.c); ctl.target.copy(verso.t); volo = 0; } };
  const ro = new ResizeObserver(misura); ro.observe(tela); misura();
  const v = new Vector3(), ora = new Clock(); let visibile = true, id = 0, tempo = 0, sirene = false;
  const giro = () => {
    id = requestAnimationFrame(giro); const dt = Math.min(ora.getDelta(), 0.05); if (!visibile) return; if (!fermo) tempo += dt;
    if (volo) { volo = Math.min(1, volo + dt / 1.1); const e = 1 - (1 - volo) ** 4; cam.position.lerpVectors(da.c, verso.c, e); ctl.target.lerpVectors(da.t, verso.t, e); if (volo === 1) volo = 0; }
    ctl.update();
    ronda.position.x = ((tempo * 3 + 10) % 34) - 17; ronda.scale.setScalar(Math.min(1, Math.max(0.001, (17 - Math.abs(ronda.position.x)) / 1.2)));
    bandiere.forEach((b, i) => { b.rotation.y = Math.sin(tempo * 1.6 + i) * 0.28; });
    lampi.forEach((l, i) => { l.emissiveIntensity = sirene ? 0.4 + 3.4 * Math.max(0, Math.sin(tempo * 7 + i * 1.7)) : 0.7; });
    r.render(s, cam);
    const w = tela.clientWidth, h = tela.clientHeight;
    for (const [k, el] of Object.entries(etichette)) if (el) { v.set(...PUNTI[k].p).project(cam); el.style.transform = `translate(${Math.min(w - mezzo[k], Math.max(mezzo[k], ((v.x + 1) / 2) * w))}px, ${((1 - v.y) / 2) * h}px) translate(-50%, -100%)`; }
  };
  const io = new IntersectionObserver(([e]) => { visibile = e.isIntersecting; }); io.observe(tela); giro();
  return { vai: (k) => { scelto = k; punta(k); }, sirene: (x) => { sirene = x && !fermo; lampi.forEach((l) => { if (fermo) l.emissiveIntensity = x ? 3 : 0.7; }); }, chiudi: () => { cancelAnimationFrame(id); ro.disconnect(); io.disconnect(); ctl.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); r.dispose(); } };
}

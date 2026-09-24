// Emblema della Repubblica Italiana, ridisegnato in forma semplificata:
// ruota dentata, stella bianca bordata di rosso, ramo d'ulivo a sinistra,
// ramo di quercia a destra, nastro rosso con la scritta.
const OLIVE = "#2e8b3d";
const OLIVE_DARK = "#1f6b2c";
const OAK = "#3f9b3a";
const STEM = "#6b3f1f";
const RED = "#e0162b";

function starPath(cx, cy, R, r) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r : R;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

function gearPath(cx, cy, rOut, rIn, teeth) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = step * i - Math.PI / 2;
    const t = step * 0.22;
    [
      [rIn, a - step / 2 + t * 0.6],
      [rOut, a - t],
      [rOut, a + t],
      [rIn, a + step / 2 - t * 0.6],
    ].forEach(([r, ang]) => pts.push(`${(cx + r * Math.cos(ang)).toFixed(2)},${(cy + r * Math.sin(ang)).toFixed(2)}`));
  }
  return `M${pts.join("L")}Z`;
}

// Punti lungo una curva quadratica, con la direzione in ogni punto.
function along(p0, p1, p2, n) {
  return Array.from({ length: n }, (_, i) => {
    const t = 0.08 + (i / (n - 1)) * 0.88;
    const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0];
    const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1];
    const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    return { x, y, ang: (Math.atan2(dy, dx) * 180) / Math.PI };
  });
}

function Branch({ side }) {
  const left = side === "left";
  const p0 = left ? [98, 192] : [102, 192];
  const p1 = left ? [-6, 150] : [206, 150];
  const p2 = left ? [58, 8] : [142, 8];
  const pts = along(p0, p1, p2, 12);
  return (
    <g>
      <path d={`M${p0}Q${p1} ${p2}`} fill="none" stroke={STEM} strokeWidth="4.5" strokeLinecap="round" />
      {pts.map((p, i) => {
        const out = left ? -1 : 1;
        return [1, -1].map((s) => {
          const rot = p.ang + (left ? 180 : 0) + s * (s > 0 ? 42 : 30) * out;
          return left ? (
            <ellipse
              key={`${i}${s}`}
              cx={p.x}
              cy={p.y}
              rx={s > 0 ? 15 : 10}
              ry={s > 0 ? 5.2 : 3.8}
              fill={s > 0 ? OLIVE : OLIVE_DARK}
              transform={`rotate(${rot} ${p.x} ${p.y}) translate(${s * (s > 0 ? 11 : 7)} 0)`}
            />
          ) : (
            <path
              key={`${i}${s}`}
              d="M0,0 q5,-7 11,-5 q-1,4 4,5 q-3,3 1,6 q-6,1 -5,5 q-6,-2 -11,-11z"
              fill={s > 0 ? OAK : OLIVE_DARK}
              transform={`translate(${p.x} ${p.y}) rotate(${rot + (s > 0 ? -10 : 190)}) scale(${s > 0 ? 1.45 : 0.95})`}
            />
          );
        });
      })}
    </g>
  );
}

export default function Emblem({ size = 96, className = "" }) {
  return (
    <svg className={className} width={size} height={size * 1.14} viewBox="0 0 200 228" role="img" aria-label="Emblema della Repubblica Italiana">
      <path d={gearPath(100, 98, 70, 58, 12)} fill="#c9ccd1" />
      <circle cx="100" cy="98" r="46" fill="#dfe2e6" />
      <path d={starPath(100, 100, 44, 18)} fill="#ffffff" stroke={RED} strokeWidth="3.2" strokeLinejoin="round" />
      <Branch side="left" />
      <Branch side="right" />
      <path d="M6,180 Q100,212 194,180 L198,204 Q100,238 2,204 Z" fill={RED} />
      <path id="emblem-ribbon" d="M8,197 Q100,229 192,197" fill="none" />
      <text fontFamily="Georgia, 'Times New Roman', serif" fontSize="13" fontWeight="700" fill="#fff" letterSpacing="0.3">
        <textPath href="#emblem-ribbon" startOffset="50%" textAnchor="middle">
          REPVBBLICA ITALIANA
        </textPath>
      </text>
    </svg>
  );
}

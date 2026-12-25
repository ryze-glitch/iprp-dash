import svg from "insegne:";
import misure from "../insegne/misure.json";

// Insegna da sola, senza fondo. `h` è l'altezza della spallina intera: così restano tutte in scala tra loro.
export function Insegna({ g, h = 200 }) {
  if (!g.segno) return null;
  const [w, a] = misure[g.id], k = h / 447;
  return <img className="ins" src={svg[g.id]} width={Math.round(w * k)} height={Math.round(a * k)} alt="" draggable="false" />;
}

// Spallina intera: l'insegna sta nel punto esatto in cui è cucita. Tratteggiata se il grado non ne ha.
export function Spallina({ g, className = "" }) {
  if (!g.segno) return <span className={`spallina vuota ${className}`} aria-hidden="true" />;
  const [w, a, x, y] = misure[g.id], q = (v, t) => `${((v / t) * 100).toFixed(2)}%`;
  return (
    <span className={`spallina ${className}`}>
      <img key={g.id} className="ins" src={svg[g.id]} width={w} height={a} alt="" draggable="false" style={{ left: q(x, 240), top: q(y, 447), width: q(w, 240) }} />
    </span>
  );
}

const punti = (n, R, rot = -90) => Array.from({ length: n }, (_, i) => { const a = ((rot + (i * 360) / n) * Math.PI) / 180; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; });
const p = (l) => l.map((q) => q.map((v) => v.toFixed(1)).join(",")).join(" ");
const quad = (rot) => p(punti(4, 48, rot));

// Il segno di ogni ruolo, disegnato grande.
export function Segno({ tipo, className }) {
  const f = "var(--taglio)";
  if (tipo === "aquila") return <span className={`${className} aquila`} style={{ maskImage: `url(${svg.agente})` }} aria-hidden="true" />;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      {tipo === "barra" && [14, 42, 70].map((y) => <rect key={y} x="0" y={y} width="100" height="17" fill="currentColor" />)}
      {tipo === "rombo" && <><polygon points="50,0 87,50 50,100 13,50" fill="currentColor" /><path d="M50 3V97M16 50H84" stroke={f} strokeWidth=".7" /></>}
      {tipo === "pentagono" && <><polygon points={p(punti(5, 50))} fill="currentColor" /><path d={punti(5, 48).map(([x, y]) => `M50 50L${x.toFixed(1)} ${y.toFixed(1)}`).join("")} stroke={f} strokeWidth=".7" /></>}
      {tipo === "stella" && <><polygon points={quad(0)} fill="currentColor" /><polygon points={quad(45)} fill="currentColor" /><path d={punti(8, 40, 0).map(([x, y]) => `M50 50L${x.toFixed(1)} ${y.toFixed(1)}`).join("")} stroke={f} strokeWidth=".7" /><polygon points={p(punti(8, 1).flatMap((_, i) => [punti(4, 26, i * 90)[0], punti(4, 8, i * 90 + 45)[0]]).slice(0, 8))} fill="none" stroke={f} strokeWidth=".7" /></>}
    </svg>
  );
}

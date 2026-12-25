import { useEffect, useRef, useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import { CON_INSEGNA, GRADI, RUOLI } from "./dati.js";
import { Insegna, Spallina } from "./insegne.jsx";
import { Concorso } from "./Comune.jsx";
import { Dopo, Prova, Tutti, useLettura } from "./Riconosci.jsx";

function Freccia({ verso, ...p }) {
  return <button type="button" className="freccia" {...p}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={verso < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg></button>;
}

// Variante A: tutta la schermata è la stoffa della spallina, l'insegna la riempie.
export function Gigante() {
  const { g, domande } = useLettura("primo-dirigente");
  return (
    <div className="p-gigante">
      <div className="strumento-tela">
        <div className="tela contenitore">
          <div className="domande">
            <h1>Che grado è? Scegli quello che vedi.</h1>
            <div aria-live="polite"><h2>{g.nome}</h2></div>
            <p className="detto">{g.testo || `Ruolo: ${g.ruolo}.`}</p>
            {domande}
          </div>
          <div className="enorme" key={g.id}><Insegna g={g} h={900} /></div>
        </div>
      </div>
      <Prova />
      <Tutti />
      <Concorso titolo="La prossima spallina può essere la tua">Si entra con il bando, poi formazione sul campo e giuramento.</Concorso>
    </div>
  );
}

// Variante B: due spalline a confronto. Il lato che comanda si accende d'oro.
function Lato({ n, i, cambia, vince }) {
  const g = CON_INSEGNA[i];
  return (
    <div className="lato" data-vince={vince}>
      <Spallina g={g} className="grossa" />
      <div className="comandi">
        <Freccia verso={-1} aria-label={`Grado più basso, ${n} spallina`} disabled={i === 0} onClick={() => cambia(i - 1)} />
        <select aria-label={`Grado della ${n} spallina`} value={i} onChange={(e) => cambia(+e.target.value)}>
          {RUOLI.map((r) => <optgroup key={r.key} label={r.nome}>{CON_INSEGNA.map((x, k) => x.ruolo === r.nome && <option key={x.id} value={k}>{x.nome}</option>)}</optgroup>)}
        </select>
        <Freccia verso={1} aria-label={`Grado più alto, ${n} spallina`} disabled={i === CON_INSEGNA.length - 1} onClick={() => cambia(i + 1)} />
      </div>
    </div>
  );
}
export function Confronto() {
  const da = (id) => CON_INSEGNA.findIndex((g) => g.id === id);
  const [a, setA] = useState(() => da("ispettore"));
  const [b, setB] = useState(() => da("commissario"));
  const d = Math.abs(a - b);
  return (
    <div className="p-confronto">
      <div className="duello">
        <header>
          <h1>Chi comanda tra i due?</h1>
          <p className="verdetto" aria-live="polite">{d === 0 ? "Hanno lo stesso grado." : <><b>{CON_INSEGNA[Math.max(a, b)].nome}</b>, {d === 1 ? "un grado" : `${d} gradi`} più in alto.</>}</p>
        </header>
        <Lato n="prima" i={a} cambia={setA} vince={a > b} />
        <Lato n="seconda" i={b} cambia={setB} vince={b > a} />
      </div>
      <Prova />
      <Tutti />
      <Concorso titolo="La prossima spallina può essere la tua">Si entra con il bando, poi formazione sul campo e giuramento.</Concorso>
    </div>
  );
}

// Variante C: le 28 spalline in un nastro da scorrere, quella al centro parla.
const INIZIO = GRADI.findIndex((g) => g.nome === "Ispettore");
export function Fila() {
  const [i, setI] = useState(INIZIO);
  const nastro = useRef(null);
  const vai = (k, comportamento) => {
    const n = nastro.current, li = n.children[Math.max(0, Math.min(GRADI.length - 1, k))];
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    n.scrollTo({ left: li.offsetLeft - n.offsetLeft + li.offsetWidth / 2 - n.clientWidth / 2, behavior: comportamento || (calmo ? "instant" : "smooth") });
  };
  useEffect(() => vai(i, "instant"), []);
  const scorre = () => {
    const n = nastro.current, c = n.scrollLeft + n.clientWidth / 2;
    let m = 0, d = Infinity;
    [...n.children].forEach((li, k) => { const q = Math.abs(li.offsetLeft - n.offsetLeft + li.offsetWidth / 2 - c); if (q < d) { d = q; m = k; } });
    setI(m);
  };
  const g = GRADI[i];
  return (
    <div className="p-fila">
      <div className="sfilata">
        <div className="alto contenitore">
          <h1>Trova il tuo grado</h1>
          <div className="scelta">
            <ToggleButtonGroup label="Vai al ruolo" value={g.ruolo} onChange={(v) => v && vai(GRADI.findIndex((x) => x.ruolo === v))} size="lg">
              {RUOLI.map((r) => <ToggleButton key={r.key} value={r.nome} label={r.nome} />)}
            </ToggleButtonGroup>
          </div>
        </div>
        <ol className="nastro" ref={nastro} data-inizio={INIZIO} onScroll={scorre}>
          {GRADI.map((x) => <li key={x.id} data-on={x.i === i}><button type="button" tabIndex={x.i === i ? 0 : -1} aria-label={x.nome} aria-current={x.i === i ? "true" : undefined} onClick={() => vai(x.i)}><Spallina g={x} className="grossa" /></button></li>)}
        </ol>
        <div className="basso contenitore">
          <Freccia verso={-1} aria-label="Grado precedente" disabled={i === 0} onClick={() => vai(i - 1)} />
          <div aria-live="polite"><h2>{g.nome}</h2><p>{g.testo || (g.segno ? `Ruolo: ${g.ruolo}.` : "Non ha ancora un’insegna.")}</p><Dopo g={g} /></div>
          <Freccia verso={1} aria-label="Grado successivo" disabled={i === GRADI.length - 1} onClick={() => vai(i + 1)} />
        </div>
      </div>
      <Prova />
      <Tutti />
      <Concorso titolo="La prossima spallina può essere la tua">Si entra con il bando, poi formazione sul campo e giuramento.</Concorso>
    </div>
  );
}

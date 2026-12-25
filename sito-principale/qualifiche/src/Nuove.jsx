import { useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import HL from "hairline:kernel";
import { palazzo } from "./palazzo.js";
import { GRADI, RUOLI } from "./dati.js";
import { Insegna, Spallina } from "./insegne.jsx";

const ULTIMO = GRADI.length - 1;
export const trova = (id) => GRADI.findIndex((g) => g.id === id);
export const limita = (v, a, b) => Math.max(a, Math.min(b, v));
export const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const detto = (g) => g.testo || (g.segno ? `Ruolo: ${g.ruolo}.` : `Ruolo: ${g.ruolo}. Non ha ancora un’insegna.`);

export function Freccia({ verso, ...p }) {
  return <button type="button" className="tasto" {...p}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={verso < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} /></svg></button>;
}
export function Bando({ titolo, children }) {
  return <section className="bando"><div className="contenitore"><h2>{titolo}</h2><div><p>{children}</p><Button label="Vai al concorso" variant="primary" size="lg" href="/concorso" /></div></div></section>;
}

// 1. L'arco: le 28 spalline a raggiera, da girare. Gesto ripreso da "Rotary Dial" (GooseUI, 21st.dev).
const PASSO = 12;
export function Arco() {
  const [pos, setPos] = useState(() => trova("ispettore"));
  const [tira, setTira] = useState(false);
  const presa = useRef(null), ruota = useRef(null);
  const i = Math.round(pos), g = GRADI[i];
  const vai = (k) => setPos(limita(k, 0, ULTIMO));
  const giu = (e) => { if (e.button) return; presa.current = { x: e.clientX, pos, id: e.pointerId, mosso: false }; };
  const muovi = (e) => {
    const p = presa.current;
    if (!p) return;
    const dx = e.clientX - p.x;
    if (!p.mosso) { if (Math.abs(dx) < 6) return; p.mosso = true; e.currentTarget.setPointerCapture(p.id); setTira(true); }
    setPos(limita(p.pos - dx / (ruota.current.offsetWidth * 0.125), 0, ULTIMO));
  };
  const su = () => { const p = presa.current; presa.current = null; if (p?.mosso) { setTira(false); setPos((v) => Math.round(v)); } };
  const tasti = (e) => {
    const k = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: ULTIMO }[e.key];
    if (k === undefined) return;
    e.preventDefault(); vai(k);
    ruota.current.children[limita(k, 0, ULTIMO)].firstChild.focus({ preventScroll: true });
  };
  return (
    <div className="p-arco">
      <section className="arco" data-tira={tira} onPointerDown={giu} onPointerMove={muovi} onPointerUp={su} onPointerCancel={su}>
        <ol className="ruota" ref={ruota} style={{ transform: `rotate(${-pos * PASSO}deg)` }} onKeyDown={tasti} aria-label="Le spalline, dal primo grado all’ultimo">
          {GRADI.map((x) => (
            <li key={x.id} data-on={x.i === i} style={{ transform: `rotate(${x.i * PASSO + Math.sign(x.i - i) * 3.4}deg)` }}>
              <button type="button" tabIndex={x.i === i ? 0 : -1} aria-label={x.nome} aria-current={x.i === i ? "true" : undefined} onClick={() => !tira && vai(x.i)}><Spallina g={x} className="grossa" /></button>
            </li>
          ))}
        </ol>
        <div className="centro">
          <h1>Gira l’arco e trova il grado</h1>
          <div aria-live="polite"><h2>{g.nome}</h2><p>{detto(g)}</p></div>
          <div className="giri" onPointerDown={(e) => e.stopPropagation()}>
            <Freccia verso={-1} aria-label="Grado più basso" disabled={i === 0} onClick={() => vai(i - 1)} />
            <Freccia verso={1} aria-label="Grado più alto" disabled={i === ULTIMO} onClick={() => vai(i + 1)} />
          </div>
          <div className="ruoli" onPointerDown={(e) => e.stopPropagation()}>
            <ToggleButtonGroup label="Vai al ruolo" value={g.ruolo} onChange={(v) => v && vai(GRADI.findIndex((x) => x.ruolo === v))} size="lg">
              {RUOLI.map((r) => <ToggleButton key={r.key} value={r.nome} label={r.nome} />)}
            </ToggleButtonGroup>
          </div>
        </div>
      </section>
      <section className="nomi contenitore">
        <h2>I cinque ruoli</h2>
        {RUOLI.map((r) => (
          <div className="riga" key={r.key}><h3>{r.nome}</h3>
            <ul>{r.gradi.map((n) => { const x = GRADI.find((y) => y.nome === n); return <li key={n}><button type="button" onClick={() => { vai(x.i); scrollTo({ top: 0, behavior: calmo() ? "instant" : "smooth" }); }}>{n}</button></li>; })}</ul></div>
        ))}
      </section>
      <Bando titolo="Si parte dal concorso">Superi il bando, fai la formazione sul campo e presti giuramento.</Bando>
    </div>
  );
}

// 2. La salita: scorri la pagina e sali di grado. I nomi vicini si leggono come in "Arc Picker" (beUI, 21st.dev).
export function Salita() {
  const [i, setI] = useState(0);
  const pista = useRef(null);
  const passo = () => (pista.current.offsetHeight - innerHeight) / ULTIMO;
  useEffect(() => {
    let id = 0;
    const leggi = () => { id = 0; setI(limita(Math.round(-pista.current.getBoundingClientRect().top / passo()), 0, ULTIMO)); };
    const h = () => { id ||= requestAnimationFrame(leggi); };
    addEventListener("scroll", h, { passive: true }); addEventListener("resize", h); leggi();
    return () => { removeEventListener("scroll", h); removeEventListener("resize", h); cancelAnimationFrame(id); };
  }, []);
  const vai = (k) => scrollTo({ top: pista.current.getBoundingClientRect().top + scrollY + k * passo(), behavior: calmo() || Math.abs(k - i) > 3 ? "instant" : "smooth" });
  const g = GRADI[i], nome = (x) => <li key={x.id}><button type="button" onClick={() => vai(x.i)}>{x.nome}</button></li>;
  return (
    <div className="p-salita">
      <section className="cima contenitore">
        <div><h1>Ventotto gradi da salire</h1><p>Scorri: ogni passo è un grado, dall’allievo al dirigente generale.</p><Button label="Comincia a salire" variant="primary" size="lg" onClick={() => vai(2)} /></div>
        <Insegna g={GRADI[ULTIMO]} h={1000} />
      </section>
      <section className="pista" ref={pista} aria-label="I gradi, uno per volta">
        <div className="tappa">
          <div className="contenitore">
            <div className="colonna">
              <ol className="sopra" aria-label="Gradi più alti">{GRADI.slice(i + 1, i + 4).reverse().map(nome)}</ol>
              <div className="adesso" aria-live="polite" key={g.id}><h2>{g.nome}</h2><p>{detto(g)}</p></div>
              <ol className="sotto" aria-label="Gradi più bassi">{GRADI.slice(Math.max(0, i - 3), i).reverse().map(nome)}</ol>
            </div>
            <div className="mostra" key={"m" + g.id}>{g.segno ? <Insegna g={g} h={1000} /> : <Spallina g={g} />}</div>
            <nav className="scala" aria-label="Vai al ruolo">
              {[...RUOLI].reverse().map((r) => (
                <button key={r.key} type="button" style={{ flexGrow: r.gradi.length }} aria-current={g.ruolo === r.nome ? "true" : undefined} onClick={() => vai(GRADI.findIndex((x) => x.ruolo === r.nome))}>
                  <span>{r.nome}</span><i aria-hidden="true">{[...r.gradi].reverse().map((n) => <b key={n} data-fatto={GRADI.find((x) => x.nome === n).i <= i} />)}</i>
                </button>
              ))}
            </nav>
          </div>
        </div>
      </section>
      <Bando titolo="Il primo passo è il concorso">Superi il bando, fai la formazione sul campo e presti giuramento.</Bando>
    </div>
  );
}

// 3. La Questura: figura Hairline fatta per questa pagina. Un piano per ruolo, una finestra per grado.
function Figura({ i, scegli }) {
  const palco = useRef(null), fig = useRef(null), svg = useRef(null);
  useEffect(() => {
    HL.inject(document);
    fig.current = palazzo(palco.current, svg.current, { scelto: i, onScegli: scegli });
    return () => fig.current.destroy();
  }, []);
  useEffect(() => fig.current?.scegli(i), [i]);
  return <div className="palazzo" ref={palco} data-hairline="questura" data-theme="light" role="img" aria-label="La Questura disegnata a linee: cinque piani, uno per ruolo, con una finestra per ogni grado. Gli stessi gradi sono nell’elenco accanto."><svg ref={svg} viewBox="70 4 260 312" aria-hidden="true" /></div>;
}
function Scelta({ nome, valore, cambia }) {
  return <label className="menu"><span>{nome}</span><select aria-label={nome} value={valore} onChange={(e) => cambia(+e.target.value)}>{RUOLI.map((r) => <optgroup key={r.key} label={r.nome}>{GRADI.map((x) => x.ruolo === r.nome && <option key={x.id} value={x.i}>{x.nome}</option>)}</optgroup>)}</select></label>;
}
function Strada() {
  const [a, setA] = useState(() => trova("agente")), [b, setB] = useState(() => trova("ispettore"));
  const n = Math.abs(a - b), tratto = GRADI.slice(Math.min(a, b), Math.max(a, b) + 1);
  return (
    <section className="strada contenitore">
      <h2>Quanti gradini ci sono?</h2>
      <div className="tra"><Scelta nome="Da" valore={a} cambia={setA} /><Scelta nome="A" valore={b} cambia={setB} />
        <p aria-live="polite">{n === 0 ? "È lo stesso grado." : <><b>{n}</b> {n === 1 ? "gradino" : "gradini"}{b < a ? ", in discesa" : ""}</>}</p></div>
      <ol>{(b < a ? [...tratto].reverse() : tratto).map((x) => <li key={x.id}><Spallina g={x} /><span>{x.nome}</span></li>)}</ol>
    </section>
  );
}
export function Questura() {
  const [i, setI] = useState(() => trova("ispettore"));
  const g = GRADI[i];
  return (
    <div className="p-questura">
      <section className="ingresso contenitore">
        <Figura i={i} scegli={setI} />
        <div className="piani">
          <h1>Chi sta a ogni piano</h1>
          <p>Ogni piano è un ruolo, ogni finestra un grado. Più sali, più comandi.</p>
          {[...RUOLI].reverse().map((r) => {
            const on = g.ruolo === r.nome, primo = GRADI.findIndex((x) => x.ruolo === r.nome);
            return (
              <div className="piano" key={r.key} data-on={on}>
                <h2><button type="button" aria-expanded={on} onClick={() => !on && setI(primo + 1)}>{r.nome}</button></h2>
                {on && <div className="stanze">
                  <ul>{r.gradi.map((n, k) => { const x = GRADI[primo + k]; return <li key={n}><button type="button" aria-label={n} aria-pressed={x === g} onClick={() => setI(x.i)}><Spallina g={x} /></button></li>; })}</ul>
                  <div aria-live="polite"><h3>{g.nome}</h3><p>{g.testo || (g.segno ? "" : "Non ha ancora un’insegna.")}</p></div>
                </div>}
              </div>
            );
          })}
        </div>
      </section>
      <Strada />
      <Bando titolo="L’ingresso è dal concorso">Superi il bando, fai la formazione sul campo e presti giuramento.</Bando>
    </div>
  );
}

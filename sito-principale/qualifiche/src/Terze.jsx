import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import HL from "hairline:kernel";
import { schedario } from "./schedario.js";
import { CON_INSEGNA, GRADI, RUOLI } from "./dati.js";
import { Spallina } from "./insegne.jsx";
import { Bando, Freccia, calmo, detto, limita, trova } from "./Nuove.jsx";

const ULTIMO = GRADI.length - 1;

// 1. La linea: 28 fermate, una tratta per ruolo. Idea della mappa da "Metro Map Image Gallery" (dhxwhy, 21st.dev).
const X0 = 90, LUNGA = 820, SALTO = 128, CURVA = Math.PI * (SALTO / 2), yDi = (r) => 590 - SALTO * r;
const FERMATE = GRADI.map((g) => {
  const n = RUOLI[g.riga].gradi.length, q = g.col / (n - 1), x = g.riga % 2 ? X0 + LUNGA * (1 - q) : X0 + LUNGA * q;
  return { x, y: yDi(g.riga), via: g.riga * (LUNGA + CURVA) + LUNGA * q };
});
const tratta = (r) => { const a = r % 2 ? X0 + LUNGA : X0, b = r % 2 ? X0 : X0 + LUNGA; return `M${a} ${yDi(r)}H${b}` + (r < 4 ? `a${SALTO / 2} ${SALTO / 2} 0 0 ${r % 2 ? 1 : 0} 0 ${-SALTO}` : ""); };
const INTERA = "M90 590" + RUOLI.map((_, r) => tratta(r).replace(/^M\S+ \S+?(?=H)/, "")).join("");
export function Linea() {
  const [i, setI] = useState(() => trova("agente"));
  const [corsa, setCorsa] = useState(false);
  const via = useRef(null), treno = useRef(null), dove = useRef(FERMATE[i].via);
  const g = GRADI[i], poi = GRADI[i + 1], r = RUOLI[g.riga];
  useEffect(() => {
    const da = dove.current, a = FERMATE[i].via, t0 = performance.now(), durata = calmo() ? 1 : limita(Math.abs(a - da) * 1.6, 350, 1100);
    let id;
    const passo = (t) => {
      const k = limita((t - t0) / durata, 0, 1), s = da + (a - da) * (1 - (1 - k) ** 3), p = via.current.getPointAtLength(s), q = via.current.getPointAtLength(s + 1);
      dove.current = s;
      treno.current.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${(Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI})`);
      if (k < 1) id = requestAnimationFrame(passo);
    };
    id = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(id);
  }, [i]);
  useEffect(() => {
    if (!corsa) return;
    if (i === ULTIMO) return setCorsa(false);
    const id = setTimeout(() => setI(i + 1), 900);
    return () => clearTimeout(id);
  }, [corsa, i]);
  const vai = (k) => { setCorsa(false); setI(k); };
  return (
    <div className="p-linea">
      <section className="rete contenitore">
        <div className="fermata">
          <h1>La linea dei gradi</h1>
          <div className={`cartello t-${r.key}`} aria-live="polite"><span>{r.nome}</span><h2>{g.nome}</h2></div>
          <div className="corpo"><Spallina g={g} className="grossa" /><div><p>{g.testo || (g.segno ? "" : "Non ha ancora un’insegna.")}</p><p>{poi ? <>Prossima fermata: <b>{poi.nome}</b></> : <b>Capolinea.</b>}</p></div></div>
          <div className="guida">
            <Freccia verso={-1} aria-label="Fermata precedente" disabled={i === 0} onClick={() => vai(i - 1)} />
            <Freccia verso={1} aria-label="Fermata successiva" disabled={i === ULTIMO} onClick={() => vai(i + 1)} />
            <Button label={corsa ? "Ferma il treno" : "Fai tutta la corsa"} variant="secondary" size="lg" onClick={() => { if (!corsa && i === ULTIMO) setI(0); setCorsa(!corsa); }} />
          </div>
        </div>
        <div className="mappa">
          <svg viewBox="0 0 1000 660" aria-hidden="true">
            {RUOLI.map((x, k) => <path key={x.key} className={`via t-${x.key}`} d={tratta(k)} />)}
            <path ref={via} d={INTERA} fill="none" />
            <g ref={treno} className="treno" transform={`translate(${FERMATE[2].x} ${FERMATE[2].y})`}><rect x="-31" y="-15" width="62" height="30" rx="11" />{[-22, -7, 8].map((x) => <rect key={x} className="vetro" x={x} y="-7" width="11" height="14" rx="3" />)}</g>
          </svg>
          {RUOLI.map((x, k) => (
            <div key={x.key} className={`tratta t-${x.key}`}>
              <h3 style={{ left: `${k % 2 ? 91 : 9}%`, top: `${((yDi(k) - 42) / 660) * 100}%` }} data-lato={k % 2 ? "dx" : "sx"}>{x.nome}</h3>
              <ol>{x.gradi.map((n, c) => {
                const y = GRADI.find((q) => q.nome === n), f = FERMATE[y.i], lato = c === 0 ? (k % 2 ? "dx" : "sx") : undefined;
                return <li key={n} style={{ left: `${f.x / 10}%`, top: `${(f.y / 660) * 100}%` }} data-lato={lato}><button type="button" aria-current={y === g ? "true" : undefined} onClick={() => vai(y.i)}><i aria-hidden="true" /><span>{n}</span></button></li>;
              })}</ol>
            </div>
          ))}
        </div>
      </section>
      <Bando titolo="Si sale al concorso">Superi il bando, fai la formazione sul campo e presti giuramento.</Bando>
    </div>
  );
}

// 2. L'album: figurine da sfogliare, oppure da attaccare riconoscendo il grado.
function Figurina({ g, coperta, ...p }) {
  return <button type="button" className={`figurina t-${RUOLI[g.riga].key}`} {...p}><span className="foto"><b>{g.i + 1}</b><Spallina g={g} className="grossa" /></span><span className="nome">{coperta ? "Chi è?" : g.nome}</span></button>;
}
export function Album() {
  const [k, setK] = useState(2), [scelta, setScelta] = useState(() => trova("ispettore"));
  const [gioco, setGioco] = useState(false), [presi, setPresi] = useState([]), [chi, setChi] = useState(null), [no, setNo] = useState([]);
  const r = RUOLI[k], pagina = GRADI.filter((g) => g.riga === k), g = GRADI[scelta], finito = gioco && presi.length === CON_INSEGNA.length;
  const pesca = (fatti, riga) => {
    const m = CON_INSEGNA.filter((x) => !fatti.includes(x.i)), qui = m.filter((x) => x.riga === riga), l = qui.length ? qui : m;
    setNo([]);
    if (!l.length) return setChi(null);
    const x = l[Math.floor(Math.random() * (qui.length ? l.length : l.filter((y) => y.riga === l[0].riga).length))];
    setChi(x.i); setK(x.riga);
  };
  const modo = (v) => { if (!v) return; const on = v === "gioca"; setGioco(on); if (on) { setPresi([]); pesca([], 0); } };
  const apri = (q) => { setK(q); if (gioco && !finito) pesca(presi, q); else setScelta(GRADI.findIndex((x) => x.riga === q) + 1); };
  const bersaglio = gioco && chi !== null ? GRADI[chi] : null;
  const opzioni = useMemo(() => { if (!bersaglio) return []; const f = CON_INSEGNA.filter((x) => x.riga === bersaglio.riga), p = f.indexOf(bersaglio), a = limita(p - 1, 0, f.length - 3); return f.slice(a, a + 3); }, [chi]);
  const rispondi = (x) => { if (x !== bersaglio) return setNo([...no, x.i]); const f = [...presi, x.i]; setPresi(f); setScelta(x.i); pesca(f, k); };
  return (
    <div className="p-album">
      <section className="tavolo contenitore">
        <header><h1>L’album dei gradi</h1>
          <div className="modo"><ToggleButtonGroup label="Come usare l’album" value={gioco ? "gioca" : "sfoglia"} onChange={modo} size="lg"><ToggleButton value="sfoglia" label="Sfoglia" /><ToggleButton value="gioca" label="Riempilo tu" /></ToggleButtonGroup></div></header>
        <nav className="linguette" aria-label="Pagine dell’album">{RUOLI.map((x, q) => <button key={x.key} type="button" className={`t-${x.key}`} aria-current={q === k ? "page" : undefined} onClick={() => apri(q)}>{x.nome}</button>)}</nav>
        <div className={`libro t-${r.key}`}>
          <div className="pagina sinistra">
            {bersaglio ? (
              <><Figurina key={chi} g={bersaglio} coperta tabIndex={-1} aria-label="Figurina da riconoscere" />
                <div className="testo"><h2>Che grado è?</h2><div className="opzioni">{opzioni.map((x) => <button key={x.id} type="button" disabled={no.includes(x.i)} onClick={() => rispondi(x)}>{x.nome}</button>)}</div>
                  <p role="status">{no.length ? "Non è lui, riprova." : `${presi.length} attaccate su ${CON_INSEGNA.length}`}</p></div></>
            ) : (
              <><Figurina key={scelta} g={g} tabIndex={-1} />
                <div className="testo" aria-live="polite">{finito ? <><h2>Album completo!</h2><p>Hai riconosciuto tutte e {CON_INSEGNA.length} le spalline.</p></> : <><h2>{g.nome}</h2><p>{detto(g)}</p></>}</div></>
            )}
          </div>
          <div className="pagina destra" key={k}>
            <h2>{r.nome}</h2>
            <ol>{pagina.map((x) => <li key={x.id}>{x.segno && (!gioco || presi.includes(x.i)) ? <Figurina g={x} aria-pressed={!bersaglio && x.i === scelta} onClick={() => !bersaglio && setScelta(x.i)} /> : <div className="buco"><b>{x.i + 1}</b><span>{x.segno ? "Da attaccare" : x.nome}</span></div>}</li>)}</ol>
          </div>
        </div>
      </section>
      <Bando titolo="Vuoi la tua figurina?">Superi il bando, fai la formazione sul campo e presti giuramento.</Bando>
    </div>
  );
}

// 3. Lo schedario: scrivi un nome o quello che vedi. Griglia che si riordina da "Filter Grid" (ddoemonn, 21st.dev).
const NUMERI = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4 };
const radice = (s) => (s.length > 3 ? s.replace(/[aeio]$/, "") : s);
const parole = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
const NOMI_SEGNO = { aquila: "aquila", barra: "barra", rombo: "rombo", pentagono: "pentagono", stella: "stella" };
const SCHEDE = GRADI.map((g) => {
  const conta = g.segno && g.quanti ? [[radice(NOMI_SEGNO[g.segno]), g.quanti]] : [];
  const d = parole(g.dettaglio || ""), k = d.findIndex((w) => NUMERI[w] && w !== "un");
  if (k >= 0) conta.push([radice(d[k + 1]), NUMERI[d[k]]]);
  const rosso = g.segno === "barra" || /rosso/.test(g.dettaglio || "") ? "rosso rossa rosse" : "";
  return { conta, testo: [...parole(`${g.nome} ${g.ruolo} ${g.segno ? "aquila" : "senza insegna allievo"} ${g.quanti ? NOMI_SEGNO[g.segno] : ""} ${rosso}`), ...d.filter((w) => !["solo", "anche"].includes(w) && !NUMERI[w])].map(radice) };
});
const VUOTE = ["con", "il", "la", "le", "i", "e", "di", "l", "lo", "p", "s"];
function cerca(q) {
  const t = parole(q).filter((w) => !VUOTE.includes(w));
  return GRADI.filter((g) => {
    const s = SCHEDE[g.i];
    for (let k = 0; k < t.length; k++) {
      const n = NUMERI[t[k]] || (/^[1-4]$/.test(t[k]) ? +t[k] : 0);
      if (n) { const w = t[k + 1] && radice(t[k + 1]); if (!s.conta.some(([a, b]) => b === n && (!w || a.startsWith(w)))) return false; if (w) k++; }
      else if (!s.testo.some((w) => w.startsWith(radice(t[k])))) return false;
    }
    return true;
  });
}
const PROVE = ["due stelle", "barre rosse", "cerchio", "capo", "coordinatore"];
export function Schedario() {
  const [q, setQ] = useState("");
  const palco = useRef(null), svg = useRef(null), fig = useRef(null);
  const trovati = useMemo(() => cerca(q), [q]), n = trovati.length;
  useEffect(() => {
    HL.inject(document);
    fig.current = schedario(palco.current, svg.current, { trovati: trovati.map((g) => g.i), onScegli: (i) => setQ(GRADI[i].nome) });
    return () => fig.current.destroy();
  }, []);
  useEffect(() => fig.current?.mostra(trovati.map((g) => g.i)), [trovati]);
  const cambia = (v) => { if (document.startViewTransition && !calmo()) document.startViewTransition(() => new Promise((ok) => { setQ(v); setTimeout(ok, 30); })); else setQ(v); };
  return (
    <div className="p-schedario">
      <section className="banco contenitore">
        <div className="domanda">
          <h1>Che spallina hai visto?</h1>
          <TextInput label="Scrivi un grado o i segni che vedi" type="search" size="lg" placeholder="due stelle" value={q} onChange={setQ} autoComplete="off" />
          <div className="prove" role="group" aria-label="Esempi">{PROVE.map((p) => <button key={p} type="button" aria-pressed={q === p} onClick={() => cambia(q === p ? "" : p)}>{p}</button>)}</div>
          <p role="status">{n === GRADI.length ? "Ventotto schede, dal primo grado all’ultimo." : n === 0 ? "Nessuna scheda. Prova con il nome del segno: barre, rombi, pentagoni, stelle." : n === 1 ? "Una scheda." : `${n} schede.`}</p>
        </div>
        <div className="cassetto" ref={palco} data-hairline="schedario" data-theme="dark" role="img" aria-label="Uno schedario con ventotto schede: quelle trovate si alzano. Gli stessi risultati sono nell’elenco sotto."><svg ref={svg} viewBox="0 0 400 320" aria-hidden="true" /></div>
      </section>
      <section className="trovate contenitore" aria-label="Risultati">
        <ol data-poche={n <= 4}>{trovati.map((g) => <li key={g.id} style={{ viewTransitionName: `s-${g.id}` }}><Spallina g={g} className="grossa" /><div><h2>{g.nome}</h2><p>{n <= 4 ? detto(g) : g.ruolo}</p></div></li>)}</ol>
      </section>
      <Bando titolo="La prossima scheda è la tua">Superi il bando, fai la formazione sul campo e presti giuramento.</Bando>
    </div>
  );
}

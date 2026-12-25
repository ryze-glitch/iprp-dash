import { useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import HL from "hairline:kernel";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Cerca } from "./Home.jsx";
import { LISTE, Pratica, cercaPratica, useNotizie } from "./Moderna.jsx";
import { Domande, Dove, FAI, Logo, S } from "./Tris.jsx";
import { Notizie } from "./Vive.jsx";
import { PIANI, piani } from "./piani.js";
import notte from "./foto/notte.jpg";
import fDenuncia from "./foto/denuncia.jpg";
import fArmi from "./foto/armi.jpg";
import fBando from "./foto/bando.jpg";
import fUrp from "./foto/urp.jpg";
import fGiuramento from "./foto/giuramento.webp";

// Le tre versioni tengono la stessa mano della pagina Qualifiche: barra a pillole, Lexend, notte, oro e celeste.
const FOTO = { denuncia: fDenuncia, armi: fArmi, colloquio: fBando, concorso: fGiuramento, pratica: notte, urp: fUrp };
const FARE = { ...FAI, pratica: "Controlla la pratica" };
const RIGA = { armi: "Servono fedina penale pulita, maggiore età, idoneità e una ragione valida.", colloquio: "Scegli giorno, orario e la persona con la quale vuoi parlare." };
const riga = (id) => RIGA[id] || S(id).testo[0];
const Vai = ({ id }) => <Button label={FARE[id]} href={S(id).href} variant="primary" size="lg" />;

// 1. Il giro: le foto dei servizi in fila ad arco, come le spalline di Qualifiche. Arco in prospettiva: da "Panoramic Spread Hero" (21st.dev).
const GIRO = ["denuncia", "armi", "colloquio", "concorso", "pratica", "urp"];
export function Giro({ cerca = cercaPratica }) {
  const [k, setK] = useState(0), tocco = useRef(null), mosso = useRef(false), n = useNotizie(), id = GIRO[k];
  const va = (d) => setK((x) => (x + d + GIRO.length) % GIRO.length), dist = (i) => ((i - k + 9) % 6) - 3;
  const muovi = (e) => { if (tocco.current === null) return; const d = e.clientX - tocco.current; if (Math.abs(d) > 70) { mosso.current = true; va(d < 0 ? 1 : -1); tocco.current = e.clientX; } };
  return (
    <div className="t casa giro-t">
      <section className="g-palco" onKeyDown={(e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d && e.target.tagName !== "INPUT") { e.preventDefault(); va(d); } }}>
        <header className="contenitore"><h1>Polizia di&nbsp;Stato</h1><Cerca /></header>
        <div className="g-arco" onPointerDown={(e) => { tocco.current = e.clientX; mosso.current = false; }} onPointerMove={muovi} onPointerUp={() => { tocco.current = null; }} onPointerLeave={() => { tocco.current = null; }} onClickCapture={(e) => { if (mosso.current) { e.preventDefault(); e.stopPropagation(); } }}>
          {GIRO.map((x, i) => { const d = dist(i); return <button key={x} type="button" tabIndex={-1} aria-hidden="true" data-d={Math.abs(d)} style={{ "--d": d, "--a": Math.abs(d), zIndex: 9 - Math.abs(d) }} onClick={() => (d ? setK(i) : document.querySelector(".g-testo a")?.click())}><img src={FOTO[x]} alt="" draggable="false" /><span>{S(x).breve}</span></button>; })}
        </div>
        <div className="contenitore g-sotto">
          <button type="button" className="tondo" aria-label="Servizio precedente" onClick={() => va(-1)}><ChevronLeft aria-hidden="true" /></button>
          <div className="g-testo" aria-live="polite" key={id}><h2>{S(id).nome}</h2><p>{riga(id)}</p><Vai id={id} /></div>
          <button type="button" className="tondo" aria-label="Servizio successivo" onClick={() => va(1)}><ChevronRight aria-hidden="true" /></button>
        </div>
      </section>
      <section className="fascia"><div className="contenitore"><Logo /><Pratica cerca={cerca} /></div></section>
      <Notizie n={n} quante={4} />
      <section className="n-fondo contenitore"><Domande /><Dove /></section>
    </div>
  );
}

// 2. Le tessere: come il portafoglio del telefono. Tocchi una tessera, sale in cima e la usi lì.
function Spunte({ k }) {
  const [f, setF] = useState({}), l = LISTE[k], n = l.voci.filter((_, i) => f[i]).length;
  return <><ul className="spunte">{l.voci.map((v, i) => <li key={v}><label><input type="checkbox" checked={!!f[i]} onChange={(e) => setF({ ...f, [i]: e.target.checked })} /><span>{v}</span></label></li>)}</ul><div className="w-fine"><Vai id={k} /><p role="status">{n === l.voci.length ? l.pronto : `${n} su ${l.voci.length}`}</p></div></>;
}
const TESSERE = ["denuncia", "armi", "colloquio", "concorso", "pratica", "urp"];
export function Tessere({ cerca = cercaPratica }) {
  const [id, setId] = useState("armi"), pila = useRef(null), n = useNotizie(), altre = TESSERE.filter((x) => x !== id);
  // la tessera scelta sale in cima: se la cima è fuori dallo schermo, ci si torna
  const apri = (x) => { setId(x); if (pila.current.getBoundingClientRect().top < 90) pila.current.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  return (
    <div className="t casa tessere-t">
      <section className="w-palco contenitore">
        <header><Logo /><h1>Polizia di&nbsp;Stato</h1><p>Scegli una tessera, o cerca quello che ti serve.</p><Cerca /></header>
        <div className="w-pila" ref={pila}>{TESSERE.map((x) => { const su = x === id, j = altre.indexOf(x); return (
          <article key={x} className={`w-tessera w-${x}`} data-su={su} style={{ "--j": j, zIndex: su ? 1 : 2 + j }}>
            <h2><button type="button" aria-expanded={su} aria-controls={`w-${x}`} onClick={() => apri(x)}>{S(x).nome}</button></h2>
            <div id={`w-${x}`} className="w-dentro" hidden={!su}>
              <div>{x === "pratica" ? <Pratica cerca={cerca} /> : LISTE[x] ? <Spunte k={x} /> : <>{S(x).testo.map((t) => <p key={t}>{t}</p>)}{x === "urp" && <p><b>Via dei Peccatori N°761</b></p>}<div className="w-fine"><Vai id={x} /></div></>}</div>
              {x !== "pratica" && <img src={FOTO[x]} alt="" />}
            </div>
          </article>); })}</div>
      </section>
      <Notizie n={n} quante={4} />
      <section className="n-fondo contenitore"><Domande /><Dove /></section>
    </div>
  );
}

// 3. I piani: figura Hairline. Il palazzo di Qualifiche e le stanze di "Dentro" diventano un edificio solo che si apre.
export function Piani({ cerca = cercaPratica }) {
  const [id, setId] = useState("denuncia"), palco = useRef(null), svg = useRef(null), fig = useRef(null), segni = useRef({}), n = useNotizie();
  useEffect(() => { HL.inject(document); fig.current = piani(palco.current, svg.current, { scelta: id, onScegli: setId, segni: segni.current }); return () => fig.current.destroy(); }, []);
  useEffect(() => fig.current?.scegli(id), [id]);
  const l = LISTE[id];
  return (
    <div className="t casa piani-t">
      <section className="q-palco contenitore">
        <header><h1>Polizia di&nbsp;Stato</h1><p>Apri un ufficio, o cerca quello che ti serve.</p><Cerca /></header>
        <div className="q-figura"><div className="q-tela" ref={palco} data-hairline="piani" data-theme="light"><svg ref={svg} viewBox="66 52 272 258" aria-hidden="true" /></div>
          <div className="q-segni" role="group" aria-label="Uffici">{PIANI.toReversed().flat().map((x) => <button key={x} ref={(e) => { segni.current[x] = e; }} type="button" data-lato={PIANI.some((p) => p[1] === x) ? "destra" : "sinistra"} aria-pressed={x === id} onClick={() => setId(x)}>{S(x).breve}</button>)}</div></div>
        <article className="q-scheda" aria-live="polite" key={id}>{id === "pratica" ? <Pratica cerca={cerca} /> : <><h2>{S(id).nome}</h2>{l ? <ul className="requisiti">{l.voci.map((v) => <li key={v}>{v}</li>)}</ul> : S(id).testo.map((t) => <p key={t}>{t}</p>)}<Vai id={id} /></>}</article>
      </section>
      <section className="q-sede"><img src={notte} alt="La Questura di notte, con le volanti davanti" loading="lazy" /><div className="contenitore"><Logo /><Dove /></div></section>
      <Notizie n={n} quante={4} />
      <section className="contenitore q-domande"><Domande /></section>
    </div>
  );
}

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { ArrowRight, ChevronDown, MapPin, Pause, Phone, Play } from "lucide-react";
import { Cerca, SERVIZI } from "./Home.jsx";
import { LISTE, Pratica, RISPOSTE, cercaPratica, useNotizie } from "./Moderna.jsx";
import { Logo } from "./Tris.jsx";
import { CLIP } from "./clip.js";

const S = (id) => SERVIZI.find((s) => s.id === id);
const Fermi = createContext(false);

// Le riprese sono ricavate dalle foto del server (vedi riprese/). Vanno solo quando si vedono, e mai se si chiede meno movimento.
function Clip({ id, piccolo, alt = "", ...altro }) {
  const v = useRef(null), fermi = useContext(Fermi), c = CLIP[id];
  useEffect(() => {
    const e = v.current;
    e.muted = true; // React non scrive "muted" nell'HTML del server, e senza il browser blocca l'avvio
    if (fermi) { e.pause(); return; }
    const o = new IntersectionObserver(([x]) => { if (x.isIntersecting) e.play().catch(() => {}); else e.pause(); }, { rootMargin: "120px" });
    o.observe(e);
    return () => o.disconnect();
  }, [fermi]);
  return <video ref={v} muted loop playsInline preload="metadata" poster={c.poster} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} tabIndex={-1} {...altro}>{piccolo && <source media="(max-width: 700px)" src={CLIP[piccolo].src} type="video/mp4" />}<source src={c.src} type="video/mp4" /></video>;
}

const Lista = ({ k }) => <ul className="f-lista">{LISTE[k].voci.map((x) => <li key={x}>{x}</li>)}</ul>;
const Vai = ({ href, children }) => <Button label={children} href={href} variant="primary" size="lg" />;
const TESSERE = ["denuncia", "armi", "colloquio", "concorso", "pratica", "urp"];

export function Film({ cerca = cercaPratica }) {
  const [fermi, setFermi] = useState(false), n = useNotizie();
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) setFermi(true); }, []);
  return (
    <Fermi.Provider value={fermi}>
      <div className="film">
        <section className="f-testa">
          <div className="f-schermo">
            <Clip id="film" piccolo="film-m" alt="La Questura di notte, con le volanti parcheggiate davanti e i lampeggianti accesi" />
            <div className="contenitore f-titolo"><h1>Polizia di&nbsp;Stato</h1><Cerca /></div>
            <button type="button" className="f-pausa" aria-label={fermi ? "Fai partire i video" : "Ferma i video"} onClick={() => setFermi(!fermi)}>{fermi ? <Play aria-hidden="true" size={20} /> : <Pause aria-hidden="true" size={20} />}</button>
          </div>
          <nav className="contenitore f-servizi" aria-label="Servizi"><ul>{TESSERE.map((id) => <li key={id}><a href={S(id).href}><span className="f-quadro"><Clip id={id} /></span><b>{S(id).breve}</b></a></li>)}</ul></nav>
        </section>

        <section className="contenitore f-riga">
          <div><h2>Vuoi fare una&nbsp;denuncia?</h2>{S("denuncia").testo.map((t) => <p key={t}>{t}</p>)}<Vai href="/denuncia">Fai una denuncia</Vai></div>
          <div className="f-quadro"><Clip id="denuncia" /></div>
        </section>

        <section className="contenitore f-riga" data-verso="opposto">
          <div><h2>Porto d’armi</h2><p>Prima di fare richiesta, controlla di avere tutto.</p><Lista k="armi" /><Vai href="/porto-armi">Richiedi il porto d’armi</Vai></div>
          <div className="f-quadro"><Clip id="armi" /></div>
        </section>

        <section className="f-largo f-concorso">
          <Clip id="concorso" />
          <div><h2>Entra in Polizia</h2><p>{S("concorso").testo[0]}</p><Lista k="concorso" /><Vai href="/concorso">Vai al concorso</Vai></div>
        </section>

        <section className="contenitore f-stato"><Pratica cerca={cerca} /></section>

        <section className="contenitore f-notizie">
          <header><h2>Notizie</h2><a href="/notizie">Tutte le notizie<ArrowRight aria-hidden="true" size={20} /></a></header>
          <ul>{n.map((x) => <li key={x.titolo + x.quando}><a href="/notizie"><img src={x.foto} alt="" loading="lazy" /><span><b>{x.titolo}</b><time>{x.quando}</time></span></a></li>)}</ul>
        </section>

        <section className="f-largo f-dove">
          <Clip id="giorno" alt="La Questura di giorno, con le volanti nel parcheggio" />
          <address><Logo /><h2>Ti aspettiamo in&nbsp;Questura</h2><p><MapPin aria-hidden="true" size={24} />Via dei Peccatori N°761</p><p><Phone aria-hidden="true" size={24} /><a href="tel:113">113</a></p><Vai href="/urp">Contatta l’URP</Vai></address>
        </section>

        <section className="contenitore f-domande"><h2>Domande frequenti</h2><div>{RISPOSTE.map(([d, r, t, h]) => <details key={h} name="domande"><summary>{d}<ChevronDown aria-hidden="true" size={24} /></summary><div><p>{r}</p><a href={h}>{t}</a></div></details>)}</div></section>
      </div>
    </Fermi.Provider>
  );
}

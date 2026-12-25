import { useEffect, useRef, useState } from "react";
import { ArrowDown, CalendarDays, ChevronDown, FileText, MapPin, MessagesSquare, Phone, Search, ShieldCheck, Siren, UserPlus } from "lucide-react";
import { Cerca, SERVIZI } from "./Home.jsx";
import { LISTE, Pratica, RISPOSTE, cercaPratica, useNotizie } from "./Moderna.jsx";
import volante from "./foto/volante.webp";
import giorno from "./foto/giorno.jpg";
import notte from "./foto/notte.jpg";
import fDenuncia from "./foto/denuncia.jpg";
import fArmi from "./foto/armi.jpg";
import fBando from "./foto/bando.jpg";
import fUrp from "./foto/urp.jpg";
import logo from "./foto/logo-iprp.png";

export const FAI = { denuncia: "Fai una denuncia", armi: "Richiedi il porto d’armi", colloquio: "Prenota un colloquio", concorso: "Vai al concorso", urp: "Contatta l’URP" };
export const S = (id) => SERVIZI.find((s) => s.id === id);
// La barra e il piede del sito prendono i colori della versione scelta.
export const useVeste = (v) => useEffect(() => { document.documentElement.dataset.veste = v; return () => { delete document.documentElement.dataset.veste; }; }, [v]);
export const Logo = () => <img className="scudo" src={logo} alt="Italian Paradise XI" width="96" height="96" />;
export function Domande() {
  return <div className="domande-t"><h2>Domande frequenti</h2>{RISPOSTE.map(([d, r, t, h]) => <details key={h} name="domande"><summary>{d}<ChevronDown aria-hidden="true" size={24} /></summary><div><p>{r}</p><a href={h}>{t}</a></div></details>)}</div>;
}
export const Dove = ({ children }) => <address className="dove-t"><h2>Dove siamo</h2><p><MapPin aria-hidden="true" size={26} />Via dei Peccatori N°761</p><p><Phone aria-hidden="true" size={26} /><a href="tel:113">113</a></p><a className="tasto" href="/urp">Contatta l’URP</a>{children}</address>;

// 1. Volante: la fiancata delle auto del server. La Defender è ritagliata dalla foto vera della Questura.
export function Volante({ cerca = cercaPratica }) {
  useVeste("volante");
  const [luci, setLuci] = useState(false), n = useNotizie();
  return (
    <div className="t volante" data-luci={luci}>
      <section className="v-apertura">
        <div className="contenitore">
          <h1>Polizia <br />di&nbsp;Stato</h1>
          <div className="v-guida">
            <Logo />
            <p>Denunce, licenze, colloqui e concorsi della Questura di Roma.</p>
            <Cerca />
            <div className="v-tasti"><a className="tasto" href="/denuncia">Fai una denuncia</a><a className="tasto vuoto" href="/concorso">Entra in Polizia</a></div>
          </div>
          <div className="v-auto"><img src={volante} alt="Una volante della Polizia, vista di lato" width="1420" height="660" /><i aria-hidden="true" /></div>
          <button className="v-luci" type="button" aria-pressed={luci} onClick={() => setLuci(!luci)}><Siren aria-hidden="true" size={22} />{luci ? "Spegni i lampeggianti" : "Accendi i lampeggianti"}</button>
        </div>
      </section>
      <section className="v-servizi contenitore">
        <h2>Cosa puoi fare</h2>
        <ul>{["denuncia", "armi", "colloquio", "concorso"].map((id) => { const s = S(id); return <li key={id}><a href={s.href}><b>{FAI[id]}</b><span>{s.testo[0] || "Requisiti, documenti e richiesta della licenza."}</span></a></li>; })}</ul>
      </section>
      <section className="v-targa"><div className="contenitore"><Pratica cerca={cerca} /></div></section>
      <section className="v-notizie contenitore">
        <header><h2>Notizie</h2><a href="/notizie">Tutte le notizie</a></header>
        <ul>{n.slice(0, 3).map((x) => <li key={x.titolo + x.quando}><a href="/notizie"><img src={x.foto} alt="" loading="lazy" /><b>{x.titolo}</b><time>{x.quando}</time></a></li>)}</ul>
      </section>
      <section className="v-fondo contenitore"><Domande /><Dove /></section>
    </div>
  );
}

// 2. Cremisi: il colore della Polizia di Stato. Quattro foto a tutta altezza, quella scelta si apre.
const PORTE = [["denuncia", "Denuncia", fDenuncia, "50% 50%"], ["armi", "Porto d’armi", fArmi, "60% 40%"], ["colloquio", "Colloquio", fBando, "72% 50%"], ["concorso", "Concorso", giorno, "38% 60%"]];
export function Cremisi({ cerca = cercaPratica }) {
  useVeste("cremisi");
  const [su, setSu] = useState(0), n = useNotizie();
  return (
    <div className="t cremisi">
      <section className="c-apertura">
        <div className="c-testa"><Logo /><h1>Polizia<br />di&nbsp;Stato</h1><p>Scegli cosa ti serve.</p><Cerca /></div>
        <div className="c-porte" data-su={su}>
          {PORTE.map(([id, nome, foto, pos], k) => { const s = S(id), on = su === k; return (
            <article key={id} data-on={on} onPointerEnter={(e) => e.pointerType === "mouse" && setSu(k)}>
              <img src={foto} alt="" style={{ objectPosition: pos }} />
              <h2><button type="button" aria-expanded={on} aria-controls={"porta-" + id} onClick={() => setSu(k)}>{nome}</button></h2>
              <div id={"porta-" + id} className="c-dentro" inert={!on}><p>{id === "colloquio" ? "Scegli giorno, orario e la persona con la quale vuoi parlare." : s.testo[0] || "Fedina penale pulita, maggiore età, idoneità e una ragione valida."}</p><a className="tasto" href={s.href}>{FAI[id]}</a></div>
            </article>); })}
        </div>
      </section>
      <section className="c-pratica contenitore"><Pratica cerca={cerca} /><img src={fUrp} alt="Gli sportelli degli uffici della Questura" loading="lazy" /></section>
      <section className="c-notizie">
        <header className="contenitore"><h2>Notizie</h2><a href="/notizie">Tutte le notizie</a></header>
        <ul tabIndex={0} aria-label="Ultime notizie">{n.map((x) => <li key={x.titolo + x.quando}><a href="/notizie"><img src={x.foto} alt="" loading="lazy" /><b>{x.titolo}</b><time>{x.quando}</time></a></li>)}</ul>
      </section>
      <section className="c-fondo"><div className="contenitore"><Domande /><Dove /></div></section>
    </div>
  );
}

// 3. Totem: lo sportello automatico. Premi un tasto e la macchina stampa il biglietto con quello che devi portare.
const TASTI = [["denuncia", "Denuncia", FileText], ["armi", "Porto d’armi", ShieldCheck], ["colloquio", "Colloquio", CalendarDays], ["concorso", "Concorso", UserPlus], ["pratica", "La mia pratica", Search], ["urp", "Informazioni", MessagesSquare]];
const oggi = () => new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date());
function Biglietto({ id, cerca }) {
  const s = S(id), l = LISTE[id], [fatti, setFatti] = useState([]), [data, setData] = useState("");
  useEffect(() => setData(oggi()), []);
  return (
    <div className="biglietto">
      <header><Logo /><p>Polizia di Stato<time>{data}</time></p></header>
      {id === "pratica" ? <Pratica cerca={cerca} /> : <>
        <h2>{s.nome}</h2>
        {l ? <><p>Spunta quello che hai già.</p><ul>{l.voci.map((v, k) => <li key={v}><label><input type="checkbox" checked={fatti.includes(k)} onChange={(e) => setFatti(e.target.checked ? [...fatti, k] : fatti.filter((x) => x !== k))} /><span>{v}</span></label></li>)}</ul><p role="status" className="conto">{fatti.length === l.voci.length ? l.pronto : `${fatti.length} su ${l.voci.length}`}</p></> : s.testo.map((t) => <p key={t}>{t}</p>)}
        <a className="tasto" href={s.href}>{FAI[id]}</a>
      </>}
    </div>
  );
}
export function Totem({ cerca = cercaPratica }) {
  useVeste("totem");
  const [id, setId] = useState("denuncia"), n = useNotizie(), fessura = useRef(null);
  const scegli = (x) => { setId(x); if (matchMedia("(max-width: 900px)").matches) requestAnimationFrame(() => fessura.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })); };
  return (
    <div className="t totem">
      <section className="o-apertura contenitore">
        <div className="o-tasti">
          <h1>Polizia di&nbsp;Stato</h1>
          <p>Premi un tasto e ritira il biglietto.</p>
          <ul>{TASTI.map(([k, t, I]) => <li key={k}><button type="button" aria-pressed={id === k} onClick={() => scegli(k)}><I aria-hidden="true" size={36} strokeWidth={2} /><span>{t}</span></button></li>)}</ul>
          <Cerca />
        </div>
        <div className="o-uscita" ref={fessura} aria-live="polite"><p className="fessura">Ritira qui<ArrowDown aria-hidden="true" size={24} /></p><div className="o-carta"><Biglietto key={id} id={id} cerca={cerca} /></div></div>
      </section>
      <section className="o-bacheca"><div className="contenitore">
        <header><h2>Notizie</h2><a href="/notizie">Tutte le notizie</a></header>
        <ul>{n.map((x) => <li key={x.titolo + x.quando}><a href="/notizie"><time>{x.quando}</time><b>{x.titolo}</b><img src={x.foto} alt="" loading="lazy" /></a></li>)}</ul>
      </div></section>
      <section className="o-fondo contenitore"><Domande /><Dove /></section>
      <img className="o-sede" src={notte} alt="La Questura di notte, con le volanti parcheggiate" loading="lazy" />
    </div>
  );
}

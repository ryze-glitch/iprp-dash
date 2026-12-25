import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import HL from "hairline:kernel";
import { ETICHETTE, stanze } from "./stanze.js";
import giorno from "./foto/giorno.jpg";
import notte from "./foto/notte.jpg";
import fDenuncia from "./foto/denuncia.jpg";
import fArmi from "./foto/armi.jpg";
import fUrp from "./foto/urp.jpg";
import fBando from "./foto/bando.jpg";

// Testi presi dalla home attuale e dal suo indice di ricerca: niente di inventato.
export const SERVIZI = [
  { id: "denuncia", nome: "Denuncia, querela, esposto", breve: "Denuncia", voglio: "Fare una denuncia", href: "/denuncia", foto: fDenuncia, testo: ["Recati al desk della Questura di Roma: gli operatori accoglieranno la tua deposizione.", "In assenza di operatori prendi una prenotazione. Se viene confermata, recati in Questura nella data prestabilita."], chiavi: "denunciare online reato furto" },
  { id: "armi", nome: "Porto d’armi", breve: "Porto d’armi", voglio: "Avere il porto d’armi", href: "/porto-armi", foto: fArmi, testo: [], requisiti: ["Fedina penale pulita, sia al ritiro che al rilascio", "Essere maggiorenni", "Idoneità: certificato anamnestico e test balistico", "Una ragione valida e motivata che giustifichi il bisogno di andare armati"], chiavi: "licenza pistola fucile" },
  { id: "colloquio", nome: "Prenota un colloquio", breve: "Colloquio", voglio: "Prenotare un colloquio", href: "/prenota", foto: fBando, testo: ["Scegli giorno e orario. Specifica la tua intenzione, con le relative motivazioni, e la persona con la quale vuoi parlare."], chiavi: "appuntamento prenotazione evento autorizzazione" },
  { id: "concorso", nome: "Bando di concorso", breve: "Concorso", voglio: "Entrare in Polizia", href: "/concorso", foto: giorno, testo: ["Candidati al concorso pubblico per entrare nella Polizia di Stato."], chiavi: "candidarsi arruolamento agente bando" },
  { id: "pratica", nome: "Stato della pratica", breve: "Pratica", voglio: "Seguire una pratica", href: "/sportello/pratica", foto: fUrp, testo: ["Controlla una richiesta già inviata."], chiavi: "codice richiesta stato" },
  { id: "urp", nome: "Ufficio Relazioni col Pubblico", breve: "URP", voglio: "Parlare con l’URP", href: "/urp", foto: fUrp, testo: ["L’Ufficio URP della Polizia di Stato di Roma svolge diverse funzioni fondamentali per il servizio al cittadino."], chiavi: "informazioni reclami" },
];
const ALTRE = [
  { id: "notizie", nome: "Notizie", nota: "Comunicati e novità", href: "/notizie", chiavi: "comunicati news avvisi" },
  { id: "dirigenza", nome: "La Dirigenza", nota: "Questore e dirigenti", href: "/chi-siamo", chiavi: "chi siamo questore" },
  { id: "qualifiche", nome: "Qualifiche", nota: "Gradi e qualifiche", href: "/qualifiche", chiavi: "gradi agente ispettore commissario" },
  { id: "area", nome: "Area Personale", nota: "Formazione SISFOR+ e gestione", href: "/login?next=dash", chiavi: "agenti formazione corsi quiz accesso login" },
];
const DOMANDE = [["Come richiedere l’autorizzazione per un evento", "/prenota"], ["Come faccio la licenza armi?", "/porto-armi"], ["Come faccio a candidarmi?", "/concorso"]];
const S = (id) => SERVIZI.find((s) => s.id === id);
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'");
const filtra = (voci, q) => { const p = norm(q).split(/\s+/).filter(Boolean); return voci.filter((v) => { const t = norm([v.nome, v.breve, v.voglio, v.nota, v.chiavi].join(" ")); return p.every((w) => t.includes(w)); }); };
const Lente = () => <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>;
function useCtrlK(ref) { useEffect(() => { const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current?.focus(); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []); }

export function Cerca() {
  const [q, setQ] = useState(""), [aperta, setAperta] = useState(false), [sel, setSel] = useState(-1), campo = useRef(null), id = useId();
  const esiti = (q.trim() ? filtra([...SERVIZI, ...ALTRE], q) : SERVIZI).slice(0, 5);
  useCtrlK(campo);
  const tasto = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAperta(true); setSel(Math.min(sel + 1, esiti.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel(Math.max(sel - 1, 0)); }
    else if (e.key === "Enter" && aperta && (q.trim() || sel >= 0)) { const v = esiti[Math.max(sel, 0)]; if (v) document.getElementById(`${id}-${v.id}`)?.click(); }
    else if (e.key === "Escape") { setAperta(false); setSel(-1); }
  };
  return (
    <div className="cerca" role="search" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAperta(false); }}>
      <label><Lente /><input ref={campo} type="text" role="combobox" aria-label="Cerca un servizio" aria-expanded={aperta} aria-controls={id} aria-activedescendant={sel >= 0 && esiti[sel] ? `${id}-${esiti[sel].id}` : undefined} aria-autocomplete="list" placeholder="Cerca un servizio" autoComplete="off" spellCheck="false" value={q} onFocus={() => setAperta(true)} onChange={(e) => { setQ(e.target.value); setSel(-1); setAperta(true); }} onKeyDown={tasto} /><kbd>Ctrl K</kbd></label>
      <div id={id} role="listbox" aria-label="Risultati" hidden={!aperta} data-lenis-prevent="">
        {esiti.map((v, k) => <a key={v.id} id={`${id}-${v.id}`} role="option" aria-selected={k === sel} tabIndex={-1} href={v.href} onMouseDown={(e) => e.preventDefault()}>{v.nome}</a>)}
        {!esiti.length && <p>Nessun risultato per “{q.trim()}”.</p>}
      </div>
    </div>
  );
}
function Testi({ s }) {
  return <>{s.testo.map((t) => <p key={t}>{t}</p>)}{s.requisiti && <ul className="requisiti">{s.requisiti.map((r) => <li key={r}>{r}</li>)}</ul>}</>;
}
const Domande = () => <section className="domande contenitore"><h2>Domande più frequenti</h2><ul>{DOMANDE.map(([t, h]) => <li key={h}><a href={h}>{t}</a></li>)}</ul></section>;

// 1. Davanti alla Questura: le foto vere del server, grandi. Foto che segue il testo: idea da "Split Panel Image-Synced" (21st.dev).
const VETRINA = ["denuncia", "armi", "concorso", "urp"].map(S).map((s) => (s.id === "concorso" ? { ...s, foto: fBando } : s));
export function Davanti() {
  const [ora, setOra] = useState("giorno"), [k, setK] = useState(0), voci = useRef([]);
  useEffect(() => { const h = new Date().getHours(); if (h >= 18 || h < 7) setOra("notte"); }, []);
  useEffect(() => {
    const o = new IntersectionObserver((l) => l.forEach((e) => e.isIntersecting && setK(+e.target.dataset.k)), { rootMargin: "-50% 0px -50% 0px" });
    voci.current.forEach((v) => v && o.observe(v));
    return () => o.disconnect();
  }, []);
  return (
    <div className="h-davanti">
      <section className="piazzale">
        <div className="cielo"><img src={giorno} alt="La Questura di giorno, con le volanti parcheggiate davanti" width="2000" height="901" />
        <img src={notte} alt="" className="notte" data-su={ora === "notte"} width="2000" height="920" /></div>
        <div className="luce"><ToggleButtonGroup label="Luce della foto" value={ora} onChange={(v) => v && setOra(v)} size="lg"><ToggleButton value="giorno" label="Giorno" /><ToggleButton value="notte" label="Notte" /></ToggleButtonGroup></div>
        <div className="targa"><h1>Polizia di&nbsp;Stato</h1><p>Come possiamo aiutarti?</p><Cerca /><ul className="rapidi">{["denuncia", "armi", "colloquio", "concorso", "pratica"].map(S).map((s) => <li key={s.id}><a href={s.href}>{s.breve}</a></li>)}</ul></div>
      </section>
      <section className="giro contenitore" aria-label="I nostri servizi">
        <div className="quadro" aria-hidden="true">{VETRINA.map((s, n) => <img key={s.id} src={s.foto} alt="" data-su={n <= k} loading="lazy" />)}</div>
        <div className="voci">{VETRINA.map((s, n) => <article key={s.id} data-k={n} ref={(e) => { voci.current[n] = e; }}><img src={s.foto} alt="" loading="lazy" /><h2>{s.nome}</h2><Testi s={s} /><Button label={s.id === "concorso" ? "Vai al concorso" : s.id === "armi" ? "Richiedi il porto d’armi" : s.id === "urp" ? "Vai all’URP" : "Vai alle denunce"} href={s.href} variant="primary" size="lg" /></article>)}</div>
      </section>
      <Domande />
      <section className="dove"><div className="contenitore"><h2>Via dei Peccatori N°761</h2><a href="tel:113">Chiama il 113</a></div></section>
    </div>
  );
}

// 2. Cosa ti serve: la ricerca e l'elenco sono la stessa cosa. Elenco che si filtra: idea da "Filter Grid" (ddoemonn, 21st.dev).
export function Serve() {
  const [q, setQ] = useState(""), [id, setId] = useState("denuncia"), campo = useRef(null);
  useCtrlK(campo);
  const esiti = useMemo(() => (q.trim() ? filtra([...SERVIZI, ...ALTRE], q) : SERVIZI), [q]);
  const s = esiti.find((x) => x.id === id) || esiti[0];
  return (
    <div className="h-serve">
      <section className="contenitore scelta">
        <div className="elenco">
          <h1>Come possiamo aiutarti?</h1>
          <label className="scrivi"><Lente /><input ref={campo} type="search" aria-label="Cerca un servizio" placeholder="Scrivi, o scegli qui sotto" autoComplete="off" spellCheck="false" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && q.trim() && s) document.querySelector(".h-serve .scheda a")?.click(); }} /><kbd>Ctrl K</kbd></label>
          <ul>{esiti.map((x) => <li key={x.id}><button type="button" aria-pressed={x === s} onClick={() => setId(x.id)} onFocus={() => setId(x.id)} onPointerEnter={(e) => e.pointerType === "mouse" && setId(x.id)}>{x.voglio || x.nome}</button></li>)}</ul>
          {!esiti.length && <p role="status">Nessun risultato per “{q.trim()}”.</p>}
        </div>
        {s && <article className="scheda" aria-live="polite"><img key={s.id + "f"} src={s.foto || giorno} alt="" /><div key={s.id}><h2>{s.nome}</h2>{s.testo ? <Testi s={s} /> : <p>{s.nota}</p>}<Button label="Apri la pagina" href={s.href} variant="primary" size="lg" /></div></article>}
      </section>
      <section className="sede"><img src={notte} alt="La Questura di notte" loading="lazy" width="2000" height="901" /><div className="contenitore"><h2>Siamo in Via dei Peccatori N°761</h2><a href="tel:113">Tel. 113</a></div></section>
      <Domande />
    </div>
  );
}

// 3. Dentro la Questura: figura Hairline, una stanza per servizio.
export function Dentro() {
  const [id, setId] = useState("denuncia"), palco = useRef(null), svg = useRef(null), fig = useRef(null), s = S(id);
  useEffect(() => { HL.inject(document); fig.current = stanze(palco.current, svg.current, { scelta: id, onScegli: setId }); return () => fig.current.destroy(); }, []);
  useEffect(() => fig.current?.scegli(id), [id]);
  return (
    <div className="h-dentro">
      <section className="atrio contenitore">
        <header><h1>Entra in Questura</h1><p>Scegli una stanza o cerca quello che ti serve.</p><Cerca /></header>
        <div className="piano">
          <div className="pianta" ref={palco} data-hairline="stanze" data-theme="dark"><svg ref={svg} viewBox="0 20 400 280" aria-hidden="true" /></div>
          <div className="cartellini" role="group" aria-label="Stanze">{ETICHETTE.map((e) => <button key={e.id} type="button" className="cartellino" style={{ left: `${e.x}%`, top: `${e.y}%` }} aria-pressed={e.id === id} onClick={() => setId(e.id)}>{S(e.id).breve}</button>)}</div>
        </div>
        <article className="stanza-testo" aria-live="polite"><h2>{s.nome}</h2><Testi s={s} /><Button label="Apri la pagina" href={s.href} variant="primary" size="lg" /></article>
      </section>
      <section className="facciata"><img src={notte} alt="La Questura di notte, con le volanti davanti" loading="lazy" width="2000" height="901" /><div className="contenitore"><h2>Via dei Peccatori N°761</h2><a href="tel:113">Tel. 113</a></div></section>
      <Domande />
    </div>
  );
}

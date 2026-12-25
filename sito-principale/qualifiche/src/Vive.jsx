import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CalendarDays, ChevronLeft, ChevronRight, FileText, Moon, Phone, ShieldCheck, Siren, Sun, UserPlus } from "lucide-react";
import { Cerca } from "./Home.jsx";
import { LISTE, Pratica, RISPOSTE, cercaPratica, useNotizie } from "./Moderna.jsx";
import { Domande, Dove, FAI, Logo, S, useVeste } from "./Tris.jsx";
import galloni from "galloni:";
import scena from "./foto/scena.webp";
import giorno from "./foto/giorno.jpg";
import fDenuncia from "./foto/denuncia.jpg";
import fArmi from "./foto/armi.jpg";
import fBando from "./foto/bando.jpg";
import fGiuramento from "./foto/giuramento.webp";

const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const Notizie = ({ n, quante = 3 }) => <section className="n-notizie contenitore"><header><h2>Notizie</h2><a href="/notizie">Tutte le notizie</a></header><ul>{n.slice(0, quante).map((x) => <li key={x.titolo + x.quando}><a href="/notizie"><img src={x.foto} alt="" loading="lazy" /><b>{x.titolo}</b><time>{x.quando}</time></a></li>)}</ul></section>;

// 1. Cinema: la foto vera della Questura, staccata dal cielo. La luce segue l'ora di Roma. Titolo dietro agli strati: idea da "Layer Parallax Hero" (21st.dev).
const oraRoma = () => { const [h, m] = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date()).split(":").map(Number); return (h % 24) + m / 60; };
const LUCI = [ // ora, cielo in alto, cielo in basso, buio, ombra colorata
  [0, [5, 9, 26], [30, 46, 92], 1, [12, 20, 62]], [5, [8, 13, 36], [42, 56, 108], 1, [14, 22, 66]], [6.6, [54, 74, 142], [246, 170, 128], 0.48, [92, 52, 88]], [8.5, [38, 108, 196], [176, 212, 244], 0, [40, 80, 140]],
  [16.5, [38, 108, 196], [186, 216, 242], 0, [40, 80, 140]], [18.4, [62, 66, 138], [255, 152, 92], 0.45, [110, 44, 62]], [20, [12, 18, 48], [58, 62, 118], 0.94, [18, 24, 70]], [24, [5, 9, 26], [30, 46, 92], 1, [12, 20, 62]]];
function luce(h) {
  const k = Math.max(1, LUCI.findIndex((x) => x[0] >= h)), a = LUCI[k - 1], b = LUCI[k], t = (h - a[0]) / (b[0] - a[0]), mix = (x, y) => x + (y - x) * t, rgb = (i) => `rgb(${a[i].map((x, j) => Math.round(mix(x, b[i][j]))).join(" ")})`;
  return { alto: rgb(1), basso: rgb(2), buio: mix(a[3], b[3]), ombra: rgb(4) };
}
export function Cinema({ cerca = cercaPratica }) {
  useVeste("cinema");
  const [h, setH] = useState(null), n = useNotizie(), palco = useRef(null), vera = h === null;
  const [adesso, setAdesso] = useState(12); useEffect(() => { const f = () => setAdesso(oraRoma()); f(); const t = setInterval(f, 30000); return () => clearInterval(t); }, []);
  const ora = h ?? adesso, l = luce(ora), arco = ((ora - 6 + 24) % 12) / 12, notte = ora < 6 || ora >= 18;
  const testo = `${String(Math.floor(ora) % 24).padStart(2, "0")}:${String(Math.floor((ora % 1) * 60 + 0.01)).padStart(2, "0")}`;
  const muovi = (e) => { if (e.pointerType !== "mouse" || quieto()) return; palco.current.style.setProperty("--px", (e.clientX / innerWidth - 0.5).toFixed(3)); };
  return (
    <div className="t cinema">
      <section className="k-palco" ref={palco} onPointerMove={muovi} style={{ "--alto": l.alto, "--basso": l.basso, "--buio": l.buio, "--ombra": l.ombra, "--arco": arco, "--alt": Math.sin(arco * Math.PI) }}>
        <div className="k-stelle" aria-hidden="true" /><div className="k-astro" data-luna={notte} aria-hidden="true" />
        <h1>Polizia di&nbsp;Stato</h1>
        <div className="k-scena"><img src={scena} alt="La Questura con le volanti parcheggiate davanti" width="2000" height="901" /><i className="k-ombra" aria-hidden="true" style={{ maskImage: `url(${scena})` }} />{[[21.6, 64.6], [46, 63.9], [61.6, 59.9], [71.4, 63.2], [81.4, 62.4]].map(([x, y], i) => <i key={x} className="k-lampo" aria-hidden="true" style={{ left: x + "%", top: y + "%", "--i": i }} />)}<i className="k-porta" aria-hidden="true" /></div>
        <div className="k-ora"><p>{notte ? <Moon aria-hidden="true" size={20} /> : <Sun aria-hidden="true" size={20} />}<b>{testo}</b><span>{vera ? "Ora a Roma" : "Ora scelta"}</span></p><input type="range" min="0" max="23.75" step="0.25" value={ora} aria-label="Cambia l’ora della scena" aria-valuetext={testo} onChange={(e) => setH(+e.target.value)} />{!vera && <button type="button" onClick={() => setH(null)}>Torna ad adesso</button>}</div>
        <div className="k-dock"><Logo /><Cerca /><ul>{[["denuncia", "Denuncia", FileText], ["armi", "Porto d’armi", ShieldCheck], ["colloquio", "Colloquio", CalendarDays], ["concorso", "Concorso", UserPlus]].map(([id, t, I]) => <li key={id}><a href={S(id).href}><I aria-hidden="true" size={24} /><span>{t}</span></a></li>)}</ul></div>
      </section>
      <section className="k-servizi contenitore">
        <h2>Come possiamo aiutarti</h2>
        <ul>{[["denuncia", fDenuncia], ["armi", fArmi], ["colloquio", fBando], ["concorso", fGiuramento]].map(([id, f]) => <li key={id}><a href={S(id).href}><img src={f} alt="" loading="lazy" /><span><b>{FAI[id]}</b><small>{id === "armi" ? "Fedina penale pulita, maggiore età, idoneità e una ragione valida." : id === "colloquio" ? "Scegli giorno, orario e la persona con la quale vuoi parlare." : S(id).testo[0]}</small></span></a></li>)}</ul>
      </section>
      <section className="k-pratica"><div className="contenitore"><Pratica cerca={cerca} /></div></section>
      <Notizie n={n} />
      <section className="n-fondo contenitore"><Domande /><Dove /></section>
    </div>
  );
}

// 2. Bento: tutta la Home in riquadri che si usano sul posto. Struttura a misure miste: idea da "Bento Grid" (21st.dev).
function Requisiti2() {
  const [k, setK] = useState("armi"), [f, setF] = useState({}), l = LISTE[k], n = l.voci.filter((_, i) => f[k + i]).length, q = n / l.voci.length;
  return <article className="b-req"><header><h2>Hai i requisiti?</h2><svg viewBox="0 0 44 44" width="56" height="56" role="img" aria-label={`${n} su ${l.voci.length}`}><circle cx="22" cy="22" r="18" /><circle cx="22" cy="22" r="18" pathLength="1" strokeDasharray={`${q} 1`} data-zero={!n} /><text x="22" y="23">{n}/{l.voci.length}</text></svg></header>
    <div className="b-scelta" role="group" aria-label="Servizio">{Object.entries(LISTE).map(([id, x]) => <button key={id} type="button" aria-pressed={id === k} onClick={() => setK(id)}>{x.nome}</button>)}</div>
    <ul>{l.voci.map((v, i) => <li key={v}><label><input type="checkbox" checked={!!f[k + i]} onChange={(e) => setF({ ...f, [k + i]: e.target.checked })} /><span>{v}</span></label></li>)}</ul>
    <a className="tasto" data-ok={q === 1} href={l.href}>{l.tasto}</a></article>;
}
function Giornale() {
  const n = useNotizie(), [i, setI] = useState(0), x = n[i % n.length], va = (d) => setI((i + d + n.length) % n.length);
  return <article className="b-news"><img key={x.foto} src={x.foto} alt="" /><div><time>{x.quando}</time><h2><a href="/notizie">{x.titolo}</a></h2></div><nav aria-label="Notizie"><button type="button" aria-label="Notizia precedente" onClick={() => va(-1)}><ChevronLeft aria-hidden="true" /></button><button type="button" aria-label="Notizia successiva" onClick={() => va(1)}><ChevronRight aria-hidden="true" /></button></nav></article>;
}
export function Bento({ cerca = cercaPratica }) {
  useVeste("bento");
  const [d, setD] = useState(null); useEffect(() => setD(new Date()), []);
  const data = (o) => (d ? new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", ...o }).format(d) : " ");
  return (
    <div className="t bento"><div className="b-griglia contenitore">
      <article className="b-capo"><img src={giorno} alt="La Questura di giorno, con le volanti parcheggiate" /><div><Logo /><h1>Polizia di&nbsp;Stato</h1></div><Cerca /></article>
      <a className="b-den" href="/denuncia"><FileText aria-hidden="true" size={34} /><h2>Fai una denuncia</h2><p>Gli operatori ti accolgono al desk della Questura.</p></a>
      <a className="b-col" href="/prenota"><p className="b-data"><span>{data({ weekday: "long" })}</span><b>{data({ day: "numeric" })}</b><span>{data({ month: "long" })}</span></p><h2>Prenota un colloquio</h2></a>
      <Requisiti2 />
      <article className="b-pra"><Pratica cerca={cerca} /></article>
      <Giornale />
      <a className="b-con" href="/concorso"><img src={fGiuramento} alt="" /><h2>Entra in Polizia</h2></a>
      <article className="b-dom"><h2>Domande frequenti</h2>{RISPOSTE.map(([q, r, t, u]) => <details key={u} name="b-dom"><summary>{q}</summary><p>{r} <a href={u}>{t}</a></p></details>)}</article>
      <a className="b-tel" href="tel:113"><Phone aria-hidden="true" size={34} /><b>113</b><span>Chiama la centrale</span></a>
      <a className="b-urp" href="/urp"><h2>Contatta l’URP</h2><p>Via dei Peccatori N°761</p></a>
      <a className="b-gra" href="/qualifiche"><span className="b-galloni" aria-hidden="true">{["assistente-capo", "ispettore", "commissario"].map((k) => galloni[k] && <img key={k} src={galloni[k]} alt="" />)}</span><h2>Gradi e qualifiche</h2></a>
    </div></div>
  );
}

// 3. Plastico: la Questura in 3D. Trascini per girarla, tocchi un punto e la vista ci vola sopra.
const POSTI = [["denuncia", "Denuncia"], ["colloquio", "Colloquio"], ["armi", "Porto d’armi"], ["concorso", "Concorso"], ["urp", "URP"]];
export function Plastico({ cerca = cercaPratica }) {
  useVeste("plastico");
  const tela = useRef(null), segni = useRef({}), mondo = useRef(null), testo = useRef(null), [id, setId] = useState(null), [luci, setLuci] = useState(false), [rotto, setRotto] = useState(false), n = useNotizie();
  useEffect(() => { let via = false; import("./plastico.js").then(({ plastico }) => { if (via) return; try { mondo.current = plastico(tela.current, segni.current, { fermo: quieto() }); } catch { setRotto(true); } }).catch(() => setRotto(true)); return () => { via = true; mondo.current?.chiudi(); mondo.current = null; }; }, []);
  const vai = (k) => { setId(k); mondo.current?.vai(k); if (k) requestAnimationFrame(() => testo.current?.focus({ preventScroll: innerWidth > 900 })); };
  const s = id && S(id), l = id && LISTE[id];
  return (
    <div className="t plastico">
      <section className="p-mondo" onKeyDown={(e) => e.key === "Escape" && vai(null)}>
        <div className="p-tela">{rotto ? <img src={giorno} alt="La Questura con le volanti parcheggiate" /> : <canvas ref={tela} role="img" aria-label="Plastico in 3D della Questura: trascina per girarlo" />}
          {POSTI.map(([k, t]) => <button key={k} ref={(e) => { segni.current[k] = e; }} type="button" className="p-segno" data-rotto={rotto} data-via={!!id && id !== k} aria-pressed={id === k} onClick={() => vai(id === k ? null : k)}>{t}</button>)}
          <button type="button" className="p-luci" aria-pressed={luci} onClick={() => { setLuci(!luci); mondo.current?.sirene(!luci); }}><Siren aria-hidden="true" size={22} />{luci ? "Spegni i lampeggianti" : "Accendi i lampeggianti"}</button></div>
        <div className="contenitore"><div className="p-testo" key={id || "casa"} data-aperto={!!id}>
          {!s ? <><Logo /><h1>Polizia di&nbsp;Stato</h1><p>Tocca un punto della Questura, oppure cerca quello che ti serve.</p><Cerca /></> : <>
            <button type="button" className="p-torna" onClick={() => vai(null)}><ArrowLeft aria-hidden="true" size={20} />Tutta la Questura</button>
            <h2 ref={testo} tabIndex={-1}>{s.nome}</h2>{l ? <ul className="p-voci">{l.voci.map((v) => <li key={v}>{v}</li>)}</ul> : s.testo.map((t) => <p key={t}>{t}</p>)}<a className="tasto" href={s.href}>{FAI[id]}</a></>}
        </div></div>
      </section>
      <section className="p-pratica contenitore"><Pratica cerca={cerca} /></section>
      <Notizie n={n} quante={4} />
      <section className="n-fondo contenitore"><Domande /><Dove /></section>
    </div>
  );
}

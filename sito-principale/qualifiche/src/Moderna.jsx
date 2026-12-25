import { useEffect, useRef, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import { CalendarDays, ChevronDown, FileText, MapPin, Phone, ShieldCheck, UserPlus } from "lucide-react";
import { Cerca, SERVIZI } from "./Home.jsx";
import giorno from "./foto/giorno.jpg";
import notte from "./foto/notte.jpg";
import logo from "./foto/logo-iprp.png";
import lutto from "./foto/lutto.webp";
import king from "./foto/king.webp";
import giuramento from "./foto/giuramento.webp";
import andolfi from "./foto/andolfi.webp";

export const AZIONI = [["Fai una denuncia", "Denuncia, querela, esposto", "/denuncia", FileText], ["Porto d’armi", "Licenze e richieste", "/porto-armi", ShieldCheck], ["Prenota un colloquio", "Scegli giorno e orario", "/prenota", CalendarDays], ["Entra in Polizia", "Concorso pubblico", "/concorso", UserPlus]];
const STATI = { ricevuta: "Ricevuta", in_lavorazione: "In lavorazione", in_attesa: "In attesa di documenti", conclusa: "Conclusa", respinta: "Respinta" };
const TIPI = { denuncia: "Denuncia", pda: "Porto d’armi", colloquio: "Colloquio" };
const CODICE = /^POL-\d{4}-[A-HJ-NP-Z2-9]{6}$/;
const data = (t) => (t ? new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", year: "numeric" }).format(t) : "");

export async function cercaPratica(codice) {
  const r = await fetch(`/api/pratica/${codice}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

export function Pratica({ cerca }) {
  const [codice, setCodice] = useState(""), [errore, setErrore] = useState(""), [p, setP] = useState(null), [attesa, setAttesa] = useState(false);
  const invia = async (e) => {
    e.preventDefault();
    const c = codice.trim().toUpperCase();
    setP(null);
    if (!CODICE.test(c)) return setErrore("Il codice è fatto così: POL-2026-K7M2QX.");
    setErrore(""); setAttesa(true);
    try { const r = await cerca(c); if (r) setP({ ...r, codice: c }); else setErrore("Nessuna pratica con questo codice. Ricontrollalo."); } catch { setErrore("Il servizio non risponde. Riprova tra poco."); }
    setAttesa(false);
  };
  const passi = p ? [{ stato: "ricevuta", data: p.creatoIl }, ...p.aggiornamenti.filter((a) => a.stato !== "ricevuta")] : [];
  return (
    <div className="pratica">
      <h2>A che punto è la tua pratica?</h2>
      <form onSubmit={invia} noValidate>
        <input aria-label="Codice della pratica" aria-invalid={!!errore} aria-describedby="esito-pratica" placeholder="POL-2026-K7M2QX" maxLength={15} autoComplete="off" autoCapitalize="characters" spellCheck="false" value={codice} onChange={(e) => { setCodice(e.target.value.toUpperCase()); setErrore(""); }} />
        <button type="submit" disabled={attesa}>{attesa ? "Controllo…" : "Controlla"}</button>
      </form>
      <div id="esito-pratica" aria-live="polite">
        {errore ? <p className="errore">{errore}</p> : !p && <p>Trovi il codice nel messaggio ricevuto dopo la richiesta.</p>}
        {p && <><p>{TIPI[p.tipo]}{p.esempio && ", esempio per l’anteprima"}</p><ol className="passi">{passi.map((a, k) => <li key={k} data-ultimo={k === passi.length - 1}><b>{STATI[a.stato]}</b><span>{data(a.data)}</span>{a.nota && <p>{a.nota}</p>}</li>)}</ol></>}
      </div>
    </div>
  );
}

// Requisiti presi dalle pagine Porto d'armi e Concorso del sito.
export const LISTE = {
  armi: { nome: "Porto d’armi", voci: SERVIZI.find((s) => s.id === "armi").requisiti, pronto: "Hai tutto: puoi fare richiesta.", tasto: "Richiedi il porto d’armi", href: "/porto-armi" },
  concorso: { nome: "Concorso", voci: ["Certificato medico di idoneità fisica (anamnestico)", "Almeno 16 anni fuori dal personaggio", "Il personaggio ha almeno 18 anni", "Fedina penale pulita del personaggio"], pronto: "Hai tutto: puoi candidarti.", tasto: "Vai al concorso", href: "/concorso" },
};
export function Requisiti() {
  const [k, setK] = useState("armi"), [fatti, setFatti] = useState({}), l = LISTE[k], n = l.voci.filter((_, i) => fatti[k + i]).length, ok = n === l.voci.length;
  return (
    <section className="requisiti-m contenitore">
      <div><h2>Hai i requisiti?</h2><p>Spunta quello che hai già, prima di fare richiesta.</p>
        <ToggleButtonGroup label="Servizio" value={k} onChange={(v) => v && setK(v)} size="lg">{Object.entries(LISTE).map(([id, x]) => <ToggleButton key={id} value={id} label={x.nome} />)}</ToggleButtonGroup></div>
      <div className="lista" key={k}>
        <ul>{l.voci.map((v, i) => <li key={v}><label><input type="checkbox" checked={!!fatti[k + i]} onChange={(e) => setFatti({ ...fatti, [k + i]: e.target.checked })} /><span>{v}</span></label></li>)}</ul>
        <div className="esito" data-ok={ok}><p role="status">{ok ? l.pronto : `${n} su ${l.voci.length}`}</p><Button label={l.tasto} href={l.href} variant="primary" size="lg" /></div>
      </div>
    </section>
  );
}

const NOTIZIE = [["La Polizia di Stato è in lutto per la scomparsa di Derek Morgan", "11 maggio 2025", lutto], ["Cambio Dirigenti in Questura di Roma", "6 luglio 2024", king], ["Giuramento del Corpo della Polizia di Stato", "13 aprile 2024", giuramento], ["Cambio Dirigenti in Questura di Roma", "5 aprile 2024", andolfi]].map(([titolo, quando, foto]) => ({ titolo, quando, foto }));
// Le notizie si aggiornano da sole leggendo la pagina Notizie del sito.
export function useNotizie() {
  const [l, setL] = useState(NOTIZIE);
  useEffect(() => {
    if (!location.protocol.startsWith("http")) return;
    fetch("/notizie").then((r) => (r.ok ? r.text() : "")).then((h) => {
      const v = [...new DOMParser().parseFromString(h, "text/html").querySelectorAll('.np-sheet[data-tipo="notizia"]')].map((a) => ({ titolo: a.querySelector("h2, h3")?.textContent.trim(), quando: (a.querySelector(".np-cd span, .np-th > span")?.textContent || "").replace(/^Roma, /, "").toLowerCase(), foto: a.querySelector("figure img")?.getAttribute("src")?.replace(/^(?!\/|https?:)/, "/") })).filter((x) => x.titolo && x.foto);
      if (v.length) setL(v.slice(0, 4));
    }).catch(() => {});
  }, []);
  return l;
}

export const RISPOSTE = [
  ["Come richiedo l’autorizzazione per un evento?", "Avvisa il Questore con almeno 3 giorni di preavviso: vale per ogni riunione in luogo pubblico o aperto al pubblico. Puoi farlo prenotando un colloquio.", "Prenota un colloquio", "/prenota"],
  ["Come faccio la licenza armi?", "Servono fedina penale pulita, maggiore età, certificato anamnestico, test balistico e una ragione valida e motivata.", "Vai al porto d’armi", "/porto-armi"],
  ["Come faccio a candidarmi?", "Leggi il bando e compila il modulo di candidatura nella pagina del concorso.", "Vai al concorso", "/concorso"],
];

export function Moderna({ modo = "dark", cerca = cercaPratica }) {
  const [prima, ...altre] = useNotizie();
  return (
    <div className="moderna" data-modo={modo}>
      <section className="apertura contenitore">
        <div className="sinistra-m">
          <img className="logo-m" src={logo} alt="Italian Paradise XI" width="84" height="84" />
          <h1>Polizia di&nbsp;Stato</h1>
          <p>Come possiamo aiutarti?</p>
          <Cerca />
          <ul className="azioni">{AZIONI.map(([t, n, h, I]) => <li key={h}><a href={h}><I aria-hidden="true" size={26} strokeWidth={1.8} /><span><b>{t}</b><small>{n}</small></span></a></li>)}</ul>
        </div>
        <div className="destra-m"><img src={modo === "dark" ? notte : giorno} alt="La Questura con le volanti parcheggiate davanti" /><Pratica cerca={cerca} /></div>
      </section>
      <Requisiti />
      <section className="notizie-m contenitore">
        <header><h2>Notizie</h2><a href="/notizie">Tutte le notizie</a></header>
        <a className="prima" href="/notizie"><img src={prima.foto} alt="" loading="lazy" /><span><b>{prima.titolo}</b><time>{prima.quando}</time></span></a>
        <ul>{altre.map((x) => <li key={x.titolo + x.quando}><a href="/notizie"><img src={x.foto} alt="" loading="lazy" /><span><b>{x.titolo}</b><time>{x.quando}</time></span></a></li>)}</ul>
      </section>
      <section className="fondo-m contenitore">
        <div><h2>Domande frequenti</h2>{RISPOSTE.map(([d, r, t, h]) => <details key={h} name="domande"><summary>{d}<ChevronDown aria-hidden="true" size={22} /></summary><div><p>{r}</p><a href={h}>{t}</a></div></details>)}</div>
        <address><h2>Dove siamo</h2><p><MapPin aria-hidden="true" size={24} />Via dei Peccatori N°761</p><p><Phone aria-hidden="true" size={24} /><a href="tel:113">113</a></p><Button label="Contatta l’URP" href="/urp" variant="secondary" size="lg" /></address>
      </section>
    </div>
  );
}

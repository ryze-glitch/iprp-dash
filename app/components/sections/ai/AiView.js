"use client";

import { BASE } from "@/lib/base";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  FileText,
  Folder,
  Globe,
  LayoutGrid,
  Layers,
  LogOut,
  Megaphone,
  MessageCircle,
  Paperclip,
  Settings,
  Trash2,
  User,
  X,
} from "lucide-react";
import Markdown from "../../ui/Markdown";
import { RankLine } from "../../Rank";
import { openView } from "../../useView";

const MAX = 800;
const MAX_FILE = 60000; // byte: oltre questa dimensione il file non si carica
const MODELLI = [
  { id: "flash", nome: "PDS Flash", desc: "Rapido, per le richieste semplici" },
  { id: "core", nome: "PDS Core", desc: "Bilanciato, per l'uso di ogni giorno" },
  { id: "apex", nome: "PDS Apex", desc: "Avanzato, per le richieste complesse (5 al giorno)" },
];
const LIVELLI = [
  { id: "basso", nome: "Basso" },
  { id: "medio", nome: "Medio" },
  { id: "alto", nome: "Alto" },
  { id: "ultra", nome: "Ultra" },
];
const SCHEDE = [
  { Icon: BookOpen, titolo: "Regolamenti", desc: "Consulta e interpreta i regolamenti interni.", prompt: "Cosa dice il regolamento sul servizio di pattuglia?" },
  { Icon: Megaphone, titolo: "Comunicazioni", desc: "Redigi comunicati e avvisi ufficiali.", prompt: "Scrivi un comunicato ufficiale per l'apertura delle iscrizioni al prossimo corso di formazione." },
  { Icon: FileText, titolo: "Documentazione", desc: "Crea e gestisci documenti operativi.", prompt: "Prepara un modello di verbale operativo da compilare a fine servizio." },
];
const SUGGERIMENTI = ["Chi ha il giorno libero domenica?", "Quali sono i miei ultimi turni?", "Cosa dice l'art. 52 del codice penale?"];
const ESTENSIONI = /\.(txt|md|csv|json|log|tsv)$/i;

const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const corto = (t, n) => (t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t);
const quando = (ts) => new Date(ts).toLocaleDateString("it-IT", { day: "numeric", month: "short" });

function leggi(chiave) {
  try {
    const v = JSON.parse(localStorage.getItem(chiave) || "null");
    return v && typeof v === "object" ? v : null;
  } catch {
    return null;
  }
}
function scrivi(chiave, v) {
  try {
    localStorage.setItem(chiave, JSON.stringify(v));
  } catch {
    /* spazio finito o archivio bloccato: si va avanti senza salvare */
  }
}

// la risposta appare parola per parola, poi compaiono le schede delle persone
function Scrittura({ testo, animare, onFine, onPasso, children }) {
  const parole = useRef(testo.split(/(\s+)/));
  const [n, setN] = useState(animare ? 0 : parole.current.length);
  useEffect(() => {
    const ridotto = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!animare || ridotto) {
      setN(parole.current.length);
      onFine?.();
      return undefined;
    }
    const tot = parole.current.length;
    const passo = Math.max(2, Math.round(tot / 28));
    const id = setInterval(() => {
      setN((v) => {
        const nx = Math.min(tot, v + passo);
        if (nx >= tot) {
          clearInterval(id);
          onFine?.();
        }
        return nx;
      });
    }, 12);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    onPasso?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n]);
  const finito = n >= parole.current.length;
  return (
    <>
      <Markdown text={parole.current.slice(0, n).join("")} />
      {finito ? children : <span className="pi-cursore" aria-hidden="true" />}
    </>
  );
}

function Persone({ lista }) {
  if (!lista?.length) return null;
  return (
    <div className="pi-persone">
      {lista.map((p, k) => (
        <div key={p.nome} className="pi-persona" style={{ "--i": k }}>
          <strong>{p.nome}</strong>
          <RankLine qualifica={p.grado} compact />
          <small>
            {p.giorno ? `Libero ${p.giorno.toLowerCase()}` : "Nessun giorno libero"}
            {p.incarico ? ` · ${p.incarico}` : ""}
          </small>
        </div>
      ))}
    </div>
  );
}

function Fonti({ lista }) {
  if (!lista?.length) return null;
  return (
    <div className="pi-fonti">
      <span>Fonti</span>
      {lista.map((f) => (
        <a key={f.nome} href={f.url} target="_blank" rel="noopener noreferrer">
          <Globe size={12} strokeWidth={2} />
          {f.nome}
        </a>
      ))}
    </div>
  );
}

export default function AiView({ profile }) {
  const chiave = `iprp_pi_${profile?.discordId || "ospite"}`;
  const [vista, setVista] = useState("home"); // home (con la conversazione), arch, imp
  const [msgs, setMsgs] = useState([]);
  const [convId, setConvId] = useState(() => nuovoId());
  const [convs, setConvs] = useState([]);
  const [testo, setTesto] = useState("");
  const [attesa, setAttesa] = useState(false);
  const [restanti, setRestanti] = useState(null);
  const [passo, setPasso] = useState({ testo: "", siti: [], fonti: [] });
  const [modello, setModello] = useState("core");
  const [ragion, setRagion] = useState("medio");
  const [web, setWeb] = useState(false);
  const [allegato, setAllegato] = useState(null);
  const [errFile, setErrFile] = useState("");
  const [menu, setMenu] = useState(false);
  const fine = useRef(null);
  const campo = useRef(null);
  const file = useRef(null);
  const menuRef = useRef(null);
  const pronto = useRef(false);

  // carattere del sito Wrapped (Figtree)
  useEffect(() => {
    if (document.getElementById("font-figtree")) return;
    const l = document.createElement("link");
    l.id = "font-figtree";
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800;900&display=swap";
    document.head.appendChild(l);
  }, []);

  // conversazioni e scelte salvate su questo dispositivo, divise per persona
  useEffect(() => {
    const d = leggi(chiave);
    if (d) {
      if (Array.isArray(d.convs)) setConvs(d.convs);
      if (MODELLI.some((m) => m.id === d.modello)) setModello(d.modello);
      if (LIVELLI.some((l) => l.id === d.ragion)) setRagion(d.ragion);
      if (d.web === true) setWeb(true);
    }
    pronto.current = true;
  }, [chiave]);
  useEffect(() => {
    if (pronto.current) scrivi(chiave, { convs, modello, ragion, web });
  }, [chiave, convs, modello, ragion, web]);

  // chiude il menu dei modelli cliccando fuori o con Esc
  useEffect(() => {
    if (!menu) return undefined;
    const fuori = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenu(false);
    };
    const esc = (e) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", fuori);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", fuori);
      document.removeEventListener("keydown", esc);
    };
  }, [menu]);

  // il campo di scrittura cresce con il testo
  useEffect(() => {
    const c = campo.current;
    if (!c) return;
    c.style.height = "auto";
    c.style.height = `${Math.min(c.scrollHeight, 220)}px`;
  }, [testo, vista]);

  useEffect(() => {
    fine.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, attesa]);

  function salva(id, lista) {
    const salvabili = lista.filter((m) => m.ruolo !== "e").slice(-20);
    if (!salvabili.length) return;
    const titolo = corto(salvabili.find((m) => m.ruolo === "u")?.testo || "Conversazione", 60);
    setConvs((c) => [{ id, titolo, ts: Date.now(), msgs: salvabili }, ...c.filter((x) => x.id !== id)].slice(0, 30));
  }

  async function invia(domanda) {
    const q = String(domanda ?? testo).trim().slice(0, MAX);
    if (!q || attesa) return;
    const storia = msgs.filter((m) => m.ruolo !== "e").slice(-6).map((m) => ({ r: m.ruolo === "u" ? "u" : "a", t: m.testo }));
    const miei = [...msgs, { ruolo: "u", testo: q, file: allegato?.nome }];
    setMsgs(miei);
    setVista("home");
    setTesto("");
    const doc = allegato;
    setAllegato(null);
    setAttesa(true);
    setPasso({ testo: "", siti: [], fonti: [] });
    const id = convId;
    let finali = miei;
    try {
      const res = await fetch(`${BASE}/api/ai`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ domanda: q, storia, web, modello, ragionamento: ragion, allegato: doc ? { nome: doc.nome, testo: doc.testo } : undefined }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        finali = [...miei, { ruolo: "e", testo: j.error || "Non riesco a rispondere in questo momento." }];
      } else {
        // il server manda una riga per ogni passo: cerco su..., fonti trovate, risposta finale
        const lettore = res.body.getReader();
        const dec = new TextDecoder();
        let resto = "";
        let chiuso = false;
        while (!chiuso) {
          const { value, done } = await lettore.read();
          if (done) break;
          resto += dec.decode(value, { stream: true });
          const righe = resto.split("\n");
          resto = righe.pop();
          for (const r of righe) {
            let e;
            try {
              e = JSON.parse(r);
            } catch {
              continue;
            }
            if (e.t === "fase") setPasso((p) => ({ ...p, testo: e.testo }));
            else if (e.t === "web") setPasso((p) => ({ ...p, testo: "Cerco sul web", siti: e.siti || [] }));
            else if (e.t === "fonti") setPasso((p) => ({ ...p, fonti: e.lista || [] }));
            else if (e.t === "errore") {
              finali = [...miei, { ruolo: "e", testo: e.testo || "Non riesco a rispondere in questo momento." }];
              chiuso = true;
            } else if (e.t === "fine") {
              finali = [...miei, { ruolo: "a", testo: e.risposta || "Non ho una risposta.", persone: e.persone || [], fonti: e.fonti || [], modello: e.modello || "" }];
              if (typeof e.restanti === "number") setRestanti(e.restanti);
              chiuso = true;
            }
          }
        }
        if (!chiuso) finali = [...miei, { ruolo: "e", testo: "La risposta si è interrotta: riprova." }];
      }
    } catch {
      finali = [...miei, { ruolo: "e", testo: "Server non raggiungibile: riprova." }];
    }
    setMsgs(finali);
    salva(id, finali);
    setAttesa(false);
  }

  const nuova = () => {
    if (attesa) return;
    setMsgs([]);
    setConvId(nuovoId());
    setAllegato(null);
    setPasso({ testo: "", siti: [], fonti: [] });
    setVista("home");
    setTimeout(() => campo.current?.focus(), 50);
  };
  const apri = (c) => {
    if (attesa) return;
    setMsgs(c.msgs);
    setConvId(c.id);
    setVista("home");
  };
  const cancella = (id) => {
    setConvs((l) => l.filter((x) => x.id !== id));
    if (id === convId && !attesa) {
      setMsgs([]);
      setConvId(nuovoId());
    }
  };
  const compila = (t) => {
    setTesto(t);
    setVista("home");
    setTimeout(() => campo.current?.focus(), 50);
  };

  async function scegliFile(e) {
    const f = e.target.files?.[0];
    e.target.value = "";
    setErrFile("");
    if (!f) return;
    if (!ESTENSIONI.test(f.name)) return setErrFile("Per ora leggo solo file di testo: .txt, .md, .csv, .json.");
    if (f.size > MAX_FILE) return setErrFile("Il file è troppo grande: al massimo 60 KB.");
    try {
      const t = await f.text();
      if (!t.trim()) return setErrFile("Il file è vuoto.");
      setAllegato({ nome: f.name, testo: t });
    } catch {
      setErrFile("Non riesco a leggere il file.");
    }
  }

  const modelloAttivo = MODELLI.find((m) => m.id === modello) || MODELLI[1];
  const inChat = msgs.length > 0 || attesa;
  const recenti = useMemo(() => convs.slice(0, 3), [convs]);

  const compositore = (
    <form
      className="pi-comp"
      onSubmit={(e) => {
        e.preventDefault();
        invia();
      }}
    >
      {allegato ? (
        <div className="pi-allegato">
          <FileText size={14} strokeWidth={2} />
          <span>{allegato.nome}</span>
          <button type="button" aria-label="Togli l'allegato" onClick={() => setAllegato(null)}>
            <X size={13} strokeWidth={2.4} />
          </button>
        </div>
      ) : null}
      <textarea
        ref={campo}
        rows={2}
        value={testo}
        maxLength={MAX}
        placeholder="Scrivi una richiesta…"
        aria-label="Scrivi una richiesta"
        onChange={(e) => setTesto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            invia();
          }
        }}
      />
      {errFile ? <p className="pi-errfile">{errFile}</p> : null}
      <div className="pi-barra">
        <input ref={file} type="file" accept=".txt,.md,.csv,.json,.log,.tsv,text/plain" hidden onChange={scegliFile} />
        <button type="button" className="pi-clip" aria-label="Allega un documento di testo" title="Allega un documento (.txt, .md, .csv, .json)" onClick={() => file.current?.click()}>
          <Paperclip size={18} strokeWidth={1.9} />
        </button>
        <i className="pi-sep" aria-hidden="true" />
        <div className="pi-modelli" ref={menuRef}>
          <button type="button" className="pi-pillola" aria-haspopup="listbox" aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <Layers size={16} strokeWidth={2} />
            {modelloAttivo.nome}
            <ChevronDown size={15} strokeWidth={2.2} />
          </button>
          {menu ? (
            <ul className="pi-menu" role="listbox" aria-label="Modello">
              {MODELLI.map((m) => (
                <li key={m.id} role="option" aria-selected={m.id === modello}>
                  <button
                    type="button"
                    onClick={() => {
                      setModello(m.id);
                      setMenu(false);
                    }}
                  >
                    <span>
                      <strong>{m.nome}</strong>
                      <small>{m.desc}</small>
                    </span>
                    {m.id === modello ? <Check size={16} strokeWidth={2.6} /> : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <i className="pi-sep" aria-hidden="true" />
        <div className="pi-ragion">
          <span id="pi-rag-l">Ragionamento</span>
          <div className="pi-seg" role="radiogroup" aria-labelledby="pi-rag-l">
            {LIVELLI.map((l) => (
              <button key={l.id} type="button" role="radio" aria-checked={l.id === ragion} className={l.id === ragion ? "is-on" : ""} onClick={() => setRagion(l.id)}>
                {l.nome}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" className="pi-invia" disabled={attesa || !testo.trim()} aria-label="Invia">
          <ArrowUp size={20} strokeWidth={2.6} />
        </button>
      </div>
    </form>
  );

  return (
    <div className="pi">
      <aside className="pi-rail" aria-label="Menu PDS Intelligence">
        <div className="pi-logo" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none" stroke="#161616" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round">
            <path d="M10 11 22 7l12 4v11c0 8-5 13-12 16-7-3-12-8-12-16z" />
            <path d="M35 17l1.8 5.2L42 24l-5.2 1.8L35 31l-1.8-5.2L28 24l5.2-1.8z" fill="#161616" stroke="none" />
          </svg>
        </div>
        <nav className="pi-nav">
          <button type="button" aria-label="Nuova conversazione" title="Home: nuova conversazione" aria-current={vista === "home" && !inChat ? "page" : undefined} onClick={nuova}>
            <LayoutGrid size={26} strokeWidth={1.7} />
          </button>
          <button type="button" aria-label="Conversazione" title="Chat" aria-current={vista === "home" && inChat ? "page" : undefined} onClick={() => setVista("home")}>
            <MessageCircle size={26} strokeWidth={1.7} />
          </button>
          <button type="button" aria-label="Archivio" title="Archivio" aria-current={vista === "arch" ? "page" : undefined} onClick={() => setVista("arch")}>
            <Folder size={26} strokeWidth={1.7} />
          </button>
          <button type="button" aria-label="Impostazioni" title="Impostazioni" aria-current={vista === "imp" ? "page" : undefined} onClick={() => setVista("imp")}>
            <Settings size={26} strokeWidth={1.7} />
          </button>
        </nav>
        <button type="button" className="pi-esci" aria-label="Torna alla dashboard" title="Torna alla dashboard" onClick={() => openView("home")}>
          <LogOut size={26} strokeWidth={1.7} />
        </button>
      </aside>

      <section className="pi-main">
        <header className="pi-top">
          <h2>PDS Intelligence</h2>
          <span className="pi-utente" title={profile?.nome || ""} aria-hidden="true">
            <User size={26} strokeWidth={1.7} />
          </span>
        </header>

        {vista === "arch" ? (
          <div className="pi-pagina">
            <h3>Archivio</h3>
            <p className="pi-sotto">Le conversazioni sono salvate solo su questo dispositivo (le ultime 30).</p>
            {convs.length ? (
              <ul className="pi-elenco">
                {convs.map((c, k) => (
                  <li key={c.id} style={{ "--i": k }}>
                    <button type="button" onClick={() => apri(c)}>
                      <MessageCircle size={20} strokeWidth={1.7} />
                      <span>
                        <strong>{c.titolo}</strong>
                        <small>
                          {quando(c.ts)} · {c.msgs.filter((m) => m.ruolo === "u").length} domande
                        </small>
                      </span>
                      <ArrowRight size={18} strokeWidth={1.9} />
                    </button>
                    <button type="button" className="pi-del" aria-label={`Elimina: ${c.titolo}`} onClick={() => cancella(c.id)}>
                      <Trash2 size={17} strokeWidth={1.9} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pi-vuoto">Nessuna conversazione salvata. Le nuove compariranno qui.</p>
            )}
          </div>
        ) : vista === "imp" ? (
          <div className="pi-pagina">
            <h3>Impostazioni</h3>
            <p className="pi-sotto">Valgono per le prossime richieste e restano salvate su questo dispositivo.</p>
            <div className="pi-imp">
              <div>
                <h4>Modello predefinito</h4>
                <div className="pi-scelte">
                  {MODELLI.map((m) => (
                    <button key={m.id} type="button" className={m.id === modello ? "is-on" : ""} aria-pressed={m.id === modello} onClick={() => setModello(m.id)}>
                      <strong>{m.nome}</strong>
                      <small>{m.desc}</small>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h4>Ragionamento</h4>
                <div className="pi-seg pi-seg--lg" role="radiogroup" aria-label="Ragionamento">
                  {LIVELLI.map((l) => (
                    <button key={l.id} type="button" role="radio" aria-checked={l.id === ragion} className={l.id === ragion ? "is-on" : ""} onClick={() => setRagion(l.id)}>
                      {l.nome}
                    </button>
                  ))}
                </div>
                <p className="pi-sotto">Più è alto, più il modello controlla i dati e scrive risposte lunghe. Ultra è più lento.</p>
              </div>
              <div>
                <h4>Ricerca sul web</h4>
                <label className="pi-check">
                  <input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} />
                  <span>Cerca sempre anche sul web (Brocardi, Normattiva)</span>
                </label>
                <p className="pi-sotto">Per le domande di diritto la ricerca parte da sola anche con questa opzione spenta.</p>
              </div>
              <div>
                <h4>Conversazioni salvate</h4>
                <button type="button" className="pi-secondario" disabled={!convs.length} onClick={() => setConvs([])}>
                  <Trash2 size={16} strokeWidth={2} />
                  Cancella tutto l&apos;archivio
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="pi-griglia">
            <div className={`pi-sx${inChat ? " pi-sx--chat" : ""}`}>
              {!inChat ? (
                <div className="pi-saluto">
                  <h3>Come posso assisterti?</h3>
                  <p>Il tuo assistente AI per l&apos;amministrazione della Polizia di Stato RP.</p>
                </div>
              ) : (
                <div className="pi-chat" role="log" aria-live="polite">
                  {msgs.map((m, i) => (
                    <div key={i} className={`pi-msg is-${m.ruolo}`}>
                      {m.ruolo === "u" ? (
                        <>
                          <p>{m.testo}</p>
                          {m.file ? (
                            <small className="pi-file">
                              <FileText size={12} strokeWidth={2} /> {m.file}
                            </small>
                          ) : null}
                        </>
                      ) : m.ruolo === "a" ? (
                        <Scrittura testo={m.testo} animare={i === msgs.length - 1 && !attesa} onPasso={() => fine.current?.scrollIntoView({ block: "end" })}>
                          <Persone lista={m.persone} />
                          <Fonti lista={m.fonti} />
                          {m.modello ? <small className="pi-chi">{m.modello}</small> : null}
                        </Scrittura>
                      ) : (
                        <Markdown text={m.testo} />
                      )}
                    </div>
                  ))}
                  {attesa ? (
                    <div className="pi-msg is-a pi-attesa" aria-label="Sto elaborando">
                      <div className="pi-pensa">
                        <i />
                        <i />
                        <i />
                      </div>
                      {passo.testo ? <p className="pi-passo">{passo.testo}</p> : null}
                      {passo.siti.length ? (
                        <div className="pi-siti">
                          {passo.siti.map((x, k) => (
                            <span key={x} style={{ "--i": k }}>
                              <Globe size={12} strokeWidth={2.2} />
                              {x}
                            </span>
                          ))}
                        </div>
                      ) : null}
                      {passo.fonti.length ? <p className="pi-passo">Trovato: {passo.fonti.join(" · ")}</p> : null}
                    </div>
                  ) : null}
                  <div ref={fine} />
                </div>
              )}

              {compositore}

              {!inChat ? (
                <div className="pi-schede">
                  {SCHEDE.map(({ Icon, titolo, desc, prompt }, k) => (
                    <button key={titolo} type="button" className={`pi-scheda pi-scheda--${k + 1}`} style={{ "--i": k }} onClick={() => compila(prompt)}>
                      <Icon size={42} strokeWidth={1.4} />
                      <h4>{titolo}</h4>
                      <p>{desc}</p>
                      <ArrowRight className="pi-freccia" size={22} strokeWidth={1.9} />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="pi-sotto-chat">
                  {restanti !== null ? <span>{restanti} domande rimaste oggi</span> : null}
                  <span>Risponde con i dati della dashboard e può sbagliare.</span>
                </div>
              )}
              {!inChat ? (
                <div className="pi-sugg">
                  {SUGGERIMENTI.map((t) => (
                    <button key={t} type="button" onClick={() => invia(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="pi-dx">
              <div className="pi-recenti">
                <h3>Conversazioni recenti</h3>
                {recenti.length ? (
                  recenti.map((c, k) => (
                    <button key={c.id} type="button" className="pi-rec" style={{ "--i": k }} onClick={() => apri(c)}>
                      <MessageCircle size={22} strokeWidth={1.6} />
                      <span>{corto(c.titolo, 38)}</span>
                      <ArrowRight size={19} strokeWidth={1.9} />
                    </button>
                  ))
                ) : (
                  <p className="pi-vuoto">Nessuna conversazione ancora. La prima comparirà qui.</p>
                )}
              </div>
              <div className="pi-feat">
                <h3>Assistente AI</h3>
                <p>Supporto intelligente per la gestione amministrativa, operativa e documentale.</p>
                <svg viewBox="0 0 240 180" fill="none" stroke="#fff" strokeWidth="1" aria-hidden="true">
                  <path d="M60 170 230 60M90 180 240 90M120 40 210 20 190 150" />
                </svg>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, BookOpenCheck, CalendarDays, Gavel, Globe, Network, Plus, Sparkles } from "lucide-react";
import Markdown from "../../ui/Markdown";
import { RankLine } from "../../Rank";

const SUGGERIMENTI = [
  { Icon: Network, titolo: "Gerarchia", testo: "Chi ha il giorno libero domenica?" },
  { Icon: Network, titolo: "Organico", testo: "Quanti funzionari e quanti addetti ci sono?" },
  { Icon: BookOpenCheck, titolo: "Regolamento", testo: "Cosa dice il regolamento sul servizio di pattuglia?" },
  { Icon: CalendarDays, titolo: "I miei turni", testo: "Quali sono i miei ultimi turni?" },
  { Icon: Gavel, titolo: "Diritto (cerca sul web)", testo: "Cosa dice l'art. 52 del codice penale sulla legittima difesa?" },
  { Icon: Network, titolo: "Vertice", testo: "Chi è il Dirigente Generale?" },
];
const MAX = 400;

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
      {finito ? children : <span className="ai-cursore" aria-hidden="true" />}
    </>
  );
}

function Persone({ lista }) {
  if (!lista?.length) return null;
  return (
    <div className="ai-persone">
      {lista.map((p) => (
        <div key={p.nome} className="ai-persona" style={{ "--i": lista.indexOf(p) }}>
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
    <div className="ai-fonti">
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

export default function AiView() {
  const [msgs, setMsgs] = useState([]);
  const [testo, setTesto] = useState("");
  const [attesa, setAttesa] = useState(false);
  const [restanti, setRestanti] = useState(null);
  const [passo, setPasso] = useState({ testo: "", siti: [], fonti: [] });
  const [web, setWeb] = useState(false);
  const fine = useRef(null);

  useEffect(() => {
    fine.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, attesa]);

  async function invia(domanda) {
    const q = String(domanda ?? testo).trim().slice(0, MAX);
    if (!q || attesa) return;
    const storia = msgs.slice(-6).map((m) => ({ r: m.ruolo === "u" ? "u" : "a", t: m.testo }));
    setMsgs((l) => [...l, { ruolo: "u", testo: q }]);
    setTesto("");
    setAttesa(true);
    setPasso({ testo: "", siti: [], fonti: [] });
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ domanda: q, storia, web }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        setMsgs((l) => [...l, { ruolo: "e", testo: j.error || "Non riesco a rispondere in questo momento." }]);
      } else {
        // il server manda una riga per ogni passo: cerco su..., fonti trovate, risposta finale
        const lettore = res.body.getReader();
        const dec = new TextDecoder();
        let resto = "";
        let finito = false;
        while (!finito) {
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
              setMsgs((l) => [...l, { ruolo: "e", testo: e.testo || "Non riesco a rispondere in questo momento." }]);
              finito = true;
            } else if (e.t === "fine") {
              setMsgs((l) => [...l, { ruolo: "a", testo: e.risposta || "Non ho una risposta.", persone: e.persone || [], fonti: e.fonti || [] }]);
              if (typeof e.restanti === "number") setRestanti(e.restanti);
              finito = true;
            }
          }
        }
        if (!finito) setMsgs((l) => [...l, { ruolo: "e", testo: "La risposta si è interrotta: riprova." }]);
      }
    } catch {
      setMsgs((l) => [...l, { ruolo: "e", testo: "Server non raggiungibile: riprova." }]);
    }
    setAttesa(false);
  }

  const nuova = () => {
    if (attesa) return;
    setMsgs([]);
    setPasso({ testo: "", siti: [], fonti: [] });
  };

  return (
    <div className="ai2">
      <div className="ai2-pannello">
        <header className="ai2-testa">
          <span className="ai2-orb is-sm" aria-hidden="true">
            <Sparkles size={16} strokeWidth={2} />
          </span>
          <div>
            <strong>Assistente PDS</strong>
            <small>
              <i /> Sola lettura · dati della dashboard
            </small>
          </div>
          <div className="ai2-testa-dx">
            {restanti !== null ? <span className="ai2-badge">{restanti} domande oggi</span> : null}
            <button type="button" className="ai2-nuova" onClick={nuova} disabled={!msgs.length || attesa} title="Nuova conversazione">
              <Plus size={14} strokeWidth={2.2} />
              Nuova
            </button>
          </div>
        </header>

        <div className="ai2-chat" role="log" aria-live="polite">
          {!msgs.length ? (
            <div className="ai2-vuoto">
              <span className="ai2-orb" aria-hidden="true">
                <Sparkles size={30} strokeWidth={1.7} />
              </span>
              <h3>Come posso aiutarti?</h3>
              <p>Cerco nella Gerarchia, nel Regolamento e tra i tuoi turni e rapporti. Per le domande di diritto posso anche cercare sul web.</p>
              <div className="ai2-sugg">
                {SUGGERIMENTI.map(({ Icon, titolo, testo: t }, k) => (
                  <button key={t} type="button" style={{ "--i": k }} onClick={() => invia(t)}>
                    <span className="ai2-sugg-ic">
                      <Icon size={16} strokeWidth={1.9} />
                    </span>
                    <span>
                      <b>{titolo}</b>
                      <em>{t}</em>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {msgs.map((m, i) => (
            <div key={i} className={`ai2-riga is-${m.ruolo}`}>
              {m.ruolo !== "u" ? (
                <span className={`ai2-orb is-xs${m.ruolo === "e" ? " is-err" : ""}`} aria-hidden="true">
                  <Sparkles size={13} strokeWidth={2} />
                </span>
              ) : null}
              <div className="ai-msg-corpo">
                {m.ruolo === "u" ? (
                  <p>{m.testo}</p>
                ) : m.ruolo === "a" ? (
                  <Scrittura testo={m.testo} animare={i === msgs.length - 1} onPasso={() => fine.current?.scrollIntoView({ block: "end" })}>
                    <Persone lista={m.persone} />
                    <Fonti lista={m.fonti} />
                  </Scrittura>
                ) : (
                  <Markdown text={m.testo} />
                )}
              </div>
            </div>
          ))}
          {attesa ? (
            <div className="ai2-riga is-a">
              <span className="ai2-orb is-xs is-gira" aria-hidden="true">
                <Sparkles size={13} strokeWidth={2} />
              </span>
              <div className="ai-msg-corpo ai-attesa" aria-label="Sto cercando">
                <div className="ai-pensa">
                  <i />
                  <i />
                  <i />
                </div>
                {passo.testo ? <p className="ai-passo">{passo.testo}</p> : null}
                {passo.siti.length ? (
                  <div className="ai-siti">
                    {passo.siti.map((x, k) => (
                      <span key={x} style={{ "--i": k }}>
                        <Globe size={12} strokeWidth={2} />
                        {x}
                      </span>
                    ))}
                  </div>
                ) : null}
                {passo.fonti.length ? <p className="ai-passo">Trovato: {passo.fonti.join(" · ")}</p> : null}
              </div>
            </div>
          ) : null}
          <div ref={fine} />
        </div>

        <form
          className="ai2-form"
          onSubmit={(e) => {
            e.preventDefault();
            invia();
          }}
        >
          <textarea
            value={testo}
            maxLength={MAX}
            rows={Math.min(4, testo.split("\n").length)}
            placeholder="Scrivi una domanda…"
            onChange={(e) => setTesto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                invia();
              }
            }}
          />
          <div className="ai2-barra">
            <button type="button" className={`ai-web${web ? " is-on" : ""}`} aria-pressed={web} title="Cerca anche sul web (Brocardi, Normattiva)" onClick={() => setWeb((v) => !v)}>
              <Globe size={14} strokeWidth={2} />
              Cerca sul web
            </button>
            <span className="ai2-conta">{testo.length}/{MAX}</span>
            <button type="submit" className="ai2-invia" disabled={attesa || !testo.trim()} aria-label="Invia">
              <ArrowUp size={18} strokeWidth={2.4} />
            </button>
          </div>
        </form>
      </div>
      <p className="ai-nota">Risponde solo con i dati della dashboard e può sbagliare: controlla le cose importanti.</p>
    </div>
  );
}

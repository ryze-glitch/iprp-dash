"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Globe, Plus } from "lucide-react";
import Markdown from "../../ui/Markdown";
import { RankLine } from "../../Rank";

const SUGGERIMENTI = [
  "Chi ha il giorno libero domenica?",
  "Quanti funzionari e addetti ci sono?",
  "Cosa dice il regolamento sul servizio di pattuglia?",
  "Quali sono i miei ultimi turni?",
  "Cosa dice l'art. 52 del codice penale?",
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
  const domande = msgs.filter((m) => m.ruolo === "u").length;

  // stesso carattere del sito Wrapped (Figtree)
  useEffect(() => {
    if (document.getElementById("font-figtree")) return;
    const l = document.createElement("link");
    l.id = "font-figtree";
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700;800;900&display=swap";
    document.head.appendChild(l);
  }, []);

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
    <div className="aw">
      <div className="aw-sfondo" aria-hidden="true">
        <i className="b1" />
        <i className="b2" />
        <i className="b3" />
      </div>
      <div className="aw-card">
        <div className="aw-prog" aria-hidden="true">
          {Array.from({ length: 12 }, (_, k) => (
            <i key={k} className={k <= domande ? "on" : ""} />
          ))}
        </div>
        <div className="aw-ctl">
          {restanti !== null ? <span className="aw-conta">{restanti} oggi</span> : null}
          <button type="button" className={`aw-tondo${web ? " is-on" : ""}`} aria-pressed={web} title="Cerca anche sul web (Brocardi, Normattiva)" onClick={() => setWeb((v) => !v)}>
            <Globe size={17} strokeWidth={2.2} />
          </button>
          <button type="button" className="aw-tondo" onClick={nuova} disabled={!msgs.length || attesa} title="Nuova conversazione">
            <Plus size={19} strokeWidth={2.4} />
          </button>
        </div>

        <div className="aw-chat" role="log" aria-live="polite">
          {!msgs.length ? (
            <div className="aw-vuoto">
              <img src="/icon-512.png" alt="" width={104} height={104} />
              <h3>Chiedimi tutto sulla dashboard</h3>
              <p>Gerarchia, regolamento, turni e rapporti. Per il diritto cerco anche sul web.</p>
              <div className="aw-sugg">
                {SUGGERIMENTI.map((t, k) => (
                  <button key={t} type="button" style={{ "--i": k }} onClick={() => invia(t)}>
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {msgs.map((m, i) => (
            <div key={i} className={`aw-msg is-${m.ruolo}`}>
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
          ))}
          {attesa ? (
            <div className="aw-msg is-a aw-attesa" aria-label="Sto cercando">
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
                      <Globe size={12} strokeWidth={2.2} />
                      {x}
                    </span>
                  ))}
                </div>
              ) : null}
              {passo.fonti.length ? <p className="ai-passo">Trovato: {passo.fonti.join(" · ")}</p> : null}
            </div>
          ) : null}
          <div ref={fine} />
        </div>

        <form
          className="aw-form"
          onSubmit={(e) => {
            e.preventDefault();
            invia();
          }}
        >
          <input
            value={testo}
            maxLength={MAX}
            placeholder="Scrivi una domanda…"
            enterKeyHint="send"
            onChange={(e) => setTesto(e.target.value)}
          />
          <button type="submit" className="aw-invia" disabled={attesa || !testo.trim()} aria-label="Invia">
            <ArrowUp size={20} strokeWidth={2.8} />
          </button>
        </form>
        <p className="aw-piede">Risponde con i dati della dashboard e può sbagliare.</p>
      </div>
    </div>
  );
}

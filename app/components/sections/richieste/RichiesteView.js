"use client";

import { BASE } from "@/lib/base";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, ArrowRight, Check, ClipboardCheck, Clock, Lock, RefreshCw, Search, UserCheck, X } from "lucide-react";
import { api } from "@/lib/db";
import { logAction } from "@/lib/audit";
import { fmtTimestamp } from "@/lib/dates";
import { isValutatore } from "@/lib/hr";
import { Badge, Dialog, EmptyState, Status } from "../../ui/Kit";

// Richieste del modulo "Richiesta Gerarchia". I dati stanno nel Worker gerarchia-richieste, che all'esito
// aggiorna anche il foglio della Gerarchia e il messaggio su Discord.
const TIPI = { inserimento: "Inserimento in Gerarchia", qualifica: "Aggiornamento Qualifica", giorno: "Modifica Giorno Libero" };
const ESITI = { approvata: { label: "Approvata", tone: "ok" }, respinta: { label: "Respinta", tone: "danger" } };
const OGNI_MS = 30000;
const PAGINA = 30;

const quando = (sec) => fmtTimestamp(sec * 1000);

// Insegne o calendari: uno per l'inserimento, prima e dopo per i cambi.
function Figure({ r }) {
  const cambio = r.figure.length > 1;
  return (
    <div className="rg-figure" aria-hidden="true">
      {r.figure.map((f, i) => (
        <span key={i} className={cambio && i === 0 ? "is-prima" : undefined}>
          {i ? <ArrowRight size={18} strokeWidth={2} /> : null}
          <img src={`${BASE}/assets/insegne/${f}.webp`} alt="" width={64} height={64} />
        </span>
      ))}
    </div>
  );
}

function Voci({ r }) {
  return (
    <dl className="rg-voci">
      {r.voci.map(([k, v, nuovo]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={nuovo ? "is-nuovo" : undefined}>{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function Conferma({ r, esito, profile, onClose, onFatto }) {
  const [status, setStatus] = useState(null);
  const approva = esito === "approvata";
  const occupato = status?.kind === "busy";
  const chiudi = useCallback(() => {
    if (!occupato) onClose();
  }, [occupato, onClose]);

  async function invia() {
    setStatus({ kind: "busy", text: approva ? "Aggiorno il foglio e Discord…" : "Aggiorno Discord…" });
    try {
      const out = await api("/api/gerarchia", { id: r.id, esito });
      if (out.errore === "blocco") return setStatus({ kind: "error", text: `Il foglio ha bloccato l'approvazione: ${out.motivo}` });
      if (out.errore === "valutata") {
        onFatto(out.richiesta, { kind: "warn", text: `Già ${ESITI[out.richiesta.stato].label.toLowerCase()} da ${out.richiesta.val}.` });
        return onClose();
      }
      if (out.errore) return setStatus({ kind: "error", text: "Richiesta non trovata: aggiorna l'elenco." });
      const n = out.richiesta;
      logAction(profile, "gerarchia", `${ESITI[esito].label} la richiesta di ${r.nome}`, { detail: `${TIPI[r.tipo]}: ${r.voci.map(([, v]) => v).join(", ")}`, view: "richieste" });
      onFatto(
        n,
        n.foglio === "manuale"
          ? { kind: "warn", text: `Richiesta di ${n.nome} approvata, ma il foglio va aggiornato a mano: ${n.fnote}` }
          : { kind: "ok", text: `Richiesta di ${n.nome} ${approva ? "approvata" : "respinta"}. ${n.foglio === "ok" ? "Foglio aggiornato. " : ""}${n.senzaMessaggio ? "Il messaggio su Discord non c'è più, quindi lì non cambia nulla." : "Messaggio su Discord aggiornato."}` }
      );
      onClose();
    } catch (e) {
      setStatus({ kind: "error", text: e.code === "permission-denied" ? "Non sei tra i valutatori." : "Non è andata a buon fine: aggiorna l'elenco e riprova." });
    }
  }

  return (
    <Dialog title={approva ? "Approvi la richiesta?" : "Respingi la richiesta?"} kicker={TIPI[r.tipo]} onClose={chiudi}>
      <div className="rg-conferma">
        <strong>{r.nome}</strong>
        <Figure r={r} />
        <Voci r={r} />
        <p className="hr-hint">{approva ? "Il foglio della Gerarchia e il messaggio su Discord si aggiornano da soli." : "Il foglio non cambia. Il messaggio su Discord diventa Respinta."}</p>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={chiudi} disabled={occupato}>
            Annulla
          </button>
          <button type="button" className={`rg-btn is-${esito}`} onClick={invia} disabled={occupato} autoFocus>
            {approva ? <Check size={15} strokeWidth={2.4} /> : <X size={15} strokeWidth={2.4} />}
            {approva ? "Approva" : "Respingi"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function Scheda({ r, onValuta, bloccata }) {
  const attesa = r.stato === "attesa";
  return (
    <li className="rec-card rg-scheda">
      <div className="rg-chi">
        <span className="rg-tipo">{TIPI[r.tipo]}</span>
        <strong>{r.nome || "—"}</strong>
        <div className="rec-card-meta">
          <span>
            <Clock size={12} strokeWidth={2} /> {quando(r.ts)}
          </span>
          {r.did ? <span>ID {r.did}</span> : null}
        </div>
      </div>
      <Figure r={r} />
      <Voci r={r} />
      {attesa ? (
        <div className="rg-tasti">
          <button type="button" className="rg-btn is-approvata" onClick={() => onValuta(r, "approvata")} disabled={bloccata}>
            <Check size={15} strokeWidth={2.4} />
            Approva
          </button>
          <button type="button" className="rg-btn is-respinta" onClick={() => onValuta(r, "respinta")} disabled={bloccata}>
            <X size={15} strokeWidth={2.4} />
            Respingi
          </button>
        </div>
      ) : (
        <div className="rg-esito">
          <Badge tone={ESITI[r.stato].tone}>{ESITI[r.stato].label}</Badge>
          <div className="rec-card-meta">
            {r.val ? (
              <span>
                <UserCheck size={12} strokeWidth={2} /> {r.val}
              </span>
            ) : null}
            {r.vts ? <span>{quando(r.vts)}</span> : null}
            {r.foglio === "manuale" ? (
              <span className="rg-mano" title={r.fnote}>
                <AlertTriangle size={12} strokeWidth={2} /> Foglio da aggiornare a mano
              </span>
            ) : null}
          </div>
        </div>
      )}
    </li>
  );
}

export default function RichiesteView({ profile }) {
  const puo = isValutatore(profile.discordId);
  const [tutte, setTutte] = useState(null);
  const [fatte, setFatte] = useState({}); // esiti appena dati: l'elenco del server ci mette fino a un minuto
  const [errore, setErrore] = useState("");
  const [carica, setCarica] = useState(false);
  const [tab, setTab] = useState("attesa");
  const [tipo, setTipo] = useState("");
  const [q, setQ] = useState("");
  const [quante, setQuante] = useState(PAGINA);
  const [scelta, setScelta] = useState(null);
  const [avviso, setAvviso] = useState(null);

  const leggi = useCallback(async () => {
    setCarica(true);
    try {
      setTutte((await api("/api/gerarchia", {})).richieste);
      setErrore("");
    } catch (e) {
      setErrore(e.code === "permission-denied" ? "Non sei tra i valutatori." : "Elenco non raggiungibile: riprovo da solo tra poco.");
    }
    setCarica(false);
  }, []);

  useEffect(() => {
    if (!puo) return undefined;
    leggi();
    const t = setInterval(() => {
      if (!document.hidden) leggi();
    }, OGNI_MS);
    return () => clearInterval(t);
  }, [puo, leggi]);

  const elenco = useMemo(() => (tutte || []).map((r) => (r.stato === "attesa" && fatte[r.id]) || r), [tutte, fatte]);
  const attesa = elenco.filter((r) => r.stato === "attesa").length;
  const visibili = useMemo(() => {
    const t = q.trim().toLowerCase();
    const l = elenco.filter((r) => (tab === "attesa") === (r.stato === "attesa") && (!tipo || r.tipo === tipo) && (!t || r.nome.toLowerCase().includes(t)));
    // in attesa: prima chi aspetta da più tempo; valutate: prima le ultime
    return tab === "attesa" ? l.sort((a, b) => a.ts - b.ts) : l.sort((a, b) => (b.vts || b.ts) - (a.vts || a.ts));
  }, [elenco, tab, tipo, q]);

  if (!puo) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>Le richieste della Gerarchia le valutano solo i Responsabili Gerarchia.</p>
      </div>
    );
  }

  const cambiaTab = (k) => {
    setTab(k);
    setQuante(PAGINA);
  };

  return (
    <div className="section">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {[
            ["attesa", "In attesa", attesa],
            ["valutate", "Valutate", elenco.length - attesa],
          ].map(([k, label, n]) => (
            <button key={k} type="button" className={`tab${tab === k ? " is-active" : ""}`} role="tab" aria-selected={tab === k} onClick={() => cambiaTab(k)}>
              {label} {n ? <span>{n}</span> : null}
            </button>
          ))}
        </div>
        <button type="button" className="btn-ghost is-small" onClick={leggi} disabled={carica}>
          <RefreshCw size={13} strokeWidth={2} className={carica ? "spin" : undefined} />
          Aggiorna
        </button>
      </div>
      <div className="audit-filters">
        <label className="search-box">
          <Search size={14} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca per nome" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="select-box" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo di richiesta">
          <option value="">Tutti i tipi</option>
          {Object.entries(TIPI).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite">
        <Status status={errore ? { kind: "error", text: errore } : avviso} />
      </div>
      {tutte === null ? (
        errore ? null : <p className="tb-empty">Caricamento…</p>
      ) : !visibili.length ? (
        <EmptyState
          icon={ClipboardCheck}
          title={q || tipo ? "Nessuna richiesta trovata" : tab === "attesa" ? "Nessuna richiesta in attesa" : "Nessuna richiesta valutata"}
          text={q || tipo ? "Prova a cambiare i filtri." : tab === "attesa" ? "Quelle inviate dal modulo compaiono qui da sole." : "Qui resta lo storico di quelle approvate e respinte."}
        />
      ) : (
        <ul className="rec-list">
          {visibili.slice(0, quante).map((r) => (
            <Scheda key={r.id} r={r} bloccata={Boolean(profile.preview)} onValuta={(x, esito) => setScelta({ r: x, esito })} />
          ))}
        </ul>
      )}
      {visibili.length > quante ? (
        <button type="button" className="btn-ghost rg-altre" onClick={() => setQuante((n) => n + PAGINA)}>
          Mostra altre {Math.min(PAGINA, visibili.length - quante)}
        </button>
      ) : null}
      <AnimatePresence>
        {scelta ? (
          <Conferma
            key={scelta.r.id}
            {...scelta}
            profile={profile}
            onClose={() => setScelta(null)}
            onFatto={(n, a) => {
              setFatte((f) => ({ ...f, [n.id]: n }));
              setAvviso(a);
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

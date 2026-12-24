"use client";

import { useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { arrayUnion, doc, getDoc, serverTimestamp, Timestamp, updateDoc } from "@/lib/db";
import { Clock, Inbox, Search, UserCheck } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { fmtTimestamp, tsMillis } from "@/lib/dates";
import { Badge, Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import { useCollection } from "../../ui/useCollection";

// Pratiche inviate dai cittadini allo Sportello di polizia-iprp.com. Qui c'è solo lo stato:
// il testo della richiesta arriva nei canali Discord.
const TIPI = { denuncia: "Denuncia", pda: "Porto d'armi", colloquio: "Colloquio" };
const STATI = {
  ricevuta: { label: "Ricevuta", tone: "info" },
  in_lavorazione: { label: "In lavorazione", tone: "warn" },
  in_attesa: { label: "In attesa di documenti", tone: "warn" },
  conclusa: { label: "Conclusa", tone: "ok" },
  respinta: { label: "Respinta", tone: "danger" },
};
const APERTE = ["ricevuta", "in_lavorazione", "in_attesa"];
const CODICE = /^POL-\d{4}-[A-HJ-NP-Z2-9]{6}$/;
const pulisci = (v) => v.toUpperCase().replace(/[#\s]/g, "").replace(/[‐‑–—]/g, "-");

function giorniFerma(p) {
  const ultimo = tsMillis(p.aggiornatoIl) || tsMillis(p.creatoIl);
  return APERTE.includes(p.stato) && ultimo ? Math.floor((Date.now() - ultimo) / 86400000) : 0;
}

function Dettaglio({ p, profile, onClose }) {
  const [stato, setStato] = useState(p.stato);
  const [nota, setNota] = useState("");
  const [status, setStatus] = useState(null);
  const invariata = stato === p.stato && !nota.trim();

  async function salva(prendi = false) {
    const nuovo = prendi ? "in_lavorazione" : stato;
    setStatus({ kind: "busy", text: "Salvataggio…" });
    try {
      await updateDoc(doc(db, "pratiche", p.id), {
        stato: nuovo,
        aggiornatoIl: serverTimestamp(),
        aggiornamenti: arrayUnion({ stato: nuovo, nota: nota.trim().slice(0, 300), agente: profile.nome, data: Timestamp.now() }),
        ...(prendi ? { assegnataA: profile.nome } : {}),
      });
      logAction(profile, "sportello", `${prendi ? "Presa in carico" : "Aggiornata"} la pratica ${p.id}`, { detail: STATI[nuovo].label, view: "pratiche" });
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito: riprova." });
    }
  }

  return (
    <Dialog title={p.id} kicker={TIPI[p.tipo] || "Pratica"} onClose={onClose} wide>
      <div className="hr-card is-plain">
        <div className="rec-card-meta">
          <Badge tone={STATI[p.stato]?.tone}>{STATI[p.stato]?.label || p.stato}</Badge>
          <span>
            <Clock size={12} strokeWidth={2} /> Ricevuta il {fmtTimestamp(p.creatoIl)}
          </span>
          <span>
            <UserCheck size={12} strokeWidth={2} /> {p.assegnataA ? `In carico a ${p.assegnataA}` : "Non assegnata"}
          </span>
        </div>
        <Field label="Stato">
          <select value={stato} onChange={(e) => setStato(e.target.value)}>
            {Object.entries(STATI).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nota visibile al cittadino (facoltativa)">
          <textarea rows={3} maxLength={300} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="es. Presentati in Questura con un documento." />
        </Field>
        <Status status={status} />
        <div className="hr-actions">
          {!p.assegnataA && APERTE.includes(p.stato) ? (
            <button type="button" className="btn-ghost" onClick={() => salva(true)} disabled={status?.kind === "busy"}>
              Prendi in carico
            </button>
          ) : null}
          <button type="button" className="btn-accent" onClick={() => salva()} disabled={invariata || status?.kind === "busy"}>
            Aggiorna pratica
          </button>
        </div>
        {(p.aggiornamenti || []).length ? (
          <ul className="rec-list">
            {[...p.aggiornamenti].reverse().map((a, i) => (
              <li key={i} className="rec-card">
                <div className="rec-card-meta">
                  <Badge tone={STATI[a.stato]?.tone}>{STATI[a.stato]?.label || a.stato}</Badge>
                  <span>{a.agente}</span>
                  <span>{a.data ? fmtTimestamp(a.data) : ""}</span>
                </div>
                {a.nota ? <p className="rec-card-text">{a.nota}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Dialog>
  );
}

export default function PraticheView({ profile }) {
  const tutte = useCollection("pratiche", [], [], { sort: "creatoIl" });
  const [tab, setTab] = useState("aperte");
  const [tipo, setTipo] = useState("");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const [esito, setEsito] = useState(null);

  const cerca = pulisci(q);
  const lista = useMemo(
    () =>
      (tutte || []).filter(
        (p) => (cerca ? p.id.includes(cerca) : tab === "aperte" ? APERTE.includes(p.stato) : !APERTE.includes(p.stato)) && (!tipo || p.tipo === tipo)
      ),
    [tutte, tab, tipo, cerca]
  );
  const aperte = (tutte || []).filter((p) => APERTE.includes(p.stato)).length;
  const corrente = sel ? (tutte || []).find((p) => p.id === sel.id) || sel : null;

  // Le pratiche di prima del passaggio si recuperano scrivendo il codice completo.
  async function recupera(e) {
    e.preventDefault();
    if (!CODICE.test(cerca)) return setEsito({ kind: "error", text: "Scrivi il codice completo, es. POL-2026-K7M2QX." });
    setEsito({ kind: "busy", text: "Ricerca…" });
    try {
      const d = await getDoc(doc(db, "pratiche", cerca));
      if (!d.exists()) return setEsito({ kind: "error", text: "Nessuna pratica con questo codice." });
      setEsito(null);
      setSel({ id: d.id, ...d.data() });
    } catch {
      setEsito({ kind: "error", text: "Ricerca non riuscita: riprova." });
    }
  }

  return (
    <div className="section">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {[
            ["aperte", "Aperte", aperte],
            ["chiuse", "Concluse e respinte", 0],
          ].map(([k, label, n]) => (
            <button key={k} className={`tab${tab === k ? " is-active" : ""}`} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {label} {n ? <span>{n}</span> : null}
            </button>
          ))}
        </div>
      </div>
      <form className="audit-filters" onSubmit={recupera}>
        <label className="search-box">
          <Search size={14} strokeWidth={1.9} />
          <input
            type="search"
            placeholder="Cerca per codice"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setEsito(null);
            }}
          />
        </label>
        <select className="select-box" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="Tipo di pratica">
          <option value="">Tutti i tipi</option>
          {Object.entries(TIPI).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </form>
      <Status status={esito} />
      {tutte === null ? (
        <p className="tb-empty">Caricamento…</p>
      ) : !lista.length ? (
        <EmptyState
          icon={Inbox}
          title={cerca ? "Nessuna pratica in elenco" : tab === "aperte" ? "Nessuna pratica aperta" : "Archivio vuoto"}
          text={cerca ? "Se è una pratica vecchia scrivi il codice completo e premi Invio." : "Le richieste inviate dallo Sportello compaiono qui da sole."}
        />
      ) : (
        <ul className="rec-list">
          {lista.map((p) => {
            const ferma = giorniFerma(p);
            return (
              <li key={p.id}>
                <button type="button" className="rec-card is-clickable pratica-riga" onClick={() => setSel(p)}>
                  <div className="rec-card-head">
                    <div>
                      <span className="rec-code">{p.id}</span>
                      <strong>{TIPI[p.tipo] || "Pratica"}</strong>
                    </div>
                    <Badge tone={STATI[p.stato]?.tone}>{STATI[p.stato]?.label || p.stato}</Badge>
                  </div>
                  <div className="rec-card-meta">
                    <span>
                      <Clock size={12} strokeWidth={2} /> {fmtTimestamp(p.creatoIl)}
                    </span>
                    <span>
                      <UserCheck size={12} strokeWidth={2} /> {p.assegnataA || "Non assegnata"}
                    </span>
                    {ferma >= 2 ? <span>Ferma da {ferma} giorni</span> : null}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="hr-hint">Qui si gestisce solo lo stato: il testo delle richieste è nei canali Discord.</p>
      <AnimatePresence>{corrente ? <Dettaglio key={corrente.id} p={corrente} profile={profile} onClose={() => setSel(null)} /> : null}</AnimatePresence>
    </div>
  );
}

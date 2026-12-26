"use client";

import { BASE } from "@/lib/base";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, CalendarCheck, Check, Clock, Lock, RefreshCw, Search, UserCheck, X } from "lucide-react";
import { api } from "@/lib/db";
import { logAction } from "@/lib/audit";
import { fmtTimestamp, isoDay } from "@/lib/dates";
import { isValutatore } from "@/lib/hr";
import { Badge, Dialog, EmptyState, Status } from "../../ui/Kit";

// Appuntamenti del modulo "Prenotazioni Questura". I dati stanno nel Worker prenotazioni-questura, che
// all'esito aggiorna anche il messaggio su Discord.
const SERVIZI = {
  colloquio: "Colloquio di Lavoro",
  "richiesta-armi": "Richiesta Licenza Armi",
  "rilascio-armi": "Rilascio Licenza Armi",
  denuncia: "Denuncia, Querela, Esposto",
  urp: "Sportello URP",
  questore: "Colloquio con il Questore",
};
const ESITI = { confermata: { label: "Confermata", tone: "ok" }, rifiutata: { label: "Rifiutata", tone: "danger" } };
const CLASSE = { confermata: "is-approvata", rifiutata: "is-respinta" };
const OGNI_MS = 30000;
const PAGINA = 30;

const quando = (sec) => fmtTimestamp(sec * 1000);

// Cose da guardare prima di confermare: il modulo accetta qualsiasi giorno.
function avvisoGiorno(p) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.data)) return "";
  if (p.data < isoDay()) return "Giorno già passato";
  const g = new Date(`${p.data}T12:00:00Z`).getUTCDay();
  return g === 6 ? "Cade di sabato" : g === 0 ? "Cade di domenica" : "";
}

function Dati({ p }) {
  const avviso = p.stato === "attesa" ? avvisoGiorno(p) : "";
  const voci = [
    ["Data della prenotazione", p.giorno, "is-forte", avviso],
    ["Fascia oraria", p.ora, "is-forte"],
    ["Numero di telefono", p.telefono],
    ["Data di nascita", p.nascita],
    ["ID Discord", p.did, "", p.did && !p.didValido ? "Non è un ID valido" : ""],
  ];
  return (
    <dl className="pq-dati">
      {voci.map(([k, v, classe, nota]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={classe || undefined}>
            {v || "—"}
            {nota ? (
              <span className="pq-nota">
                <AlertTriangle size={12} strokeWidth={2} aria-hidden="true" /> {nota}
              </span>
            ) : null}
          </dd>
        </div>
      ))}
      {p.note ? (
        <div className="is-larga">
          <dt>Note</dt>
          <dd>{p.note}</dd>
        </div>
      ) : null}
    </dl>
  );
}

const Icona = ({ p }) => <img className="pq-icona" src={`${BASE}/assets/prenotazioni/${p.servizio}.webp`} alt="" width={56} height={56} />;

function Conferma({ p, esito, profile, onClose, onFatto }) {
  const [status, setStatus] = useState(null);
  const si = esito === "confermata";
  const occupato = status?.kind === "busy";
  const chiudi = useCallback(() => {
    if (!occupato) onClose();
  }, [occupato, onClose]);

  async function invia() {
    setStatus({ kind: "busy", text: "Aggiorno Discord…" });
    try {
      const out = await api("/api/prenotazioni", { id: p.id, esito });
      if (out.errore === "discord") return setStatus({ kind: "error", text: "Discord non risponde: la prenotazione resta in attesa, riprova tra poco." });
      if (out.errore === "valutata") {
        onFatto(out.prenotazione, { kind: "warn", text: `Già ${ESITI[out.prenotazione.stato].label.toLowerCase()} da ${out.prenotazione.val}.` });
        return onClose();
      }
      if (out.errore) return setStatus({ kind: "error", text: "Prenotazione non trovata: aggiorna l'elenco." });
      const n = out.prenotazione;
      logAction(profile, "prenotazioni", `${ESITI[esito].label} la prenotazione di ${p.nome}`, { detail: `${SERVIZI[p.servizio]}: ${p.giorno}, ${p.ora}`, view: "prenotazioni" });
      onFatto(n, { kind: "ok", text: `Prenotazione di ${n.nome} ${ESITI[esito].label.toLowerCase()}. ${n.senzaMessaggio ? "Su Discord non c'è il messaggio, quindi lì non cambia nulla." : "Messaggio su Discord aggiornato."}` });
      onClose();
    } catch (e) {
      setStatus({ kind: "error", text: e.code === "permission-denied" ? "Non puoi gestire le prenotazioni." : "Non è andata a buon fine: aggiorna l'elenco e riprova." });
    }
  }

  return (
    <Dialog title={si ? "Confermi la prenotazione?" : "Rifiuti la prenotazione?"} kicker={SERVIZI[p.servizio]} onClose={chiudi}>
      <div className="rg-conferma">
        <div className="pq-testa">
          <Icona p={p} />
          <strong>{p.nome || "—"}</strong>
        </div>
        <Dati p={p} />
        <p className="hr-hint">Il messaggio su Discord diventa {ESITI[esito].label}, con il tuo nome. Il cittadino non riceve un avviso automatico.</p>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={chiudi} disabled={occupato}>
            Annulla
          </button>
          <button type="button" className={`rg-btn ${CLASSE[esito]}`} onClick={invia} disabled={occupato} autoFocus>
            {si ? <Check size={15} strokeWidth={2.4} /> : <X size={15} strokeWidth={2.4} />}
            {si ? "Conferma" : "Rifiuta"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function Scheda({ p, onValuta, bloccata }) {
  return (
    <li className="rec-card rg-scheda pq-scheda">
      <Icona p={p} />
      <div className="rg-chi">
        <span className="rg-tipo">{SERVIZI[p.servizio]}</span>
        <strong>{p.nome || "—"}</strong>
        <div className="rec-card-meta">
          <span>
            <Clock size={12} strokeWidth={2} /> {quando(p.ts)}
          </span>
        </div>
      </div>
      <Dati p={p} />
      {p.stato === "attesa" ? (
        <div className="rg-tasti">
          <button type="button" className="rg-btn is-approvata" onClick={() => onValuta(p, "confermata")} disabled={bloccata}>
            <Check size={15} strokeWidth={2.4} />
            Conferma
          </button>
          <button type="button" className="rg-btn is-respinta" onClick={() => onValuta(p, "rifiutata")} disabled={bloccata}>
            <X size={15} strokeWidth={2.4} />
            Rifiuta
          </button>
        </div>
      ) : (
        <div className="rg-esito">
          <Badge tone={ESITI[p.stato].tone}>{ESITI[p.stato].label}</Badge>
          <div className="rec-card-meta">
            {p.val ? (
              <span>
                <UserCheck size={12} strokeWidth={2} /> {p.val}
              </span>
            ) : null}
            {p.vts ? <span>{quando(p.vts)}</span> : null}
          </div>
        </div>
      )}
    </li>
  );
}

export default function PrenotazioniView({ profile }) {
  const puo = isValutatore(profile.discordId);
  const [elenco, setElenco] = useState(null);
  const [errore, setErrore] = useState("");
  const [carica, setCarica] = useState(false);
  const [tab, setTab] = useState("attesa");
  const [servizio, setServizio] = useState("");
  const [q, setQ] = useState("");
  const [quante, setQuante] = useState(PAGINA);
  const [scelta, setScelta] = useState(null);
  const [avviso, setAvviso] = useState(null);

  const leggi = useCallback(async () => {
    setCarica(true);
    try {
      const { prenotazioni } = await api("/api/prenotazioni", {});
      // Un elenco partito prima di un esito appena dato non deve riportarlo in attesa.
      setElenco((prima) => {
        const date = new Map((prima || []).filter((p) => p.stato !== "attesa").map((p) => [p.id, p]));
        return prenotazioni.map((p) => (p.stato === "attesa" && date.get(p.id)) || p);
      });
      setErrore("");
    } catch (e) {
      setErrore(e.code === "permission-denied" ? "Non puoi gestire le prenotazioni." : "Elenco non raggiungibile: riprovo da solo tra poco.");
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

  const attesa = (elenco || []).filter((p) => p.stato === "attesa").length;
  const visibili = useMemo(() => {
    const t = q.trim().toLowerCase();
    const l = (elenco || []).filter((p) => (tab === "attesa") === (p.stato === "attesa") && (!servizio || p.servizio === servizio) && (!t || `${p.nome} ${p.telefono} ${p.did}`.toLowerCase().includes(t)));
    // in attesa: prima l'appuntamento più vicino; gestite: prima le ultime
    return tab === "attesa" ? l.sort((a, b) => a.data.localeCompare(b.data) || a.ts - b.ts) : l.sort((a, b) => b.vts - a.vts);
  }, [elenco, tab, servizio, q]);

  if (!puo) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>Le prenotazioni della Questura le gestisce solo il personale incaricato.</p>
      </div>
    );
  }

  const cambiaTab = (k) => {
    setTab(k);
    setQuante(PAGINA);
  };
  const filtrato = Boolean(q || servizio);

  return (
    <div className="section">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {[
            ["attesa", "In attesa", attesa],
            ["gestite", "Gestite", (elenco || []).length - attesa],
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
          <input type="search" placeholder="Cerca per nome, telefono o ID" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="select-box" value={servizio} onChange={(e) => setServizio(e.target.value)} aria-label="Servizio richiesto">
          <option value="">Tutti i servizi</option>
          {Object.entries(SERVIZI).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite">
        <Status status={errore ? { kind: "error", text: errore } : avviso} />
      </div>
      {elenco === null ? (
        errore ? null : <p className="tb-empty">Caricamento…</p>
      ) : !visibili.length ? (
        <EmptyState
          icon={CalendarCheck}
          title={filtrato ? "Nessuna prenotazione trovata" : tab === "attesa" ? "Nessuna prenotazione in attesa" : "Nessuna prenotazione gestita"}
          text={filtrato ? "Prova a cambiare i filtri." : tab === "attesa" ? "Quelle inviate dal modulo compaiono qui da sole." : "Qui resta lo storico di quelle confermate e rifiutate."}
        />
      ) : (
        <ul className="rec-list">
          {visibili.slice(0, quante).map((p) => (
            <Scheda key={p.id} p={p} bloccata={Boolean(profile.preview)} onValuta={(x, esito) => setScelta({ p: x, esito })} />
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
            key={scelta.p.id}
            {...scelta}
            profile={profile}
            onClose={() => setScelta(null)}
            onFatto={(n, a) => {
              setElenco((l) => l.map((p) => (p.id === n.id ? n : p)));
              setAvviso(a);
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

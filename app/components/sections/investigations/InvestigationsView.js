"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, serverTimestamp, updateDoc, where } from "firebase/firestore";
import {
  ArrowLeft,
  Archive,
  Car,
  FileSearch,
  FolderLock,
  FolderOpen,
  Lock,
  Pencil,
  Plus,
  Search,
  Send,
  ShieldCheck,
  User,
  Users,
  Zap,
} from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { fmtTimestamp } from "@/lib/dates";
import { stepSwap } from "@/lib/motion";
import { AgentMultiPicker } from "../../ui/AgentSearch";
import { Badge, Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import RichText from "../../ui/RichText";
import { useCollection } from "../../ui/useCollection";
import { AccessList } from "../../hr/AccessManager";
import { useAccess } from "../../hr/useHr";

export const SUBJECT_TYPES = { Persona: User, Organizzazione: Users, Veicolo: Car, Evento: Zap };
export const ENTRY_KINDS = ["Nota", "Prova", "Testimonianza", "Sopralluogo", "Intercettazione", "Perquisizione"];
const PRIORITY = { bassa: "muted", media: "warn", alta: "danger" };
const STATUS = {
  open: { label: "Aperto", tone: "ok" },
  closed: { label: "Chiuso", tone: "info" },
  archived: { label: "Archiviato", tone: "muted" },
};

export const dossierCode = (d) => `INV-${d.id.slice(0, 5).toUpperCase()}`;

function DossierForm({ profile, roster, dossier, onClose }) {
  const editing = Boolean(dossier);
  const [f, setF] = useState(() => ({
    title: dossier?.title || "",
    subject: dossier?.subject || "",
    subjectType: dossier?.subjectType || "Persona",
    priority: dossier?.priority || "media",
    summary: dossier?.summary || "",
    assigned: dossier?.assigned || [profile.discordId],
  }));
  const [status, setStatus] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save() {
    if (!f.title.trim()) return setStatus({ kind: "error", text: "Dai un titolo al fascicolo." });
    if (!f.subject.trim()) return setStatus({ kind: "error", text: "Indica il soggetto dell'indagine." });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    const data = {
      ...f,
      title: f.title.trim().slice(0, 120),
      subject: f.subject.trim().slice(0, 120),
      summary: f.summary.trim().slice(0, 8000),
      updatedBy: profile.discordId,
      updatedAt: serverTimestamp(),
    };
    try {
      if (editing) {
        await updateDoc(doc(db, "dossiers", dossier.id), data);
        onClose();
      } else {
        logAction(profile, "investigativa", `Aperto il fascicolo ${data.title}`, { detail: data.subject, view: "investigativa" });
        const ref = await addDoc(collection(db, "dossiers"), {
          ...data,
          status: "open",
          createdBy: profile.discordId,
          createdNome: profile.nome,
          createdAt: serverTimestamp(),
        });
        onClose(ref.id);
      }
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? `Modifica ${dossierCode(dossier)}` : "Nuovo fascicolo"} kicker="Investigativa" onClose={() => onClose()} wide>
      <div className="hr-card is-plain">
        <Field label="Titolo dell'indagine">
          <input maxLength={120} placeholder="es. Spaccio zona stazione" value={f.title} onChange={set("title")} />
        </Field>
        <div className="grid-3">
          <Field label="Soggetto">
            <input maxLength={120} placeholder="Nome, gruppo, targa…" value={f.subject} onChange={set("subject")} />
          </Field>
          <Field label="Tipo di soggetto">
            <select value={f.subjectType} onChange={set("subjectType")}>
              {Object.keys(SUBJECT_TYPES).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Priorità">
            <select value={f.priority} onChange={set("priority")}>
              {Object.keys(PRIORITY).map((p) => (
                <option key={p} value={p}>
                  {p[0].toUpperCase() + p.slice(1)}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Investigatori assegnati">
          <AgentMultiPicker roster={roster} value={f.assigned} onChange={(assigned) => setF((x) => ({ ...x, assigned }))} />
        </Field>
        <RichText label="Quadro dell'indagine" value={f.summary} onChange={(summary) => setF((x) => ({ ...x, summary }))} rows={8} max={8000} />
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={() => onClose()}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
            {editing ? "Salva modifiche" : "Apri fascicolo"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function Timeline({ dossier, profile }) {
  const entries = useCollection("dossierEntries", [where("dossierId", "==", dossier.id)], [dossier.id]);
  const [kind, setKind] = useState(ENTRY_KINDS[0]);
  const [text, setText] = useState("");
  const [status, setStatus] = useState(null);
  const locked = dossier.status !== "open";

  async function add() {
    if (!text.trim()) return;
    setStatus({ kind: "busy", text: "Salvataggio…" });
    try {
      await addDoc(collection(db, "dossierEntries"), {
        dossierId: dossier.id,
        kind,
        text: text.trim().slice(0, 4000),
        by: profile.discordId,
        byNome: profile.nome,
        createdAt: serverTimestamp(),
      });
      updateDoc(doc(db, "dossiers", dossier.id), { updatedBy: profile.discordId, updatedAt: serverTimestamp() }).catch(() => {});
      setText("");
      setStatus(null);
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <div className="inv-timeline">
      <h3 className="list-title">Diario investigativo</h3>
      {locked ? null : (
        <div className="hr-card inv-entry-form">
          <div className="inv-entry-row">
            <select value={kind} onChange={(e) => setKind(e.target.value)}>
              {ENTRY_KINDS.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <textarea rows={3} maxLength={4000} placeholder="Aggiungi un elemento: cosa, chi, dove, quando." value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <Status status={status} />
          <div className="hr-actions">
            <button type="button" className="btn-accent is-small" onClick={add} disabled={!text.trim() || status?.kind === "busy"}>
              <Send size={13} strokeWidth={2} />
              Aggiungi al diario
            </button>
          </div>
        </div>
      )}
      {entries === null ? (
        <p className="tb-empty">Caricamento…</p>
      ) : entries.length === 0 ? (
        <p className="hr-hint">Ancora nessun elemento nel diario.</p>
      ) : (
        <ol className="timeline">
          {entries.map((e) => (
            <li key={e.id}>
              <span className="timeline-dot" aria-hidden="true" />
              <div>
                <div className="timeline-head">
                  <Badge tone="accent">{e.kind}</Badge>
                  <strong>{e.byNome}</strong>
                  <time>{fmtTimestamp(e.createdAt)}</time>
                </div>
                <p>{e.text}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function DossierDetail({ dossier: d, profile, nameOf, onBack, onEdit }) {
  const st = STATUS[d.status] || STATUS.open;
  const Icon = SUBJECT_TYPES[d.subjectType] || User;
  const setStatus = (status) =>
    updateDoc(doc(db, "dossiers", d.id), { status, updatedBy: profile.discordId, updatedAt: serverTimestamp() })
      .then(() =>
        logAction(profile, "investigativa", `${{ open: "Riaperto", closed: "Chiuso", archived: "Archiviato" }[status]} il fascicolo ${dossierCode(d)}`, {
          detail: d.title,
          view: "investigativa",
        })
      )
      .catch(() => {});

  return (
    <div className="inv-detail">
      <button type="button" className="back-link" onClick={onBack}>
        <ArrowLeft size={14} strokeWidth={2} />
        Tutti i fascicoli
      </button>
      <div className="inv-head">
        <div>
          <span className="rec-code">{dossierCode(d)}</span>
          <h2>{d.title}</h2>
          <div className="report-meta">
            <Badge tone={st.tone}>{st.label}</Badge>
            <Badge tone={PRIORITY[d.priority]}>Priorità {d.priority}</Badge>
            <span>
              <Icon size={13} strokeWidth={1.9} /> {d.subjectType}: <strong>{d.subject}</strong>
            </span>
            <span>
              Aperto da {d.createdNome} il {fmtTimestamp(d.createdAt)}
            </span>
          </div>
        </div>
        <div className="hearing-actions">
          <button type="button" className="btn-ghost is-small" onClick={() => onEdit(d)}>
            <Pencil size={13} strokeWidth={2} />
            Modifica
          </button>
          {d.status === "open" ? (
            <button type="button" className="btn-ghost is-small" onClick={() => setStatus("closed")}>
              <FolderLock size={13} strokeWidth={2} />
              Chiudi indagine
            </button>
          ) : (
            <button type="button" className="btn-ghost is-small" onClick={() => setStatus("open")}>
              <FolderOpen size={13} strokeWidth={2} />
              Riapri
            </button>
          )}
          {d.status !== "archived" ? (
            <button type="button" className="btn-ghost is-small" onClick={() => setStatus("archived")}>
              <Archive size={13} strokeWidth={2} />
              Archivia
            </button>
          ) : null}
        </div>
      </div>
      <div className="split is-wide-side">
        <div className="split-main">
          <h3 className="list-title">Quadro dell&apos;indagine</h3>
          {d.summary ? <Markdown className="report-body" text={d.summary} /> : <p className="hr-hint">Nessuna descrizione.</p>}
          <Timeline dossier={d} profile={profile} />
        </div>
        <div className="split-side">
          <div className="hr-card">
            <h3>
              <Users size={16} strokeWidth={1.9} />
              Investigatori <span className="count-pill">{d.assigned.length}</span>
            </h3>
            <ul className="mini-list">
              {d.assigned.map((id) => (
                <li key={id}>
                  <strong>{nameOf(id)}</strong>
                </li>
              ))}
            </ul>
          </div>
          <p className="hr-hint">Ultimo aggiornamento: {fmtTimestamp(d.updatedAt)}</p>
        </div>
      </div>
    </div>
  );
}

export default function InvestigationsView({ profile, roster }) {
  const me = profile.discordId;
  const { allowed, isOwner } = useAccess("invAccess", profile);
  const [tab, setTab] = useState("open");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);
  const [form, setForm] = useState(null);
  const dossiers = useCollection("dossiers", [], [], { enabled: allowed === true, sort: "updatedAt" });

  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  const nameOf = (id) => byId.get(id)?.nome || "Agente";
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (dossiers || [])
      .filter((d) => (tab === "mine" ? d.assigned.includes(me) && d.status === "open" : d.status === tab))
      .filter((d) => !t || `${d.title} ${d.subject} ${dossierCode(d)}`.toLowerCase().includes(t));
  }, [dossiers, tab, q, me]);
  const current = (dossiers || []).find((d) => d.id === openId);

  if (allowed === undefined) return <p className="tb-empty">Verifica accesso…</p>;
  if (!allowed) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>
          Investigativa è riservata a chi ha il ruolo Squadra Mobile su Discord. Se lo hai appena ricevuto premi “Aggiorna”
          nella barra delle azioni.
        </p>
      </div>
    );
  }

  const count = (s) => (dossiers || []).filter((d) => d.status === s).length;
  const tabs = [
    { key: "open", label: "Aperti", Icon: FolderOpen, count: count("open") },
    { key: "mine", label: "Assegnati a me", Icon: User },
    { key: "closed", label: "Chiusi", Icon: FolderLock },
    { key: "archived", label: "Archivio", Icon: Archive },
    ...(isOwner ? [{ key: "access", label: "Accessi", Icon: ShieldCheck }] : []),
  ];

  return (
    <div className="section">
      <AnimatePresence mode="wait" initial={false}>
        {current ? (
          <motion.div key={current.id} {...stepSwap}>
            <DossierDetail dossier={current} profile={profile} nameOf={nameOf} onBack={() => setOpenId(null)} onEdit={(d) => setForm({ dossier: d })} />
          </motion.div>
        ) : (
          <motion.div key="list" className="section" {...stepSwap}>
            <div className="section-toolbar">
              <div className="tabs" role="tablist">
                {tabs.map(({ key, label, Icon, count: n }) => (
                  <button key={key} className={`tab${tab === key ? " is-active" : ""}`} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
                    <Icon size={13} strokeWidth={2} />
                    {label} {n ? <span>{n}</span> : null}
                  </button>
                ))}
              </div>
              <button type="button" className="btn-accent" onClick={() => setForm({})}>
                <Plus size={15} strokeWidth={2} />
                Nuovo fascicolo
              </button>
            </div>
            {tab === "access" ? (
              <div className="hr-access">
                <AccessList profile={profile} col="invAccess" title="Chi può entrare in Investigativa" />
              </div>
            ) : (
              <>
                <label className="search-box is-wide">
                  <Search size={14} strokeWidth={1.9} />
                  <input type="search" placeholder="Cerca per titolo, soggetto o codice" value={q} onChange={(e) => setQ(e.target.value)} />
                </label>
                {dossiers === null ? (
                  <p className="tb-empty">Caricamento…</p>
                ) : list.length === 0 ? (
                  <EmptyState icon={FileSearch} title={q ? "Nessun risultato" : "Nessun fascicolo"} />
                ) : (
                  <ul className="inv-grid">
                    {list.map((d) => {
                      const Icon = SUBJECT_TYPES[d.subjectType] || User;
                      return (
                        <li key={d.id}>
                          <button type="button" className={`inv-card is-${d.priority}`} onClick={() => setOpenId(d.id)}>
                            <span className="rec-code">{dossierCode(d)}</span>
                            <strong>{d.title}</strong>
                            <span className="inv-subject">
                              <Icon size={13} strokeWidth={1.9} />
                              {d.subject}
                            </span>
                            <span className="inv-card-foot">
                              <Badge tone={PRIORITY[d.priority]}>{d.priority}</Badge>
                              <small>
                                <Users size={12} strokeWidth={2} /> {d.assigned.length}
                              </small>
                              <small>{fmtTimestamp(d.updatedAt)}</small>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {form ? (
          <DossierForm
            key="form"
            profile={profile}
            roster={roster}
            dossier={form.dossier}
            onClose={(newId) => {
              setForm(null);
              if (newId) setOpenId(newId);
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

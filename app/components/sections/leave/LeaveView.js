"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { CalendarOff, Check, ClipboardList, History, Inbox, Search, Send, UserX, X } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { daysBetween, fmtDay, fmtTimestamp, isoDay } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { rankLabel } from "@/lib/ranks";
import { stepSwap } from "@/lib/motion";
import { Badge, EmptyState, Field, Status } from "../../ui/Kit";
import { useCollection } from "../../ui/useCollection";
import { sendMail } from "../mail/useMail";

export const LEAVE_TYPES = ["Ferie", "Permesso breve", "Malattia", "Motivi personali", "Congedo"];

export const LEAVE_STATUS = {
  pending: { label: "In attesa", tone: "warn" },
  approved: { label: "Approvata", tone: "ok" },
  rejected: { label: "Respinta", tone: "danger" },
  cancelled: { label: "Annullata", tone: "muted" },
};

const period = (r) =>
  r.from === r.to ? fmtDay(r.from, { weekday: true }) : `${fmtDay(r.from)} → ${fmtDay(r.to)}`;
const dayCount = (r) => {
  const n = daysBetween(r.from, r.to);
  return `${n} ${n === 1 ? "giorno" : "giorni"}`;
};

// Assenze approvate che coprono il giorno indicato.
export function absentOn(list, day = isoDay()) {
  return (list || []).filter((r) => r.status === "approved" && r.from <= day && r.to >= day);
}

export function useApprovedLeave() {
  return useCollection("leaveRequests", [where("status", "==", "approved")], [], { sort: "from" });
}

function RequestForm({ profile, onDone }) {
  const today = isoDay();
  const [type, setType] = useState(LEAVE_TYPES[0]);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState(null);

  async function submit(e) {
    e.preventDefault();
    if (!from || !to) return setStatus({ kind: "error", text: "Indica le date." });
    if (to < from) return setStatus({ kind: "error", text: "La data di fine è prima di quella di inizio." });
    if (daysBetween(from, to) > 60) return setStatus({ kind: "error", text: "Massimo 60 giorni per richiesta." });
    if (!reason.trim()) return setStatus({ kind: "error", text: "Scrivi una motivazione." });
    setStatus({ kind: "busy", text: "Invio in corso…" });
    try {
      await addDoc(collection(db, "leaveRequests"), {
        by: profile.discordId,
        nome: profile.nome,
        matricola: profile.matricola || "",
        qualifica: profile.qualifica || "",
        type,
        from,
        to,
        reason: reason.trim().slice(0, 1000),
        status: "pending",
        createdAt: serverTimestamp(),
      });
      publish(profile, {
        kind: "permesso",
        to: ["managers"],
        title: `${profile.nome} chiede: ${type.toLowerCase()}`,
        text: from === to ? fmtDay(from) : `${fmtDay(from)} → ${fmtDay(to)}`,
        view: "permessi",
        discord: false,
      });
      setReason("");
      setStatus({ kind: "ok", text: "Richiesta inviata: riceverai l'esito nella Posta Interna." });
      onDone?.();
    } catch {
      setStatus({ kind: "error", text: "Invio non riuscito. Riprova tra poco." });
    }
  }

  return (
    <form className="hr-card" onSubmit={submit}>
      <h3>
        <Send size={16} strokeWidth={1.9} />
        Nuova richiesta
      </h3>
      <Field label="Tipo">
        <select value={type} onChange={(e) => setType(e.target.value)}>
          {LEAVE_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <div className="grid-2">
        <Field label="Dal">
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (e.target.value > to) setTo(e.target.value);
            }}
          />
        </Field>
        <Field label="Al">
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      {from && to && to >= from ? <p className="hr-hint">Durata: {dayCount({ from, to })}</p> : null}
      <Field label="Motivazione">
        <textarea rows={4} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Status status={status} />
      <div className="hr-actions">
        <button className="btn-accent" type="submit" disabled={status?.kind === "busy"}>
          <Send size={14} strokeWidth={2} />
          Invia richiesta
        </button>
      </div>
    </form>
  );
}

function RequestCard({ r, children, showAgent }) {
  const st = LEAVE_STATUS[r.status] || LEAVE_STATUS.pending;
  return (
    <li className="rec-card">
      <div className="rec-card-head">
        <div>
          {showAgent ? (
            <strong>
              {r.nome} <small>{r.matricola} · {rankLabel(r.qualifica)}</small>
            </strong>
          ) : null}
          <span className="rec-card-title">
            {r.type} · {period(r)}
          </span>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      <p className="rec-card-text">{r.reason}</p>
      <div className="rec-card-meta">
        <span>{dayCount(r)}</span>
        <span>Inviata il {fmtTimestamp(r.createdAt)}</span>
        {r.reviewedNome ? (
          <span>
            {r.status === "approved" ? "Approvata" : "Respinta"} da {r.reviewedNome}
          </span>
        ) : null}
      </div>
      {r.reviewNote ? <p className="rec-card-note">“{r.reviewNote}”</p> : null}
      {children}
    </li>
  );
}

function ReviewActions({ r, profile }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function review(status) {
    setBusy(true);
    setError(null);
    try {
      await updateDoc(doc(db, "leaveRequests", r.id), {
        status,
        reviewedBy: profile.discordId,
        reviewedNome: profile.nome,
        reviewNote: note.trim().slice(0, 500),
        reviewedAt: serverTimestamp(),
      });
      const esito = status === "approved" ? "approvata" : "respinta";
      logAction(profile, "permessi", `${status === "approved" ? "Approvata" : "Respinta"} la richiesta di ${r.nome}`, {
        detail: `${r.type} · ${period(r)}`,
        view: "permessi",
      });
      await sendMail(
        profile,
        [r.by],
        `Richiesta di ${r.type.toLowerCase()} ${esito}`,
        `La tua richiesta di **${r.type.toLowerCase()}** (${period(r)}, ${dayCount(r)}) è stata **${esito}**.${
          note.trim() ? `\n\n> ${note.trim()}` : ""
        }`
      );
    } catch {
      setError("Operazione non riuscita.");
      setBusy(false);
    }
  }

  return (
    <div className="rec-review">
      <input placeholder="Nota per l'agente (facoltativa)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <button type="button" className="btn-ghost is-danger" disabled={busy} onClick={() => review("rejected")}>
        <X size={14} strokeWidth={2.2} />
        Respingi
      </button>
      <button type="button" className="btn-accent" disabled={busy} onClick={() => review("approved")}>
        <Check size={14} strokeWidth={2.2} />
        Approva
      </button>
      {error ? <p className="hr-status is-error">{error}</p> : null}
    </div>
  );
}

export default function LeaveView({ profile }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const [tab, setTab] = useState("mine");
  const [q, setQ] = useState("");
  const mine = useCollection("leaveRequests", [where("by", "==", me)], [me]);
  const all = useCollection("leaveRequests", [], [], { enabled: manager });
  const approved = useApprovedLeave();
  const absentToday = absentOn(approved);
  const pending = (all || []).filter((r) => r.status === "pending").sort((a, b) => a.from.localeCompare(b.from));

  const history = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (all || [])
      .filter((r) => r.status !== "pending")
      .filter((r) => !t || `${r.nome} ${r.matricola} ${r.type}`.toLowerCase().includes(t));
  }, [all, q]);

  async function cancel(r) {
    try {
      await updateDoc(doc(db, "leaveRequests", r.id), { status: "cancelled", cancelledAt: serverTimestamp() });
    } catch {
      /* la card resta "in attesa": l'agente può riprovare */
    }
  }

  const tabs = [
    { key: "mine", label: "Le mie richieste", Icon: ClipboardList },
    ...(manager
      ? [
          { key: "pending", label: "Da valutare", Icon: Inbox, count: pending.length },
          { key: "history", label: "Storico", Icon: History },
        ]
      : []),
  ];

  return (
    <div className="section">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {tabs.map(({ key, label, Icon, count }) => (
            <button key={key} className={`tab${tab === key ? " is-active" : ""}`} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
              <Icon size={13} strokeWidth={2} />
              {label} {count ? <span>{count}</span> : null}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} {...stepSwap}>
          {tab === "mine" ? (
            <div className="split">
              <div className="split-side">
                <RequestForm profile={profile} />
                <div className="hr-card">
                  <h3>
                    <UserX size={16} strokeWidth={1.9} />
                    Assenti oggi <span className="count-pill">{absentToday.length}</span>
                  </h3>
                  {absentToday.length ? (
                    <ul className="mini-list">
                      {absentToday.map((r) => (
                        <li key={r.id}>
                          <strong>{r.nome}</strong>
                          <small>
                            {r.type} · fino al {fmtDay(r.to)}
                          </small>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="hr-hint">Tutto il personale è disponibile.</p>
                  )}
                </div>
              </div>
              <div className="split-main">
                <h3 className="list-title">Le mie richieste</h3>
                {mine === null ? (
                  <p className="tb-empty">Caricamento…</p>
                ) : mine.length === 0 ? (
                  <EmptyState icon={CalendarOff} title="Nessuna richiesta" text="Le richieste che invii compaiono qui con il loro esito." />
                ) : (
                  <ul className="rec-list">
                    {mine.map((r) => (
                      <RequestCard key={r.id} r={r}>
                        {r.status === "pending" ? (
                          <div className="hr-actions">
                            <button type="button" className="btn-ghost is-danger" onClick={() => cancel(r)}>
                              Annulla richiesta
                            </button>
                          </div>
                        ) : null}
                      </RequestCard>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : tab === "pending" ? (
            all === null ? (
              <p className="tb-empty">Caricamento…</p>
            ) : pending.length === 0 ? (
              <EmptyState icon={Check} title="Niente da valutare" text="Tutte le richieste sono state gestite." />
            ) : (
              <ul className="rec-list">
                {pending.map((r) => (
                  <RequestCard key={r.id} r={r} showAgent>
                    <ReviewActions r={r} profile={profile} />
                  </RequestCard>
                ))}
              </ul>
            )
          ) : (
            <>
              <label className="search-box is-wide">
                <Search size={14} strokeWidth={1.9} />
                <input type="search" placeholder="Cerca per agente, matricola o tipo" value={q} onChange={(e) => setQ(e.target.value)} />
              </label>
              {history.length === 0 ? (
                <EmptyState icon={History} title="Storico vuoto" />
              ) : (
                <ul className="rec-list">
                  {history.map((r) => (
                    <RequestCard key={r.id} r={r} showAgent />
                  ))}
                </ul>
              )}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

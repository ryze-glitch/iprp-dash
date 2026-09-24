"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Check, History, Inbox, Lock, Send, TrendingUp, X } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { fmtTimestamp } from "@/lib/dates";
import { HR_OWNER_ID } from "@/lib/hr";
import { publish } from "@/lib/notify";
import { isManager } from "@/lib/perm";
import { TIERS, rankInfo, rankLabel } from "@/lib/ranks";
import { stepSwap } from "@/lib/motion";
import { AgentSearch } from "../../ui/AgentSearch";
import { Badge, EmptyState, Field, Status } from "../../ui/Kit";
import { useCollection } from "../../ui/useCollection";
import { RankLine } from "../../Rank";
import { sendMail } from "../mail/useMail";

export const PROMO_STATUS = {
  pending: { label: "In attesa", tone: "warn" },
  approved: { label: "Approvata", tone: "ok" },
  rejected: { label: "Respinta", tone: "danger" },
};

// Gradi dal più alto al più basso, come nella gerarchia.
const ALL_RANKS = TIERS.flatMap((t) => t.ranks);

function ProposeForm({ profile, roster, pending }) {
  const [agent, setAgent] = useState(null);
  const [toRank, setToRank] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState(null);
  const current = agent ? rankInfo(agent.qualifica) : null;
  // solo gradi superiori all'attuale (pos più basso = grado più alto)
  const options = current ? ALL_RANKS.filter((_, i) => i + 1 < current.pos) : ALL_RANKS;
  const already = agent && pending.some((p) => p.agentId === agent.id);

  async function submit() {
    if (!agent) return setStatus({ kind: "error", text: "Scegli l'agente." });
    if (!toRank) return setStatus({ kind: "error", text: "Scegli il grado proposto." });
    if (!reason.trim()) return setStatus({ kind: "error", text: "Scrivi la motivazione." });
    setStatus({ kind: "busy", text: "Invio…" });
    try {
      await addDoc(collection(db, "promotions"), {
        agentId: agent.id,
        nome: agent.nome,
        matricola: agent.matricola || "",
        fromRank: rankLabel(agent.qualifica),
        toRank,
        reason: reason.trim().slice(0, 1000),
        status: "pending",
        by: profile.discordId,
        byNome: profile.nome,
        createdAt: serverTimestamp(),
      });
      publish(profile, {
        kind: "proposta",
        to: ["owner"],
        title: `Proposta di promozione: ${agent.nome}`,
        text: `${rankLabel(agent.qualifica)} → ${toRank} · proposta da ${profile.nome}`,
        view: "promozioni",
        discord: false,
      });
      logAction(profile, "promozioni", `Proposto ${agent.nome} per ${toRank}`, { detail: reason.trim().slice(0, 200), view: "promozioni" });
      setAgent(null);
      setToRank("");
      setReason("");
      setStatus({ kind: "ok", text: "Proposta inviata al responsabile." });
    } catch {
      setStatus({ kind: "error", text: "Invio non riuscito." });
    }
  }

  return (
    <div className="hr-card promo-form">
      <h3>
        <TrendingUp size={16} strokeWidth={1.9} />
        Proponi una promozione
      </h3>
      <Field label="Agente">
        <AgentSearch
          roster={(roster || []).filter((a) => a.id !== profile.discordId)}
          onPick={(a) => {
            setAgent(a);
            setToRank("");
            setStatus(null);
          }}
        />
      </Field>
      {agent ? (
        <div className="promo-agent">
          <strong>{agent.nome}</strong>
          <small>{agent.matricola}</small>
          <RankLine qualifica={agent.qualifica} />
          {already ? <p className="hr-status is-busy">C&apos;è già una proposta in attesa per questo agente.</p> : null}
        </div>
      ) : null}
      <Field label="Grado proposto">
        <select value={toRank} onChange={(e) => setToRank(e.target.value)} className={toRank ? "" : "is-placeholder"} disabled={!agent}>
          <option value="">{agent ? "Scegli il grado" : "Prima scegli l'agente"}</option>
          {options
            .slice()
            .reverse()
            .map((r) => (
              <option key={r}>{r}</option>
            ))}
        </select>
      </Field>
      <Field label="Motivazione">
        <textarea rows={4} maxLength={1000} placeholder="Meriti, anzianità, corsi, comportamento in servizio…" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
      <Status status={status} />
      <div className="hr-actions">
        <button type="button" className="btn-accent" onClick={submit} disabled={status?.kind === "busy" || already}>
          <Send size={14} strokeWidth={2} />
          Invia proposta
        </button>
      </div>
    </div>
  );
}

function Decide({ p, profile }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function decide(status) {
    setBusy(true);
    try {
      await updateDoc(doc(db, "promotions", p.id), {
        status,
        decidedBy: profile.discordId,
        decidedNome: profile.nome,
        decisionNote: note.trim().slice(0, 500),
        decidedAt: serverTimestamp(),
      });
      const ok = status === "approved";
      logAction(profile, "promozioni", `${ok ? "Approvata" : "Respinta"} la promozione di ${p.nome} a ${p.toRank}`, { detail: note.trim(), view: "promozioni" });
      sendMail(
        profile,
        [p.by],
        `Proposta di promozione ${ok ? "approvata" : "respinta"}: ${p.nome}`,
        `La tua proposta di promuovere **${p.nome}** a **${p.toRank}** è stata **${ok ? "approvata" : "respinta"}**.${note.trim() ? `\n\n> ${note.trim()}` : ""}`
      );
      if (ok) {
        sendMail(
          profile,
          [p.agentId],
          `Promozione a ${p.toRank}`,
          `Congratulazioni per la promozione a **${p.toRank}**!${note.trim() ? `\n\n> ${note.trim()}` : ""}\n\nIl nuovo grado comparirà in dashboard appena aggiornato sul foglio del personale.`
        );
        publish(profile, {
          kind: "promozione",
          title: `Congratulazioni a ${p.nome} per la promozione a ${p.toRank}`,
          text: `Da ${p.fromRank} a ${p.toRank}.`,
          view: "gerarchia",
          hash: "gerarchia",
        });
      }
    } catch {
      setBusy(false);
    }
  }

  return (
    <div className="rec-review">
      <input placeholder="Nota (facoltativa)" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <button type="button" className="btn-ghost is-danger" disabled={busy} onClick={() => decide("rejected")}>
        <X size={14} strokeWidth={2.2} />
        Respingi
      </button>
      <button type="button" className="btn-accent" disabled={busy} onClick={() => decide("approved")}>
        <Check size={14} strokeWidth={2.2} />
        Approva
      </button>
    </div>
  );
}

function PromoCard({ p, profile, owner }) {
  const st = PROMO_STATUS[p.status] || PROMO_STATUS.pending;
  return (
    <li className="rec-card">
      <div className="rec-card-head">
        <div>
          <strong>
            {p.nome} <small>{p.matricola}</small>
          </strong>
          <span className="promo-ranks">
            {p.fromRank} <TrendingUp size={13} strokeWidth={2} /> <b>{p.toRank}</b>
          </span>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      <p className="rec-card-text">{p.reason}</p>
      <div className="rec-card-meta">
        <span>Proposta da {p.byNome}</span>
        <span>{fmtTimestamp(p.createdAt)}</span>
        {p.decidedNome ? (
          <span>
            {p.status === "approved" ? "Approvata" : "Respinta"} da {p.decidedNome}
          </span>
        ) : null}
      </div>
      {p.decisionNote ? <p className="rec-card-note">“{p.decisionNote}”</p> : null}
      {p.status === "approved" ? <p className="hr-hint">Ricorda di aggiornare il grado sul foglio del personale.</p> : null}
      {owner && p.status === "pending" ? <Decide p={p} profile={profile} /> : null}
    </li>
  );
}

export default function PromotionsView({ profile, roster }) {
  const manager = isManager(profile);
  const owner = profile.discordId === HR_OWNER_ID;
  const [tab, setTab] = useState("pending");
  const all = useCollection("promotions", [], [], { enabled: manager });
  const pending = useMemo(() => (all || []).filter((p) => p.status === "pending"), [all]);
  const history = useMemo(() => (all || []).filter((p) => p.status !== "pending"), [all]);

  if (!manager) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>Le proposte di promozione sono gestite dalla dirigenza.</p>
      </div>
    );
  }

  const list = tab === "pending" ? pending : history;

  return (
    <div className="split">
      <div className="split-side">
        <ProposeForm profile={profile} roster={roster} pending={pending} />
        <p className="hr-hint">
          {owner
            ? "Sei il responsabile: approvi o respingi le proposte. Chi viene promosso riceve un messaggio."
            : "La decisione spetta al responsabile. Riceverai l'esito nella Posta Interna."}
        </p>
      </div>
      <div className="split-main">
        <div className="tabs" role="tablist">
          <button className={`tab${tab === "pending" ? " is-active" : ""}`} role="tab" aria-selected={tab === "pending"} onClick={() => setTab("pending")}>
            <Inbox size={13} strokeWidth={2} />
            In attesa {pending.length ? <span>{pending.length}</span> : null}
          </button>
          <button className={`tab${tab === "history" ? " is-active" : ""}`} role="tab" aria-selected={tab === "history"} onClick={() => setTab("history")}>
            <History size={13} strokeWidth={2} />
            Storico
          </button>
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={tab} className="promo-list" {...stepSwap}>
            {all === null ? (
              <p className="tb-empty">Caricamento…</p>
            ) : list.length === 0 ? (
              <EmptyState icon={TrendingUp} title={tab === "pending" ? "Nessuna proposta in attesa" : "Storico vuoto"} />
            ) : (
              <ul className="rec-list">
                {list.map((p) => (
                  <PromoCard key={p.id} p={p} profile={profile} owner={owner} />
                ))}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

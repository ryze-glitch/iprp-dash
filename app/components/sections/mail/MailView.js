"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { arrayUnion, doc, updateDoc } from "firebase/firestore";
import { ArrowLeft, Forward, Inbox, MailOpen, Megaphone, PenSquare, Reply, ReplyAll, Search, Send, Trash2 } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { fmtShort, fmtTimestamp } from "@/lib/dates";
import { initials } from "@/lib/initials";
import { isManager } from "@/lib/perm";
import { rankLabel } from "@/lib/ranks";
import { fade } from "@/lib/motion";
import { Badge, EmptyState } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import Compose from "./Compose";
import { isDeleted, isUnread, snippet, useInbox, useSent } from "./useMail";

function quote(m) {
  const lines = (m.body || "").split("\n").slice(0, 12).map((l) => `> ${l}`);
  return `\n\n> Il ${fmtTimestamp(m.createdAt)}, **${m.fromNome}** ha scritto:\n${lines.join("\n")}`;
}

const prefixed = (p, s) => (s.toLowerCase().startsWith(`${p.toLowerCase()} `) ? s : `${p} ${s}`);

export default function MailView({ profile, roster, param }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const inbox = useInbox(me);
  const sent = useSent(me);
  const [box, setBox] = useState("in");
  const [openId, setOpenId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [q, setQ] = useState("");
  const [flash, setFlash] = useState(null);

  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  const nameOf = (id) => (id === me ? "te" : byId.get(id)?.nome || "Agente non in servizio");
  const recipientsLabel = (m) => {
    if (m.broadcast) return "Tutto il personale";
    const names = m.to.map(nameOf);
    return names.length > 3 ? `${names.slice(0, 3).join(", ")} e altri ${names.length - 3}` : names.join(", ");
  };

  const unread = inbox ? inbox.filter((m) => isUnread(m, me)).length : 0;
  const source = box === "in" ? inbox : sent;
  const list = useMemo(() => {
    if (!source) return null;
    const t = q.trim().toLowerCase();
    return source
      .filter((m) => !isDeleted(m, me))
      .filter((m) => !t || `${m.subject} ${m.fromNome} ${m.body}`.toLowerCase().includes(t));
  }, [source, q, me]);
  const current = list?.find((m) => m.id === openId) || null;

  useEffect(() => {
    if (current && box === "in" && isUnread(current, me)) {
      updateDoc(doc(db, "mail", current.id), { readBy: arrayUnion(me) }).catch(() => {});
    }
  }, [current, box, me]);

  // #posta-interna/<id> apre un messaggio, #posta-interna/to:<id> ne scrive uno
  useEffect(() => {
    if (!param) return;
    if (param.startsWith("to:")) setDraft({ to: [param.slice(3)] });
    else {
      setBox("in");
      setOpenId(param);
    }
  }, [param]);

  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), 3500);
    return () => clearTimeout(t);
  }, [flash]);

  async function remove(m) {
    setOpenId(null);
    try {
      await updateDoc(doc(db, "mail", m.id), { deletedBy: arrayUnion(me) });
      setFlash("Messaggio eliminato dalla tua casella.");
    } catch {
      setFlash("Eliminazione non riuscita.");
    }
  }

  function switchBox(next) {
    setBox(next);
    setOpenId(null);
  }

  return (
    <div className={`mail${current ? " has-open" : ""}`}>
      <AnimatePresence>
        {flash ? (
          <motion.p className="hr-status is-ok mail-flash" {...fade}>
            {flash}
          </motion.p>
        ) : null}
      </AnimatePresence>

      <div className="mail-side">
        <button type="button" className="btn-accent mail-new" onClick={() => setDraft({})}>
          <PenSquare size={15} strokeWidth={2} />
          Nuovo messaggio
        </button>
        <div className="tabs" role="tablist">
          <button className={`tab${box === "in" ? " is-active" : ""}`} role="tab" aria-selected={box === "in"} onClick={() => switchBox("in")}>
            <Inbox size={13} strokeWidth={2} />
            Ricevuti {unread ? <span>{unread}</span> : null}
          </button>
          <button className={`tab${box === "out" ? " is-active" : ""}`} role="tab" aria-selected={box === "out"} onClick={() => switchBox("out")}>
            <Send size={13} strokeWidth={2} />
            Inviati
          </button>
        </div>
        <label className="search-box">
          <Search size={14} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca nei messaggi" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>

        {list === null ? (
          <p className="tb-empty">Caricamento…</p>
        ) : list.length === 0 ? (
          <EmptyState
            icon={box === "in" ? Inbox : Send}
            title={q ? "Nessun risultato" : box === "in" ? "Nessun messaggio ricevuto" : "Nessun messaggio inviato"}
            text={q ? "Prova con un'altra parola." : undefined}
          />
        ) : (
          <ul className="mail-list">
            {list.map((m) => {
              const unreadRow = box === "in" && isUnread(m, me);
              const readCount = (m.readBy || []).length;
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    className={`mail-item${unreadRow ? " is-unread" : ""}${m.id === openId ? " is-active" : ""}`}
                    onClick={() => setOpenId(m.id)}
                  >
                    <span className="mail-item-top">
                      <strong>{box === "in" ? m.fromNome : `A: ${recipientsLabel(m)}`}</strong>
                      <time>{fmtShort(m.createdAt)}</time>
                    </span>
                    <span className="mail-item-subject">
                      {m.broadcast ? <Megaphone size={12} strokeWidth={2} /> : null}
                      {m.subject}
                    </span>
                    <span className="mail-item-snippet">
                      {box === "out" ? `Letto da ${readCount}/${m.to.length} · ` : ""}
                      {snippet(m.body)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mail-main">
        <AnimatePresence mode="wait" initial={false}>
          {current ? (
            <motion.article key={current.id} className="mail-reader" {...fade}>
              <button type="button" className="back-link mail-back" onClick={() => setOpenId(null)}>
                <ArrowLeft size={14} strokeWidth={2} />
                Torna ai messaggi
              </button>
              <header>
                <h3>
                  {current.subject}
                  {current.broadcast ? <Badge tone="accent">Circolare</Badge> : null}
                </h3>
                <div className="mail-from">
                  <span className="mail-avatar" aria-hidden="true">
                    {initials(current.fromNome)}
                  </span>
                  <div>
                    <strong>{current.from === me ? "Tu" : current.fromNome}</strong>
                    <small>{rankLabel(current.fromQualifica)}</small>
                    <small>A: {recipientsLabel(current)}</small>
                  </div>
                  <time>{fmtTimestamp(current.createdAt)}</time>
                </div>
              </header>
              <Markdown className="mail-body" text={current.body} />
              <div className="mail-actions">
                {current.from !== me ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setDraft({ to: [current.from], subject: prefixed("Re:", current.subject), body: quote(current) })}
                  >
                    <Reply size={14} strokeWidth={2} />
                    Rispondi
                  </button>
                ) : null}
                {!current.broadcast && current.to.length > 1 ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() =>
                      setDraft({
                        to: [...new Set([current.from, ...current.to])].filter((id) => id !== me && byId.has(id)),
                        subject: prefixed("Re:", current.subject),
                        body: quote(current),
                      })
                    }
                  >
                    <ReplyAll size={14} strokeWidth={2} />
                    Rispondi a tutti
                  </button>
                ) : null}
                <button type="button" className="btn-ghost" onClick={() => setDraft({ subject: prefixed("I:", current.subject), body: quote(current) })}>
                  <Forward size={14} strokeWidth={2} />
                  Inoltra
                </button>
                <button type="button" className="btn-ghost is-danger" onClick={() => remove(current)}>
                  <Trash2 size={14} strokeWidth={2} />
                  Elimina
                </button>
              </div>
            </motion.article>
          ) : (
            <motion.div key="none" {...fade}>
              <EmptyState icon={MailOpen} title="Nessun messaggio aperto" text="Seleziona un messaggio dall'elenco o scrivine uno nuovo." />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {draft ? (
          <Compose
            profile={profile}
            roster={roster}
            draft={draft}
            manager={manager}
            onClose={() => setDraft(null)}
            onSent={(text) => {
              setDraft(null);
              setFlash(text);
              switchBox("out");
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

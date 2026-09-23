"use client";

import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { Megaphone, Send } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { AgentMultiPicker } from "../../ui/AgentSearch";
import { Dialog, Field, Status } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import { FormatToolbar, useFormatting } from "../../ui/useFormatting";
import { MAIL_LIMITS } from "./useMail";

export default function Compose({ profile, roster, draft, manager, onClose, onSent }) {
  const me = profile.discordId;
  const [to, setTo] = useState(draft.to || []);
  const [broadcast, setBroadcast] = useState(false);
  const [subject, setSubject] = useState(draft.subject || "");
  const [body, setBody] = useState(draft.body || "");
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState(null);
  const fmt = useFormatting();
  const everyone = (roster || []).filter((a) => a.id !== me).map((a) => a.id);
  const recipients = broadcast ? everyone : to;

  async function send() {
    if (!recipients.length) return setStatus({ kind: "error", text: "Aggiungi almeno un destinatario." });
    if (recipients.length > MAIL_LIMITS.to) return setStatus({ kind: "error", text: `Massimo ${MAIL_LIMITS.to} destinatari.` });
    if (!subject.trim()) return setStatus({ kind: "error", text: "Scrivi un oggetto." });
    if (!body.trim()) return setStatus({ kind: "error", text: "Il messaggio è vuoto." });
    setStatus({ kind: "busy", text: "Invio in corso…" });
    try {
      await addDoc(collection(db, "mail"), {
        from: me,
        fromNome: profile.nome,
        fromQualifica: profile.qualifica || "",
        to: recipients,
        subject: subject.trim().slice(0, MAIL_LIMITS.subject),
        body: body.trim().slice(0, MAIL_LIMITS.body),
        broadcast,
        readBy: [],
        deletedBy: [],
        createdAt: serverTimestamp(),
      });
      onSent(broadcast ? "Circolare inviata a tutto il personale." : "Messaggio inviato.");
    } catch {
      setStatus({ kind: "error", text: "Invio non riuscito. Riprova tra poco." });
    }
  }

  return (
    <Dialog title="Nuovo messaggio" kicker="Posta Interna" onClose={onClose} wide>
      <div className="hr-card is-plain">
        {manager ? (
          <label className="check-row">
            <input type="checkbox" checked={broadcast} onChange={(e) => setBroadcast(e.target.checked)} />
            <Megaphone size={15} strokeWidth={1.9} />
            <span>
              Circolare a tutto il personale <small>({everyone.length} agenti)</small>
            </span>
          </label>
        ) : null}
        {broadcast ? null : (
          <Field label="Destinatari">
            <AgentMultiPicker roster={(roster || []).filter((a) => a.id !== me)} value={to} onChange={setTo} />
          </Field>
        )}
        <Field label="Oggetto">
          <input maxLength={MAIL_LIMITS.subject} value={subject} onChange={(e) => setSubject(e.target.value)} />
        </Field>
        <div className="field">
          <div className="field-head">
            <span>Messaggio</span>
            <div className="seg">
              <button type="button" className={preview ? "" : "is-active"} onClick={() => setPreview(false)}>
                Scrivi
              </button>
              <button type="button" className={preview ? "is-active" : ""} onClick={() => setPreview(true)}>
                Anteprima
              </button>
            </div>
          </div>
          {preview ? (
            <Markdown className="md-preview" text={body || "*Niente da mostrare*"} />
          ) : (
            <>
              <FormatToolbar fmt={fmt} />
              <textarea rows={9} maxLength={MAIL_LIMITS.body} {...fmt.bind("body", body, setBody)} />
            </>
          )}
          <small className="hr-hint">
            **grassetto**, *corsivo*, __sottolineato__, &gt; citazione, - elenco · {body.length}/{MAIL_LIMITS.body}
          </small>
        </div>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={send} disabled={status?.kind === "busy"}>
            <Send size={14} strokeWidth={2} />
            Invia
          </button>
        </div>
      </div>
    </Dialog>
  );
}

"use client";

import { useMemo, useState } from "react";
import { addDoc, collection, doc, limit, orderBy, serverTimestamp, updateDoc } from "firebase/firestore";
import { CalendarClock, Clock, Send, Trash2 } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { addDays, fmtDay, isoDay } from "@/lib/dates";
import { HR_OWNER_ID, SHIFT_THREAD_ID, WEBHOOK_AVATAR, WEBHOOK_USERNAME, buildShiftEmbed, fmtDuration, shiftMinutes, webhookMessageUrl } from "@/lib/hr";
import { Badge, EmptyState, Field, Status } from "../ui/Kit";
import { useCollection } from "../ui/useCollection";
import EmbedPreview from "./EmbedPreview";
import { useHrConfig } from "./useHr";

// Turni di servizio degli Addetti e dei Funzionari: si registra il turno e
// parte il messaggio "Turno odierno" nel thread dei turni su Discord.
export default function StaffShifts({ profile }) {
  const me = profile.discordId;
  const owner = me === HR_OWNER_ID;
  const config = useHrConfig();
  const [date, setDate] = useState(isoDay());
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [status, setStatus] = useState(null);
  const shifts = useCollection("staffShifts", [orderBy("createdAt", "desc"), limit(200)], [], { sort: null });

  const minutes = shiftMinutes(start, end);
  const form = { discordId: me, matricola: profile.matricola, date, start, end };
  const embed = buildShiftEmbed(form);

  const live = (shifts || []).filter((s) => !s.deleted);
  const weekFrom = addDays(isoDay(), -6);
  const week = live.filter((s) => s.date >= weekFrom);
  const mineWeek = week.filter((s) => s.by === me).reduce((n, s) => n + (s.minutes || 0), 0);
  const byPerson = useMemo(() => {
    const m = new Map();
    for (const s of week) {
      const row = m.get(s.by) || { nome: s.nome, matricola: s.matricola, minutes: 0, count: 0 };
      row.minutes += s.minutes || 0;
      row.count += 1;
      m.set(s.by, row);
    }
    return [...m.values()].sort((a, b) => b.minutes - a.minutes);
  }, [week]);

  async function send() {
    if (!start || !end) return setStatus({ kind: "error", text: "Indica l'orario di inizio e di fine." });
    if (!minutes) return setStatus({ kind: "error", text: "Inizio e fine coincidono." });
    if (date > isoDay()) return setStatus({ kind: "error", text: "La data non può essere nel futuro." });
    if (config === null) return setStatus({ kind: "error", text: "Configurazione in caricamento: riprova tra un attimo." });
    const webhook = config?.equipWebhook;
    if (!webhook) return setStatus({ kind: "error", text: "Webhook non configurato: chiedi al responsabile di impostarlo in Gestione accessi." });
    setStatus({ kind: "busy", text: "Invio su Discord…" });
    const url = new URL(webhook);
    url.searchParams.set("wait", "true");
    url.searchParams.set("thread_id", SHIFT_THREAD_ID);
    let messageId = "";
    try {
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: WEBHOOK_USERNAME,
          avatar_url: WEBHOOK_AVATAR,
          content: `<@${me}>`,
          allowed_mentions: { users: [me] },
          embeds: [buildShiftEmbed(form)],
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      messageId = String((await res.json()).id || "");
    } catch (err) {
      return setStatus({ kind: "error", text: `Discord non ha accettato il messaggio (${err.message}). Controlla il webhook in Gestione accessi.` });
    }
    try {
      await addDoc(collection(db, "staffShifts"), {
        by: me,
        nome: profile.nome || "",
        matricola: profile.matricola || "",
        date,
        start,
        end,
        minutes,
        messageId: /^\d{5,25}$/.test(messageId) ? messageId : "",
        createdAt: serverTimestamp(),
      });
      logAction(profile, "risorse-umane", `Turno di servizio ${fmtDay(date)} ${start}–${end}`, { detail: fmtDuration(minutes) });
      setStart("");
      setEnd("");
      setStatus({ kind: "ok", text: `Turno registrato e pubblicato su Discord (${fmtDuration(minutes)}).` });
    } catch {
      setStatus({ kind: "error", text: "Pubblicato su Discord ma non salvato nella dashboard: riprova più tardi." });
    }
  }

  async function remove(s) {
    if (!window.confirm(`Eliminare il turno di ${s.nome} del ${fmtDay(s.date)}?`)) return;
    const webhook = config?.equipWebhook;
    if (webhook && s.messageId) {
      await fetch(webhookMessageUrl(webhook, s.messageId, SHIFT_THREAD_ID), { method: "DELETE" }).catch(() => null);
    }
    await updateDoc(doc(db, "staffShifts", s.id), { deleted: true, deletedBy: me, deletedAt: serverTimestamp() }).catch(() => null);
    logAction(profile, "risorse-umane", `Eliminato il turno di ${s.nome} del ${fmtDay(s.date)}`, { detail: `${s.start}–${s.end}` });
  }

  return (
    <div className="hr-release st-shifts">
      <section className="hr-card">
        <h3>
          <CalendarClock size={16} strokeWidth={1.9} />
          Registra il turno
        </h3>
        <div className="grid-3">
          <Field label="Data">
            <input type="date" max={isoDay()} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Inizio servizio">
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Fine servizio">
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <p className="st-total">
          <Clock size={14} strokeWidth={2} />
          Ore totali: <b>{fmtDuration(minutes)}</b>
          <span>· questa settimana: {fmtDuration(mineWeek)}</span>
        </p>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-accent" onClick={send} disabled={status?.kind === "busy"}>
            <Send size={14} strokeWidth={2} />
            Registra e invia
          </button>
        </div>
      </section>

      <aside className="hr-preview">
        <p className="hr-preview-title">Anteprima su Discord</p>
        <div className="hr-preview-canvas">
          <div className="dc-msg-head">
            <img src={WEBHOOK_AVATAR} alt="" />
            <strong>{WEBHOOK_USERNAME}</strong>
            <span className="dc-app">APP</span>
          </div>
          <p className="st-content">
            <span className="dc-mention">@{profile.nome}</span>
          </p>
          <EmbedPreview embed={embed} />
        </div>
      </aside>

      <section className="hr-card st-list">
        <h3>
          <Clock size={16} strokeWidth={1.9} />
          Ultimi 7 giorni
        </h3>
        {byPerson.length ? (
          <ul className="st-people">
            {byPerson.map((p) => (
              <li key={p.matricola + p.nome}>
                <span>
                  <strong>{p.nome}</strong>
                  <small>
                    {p.matricola} · {p.count} {p.count === 1 ? "turno" : "turni"}
                  </small>
                </span>
                <Badge tone="ok">{fmtDuration(p.minutes)}</Badge>
              </li>
            ))}
          </ul>
        ) : null}
        {shifts === null ? (
          <p className="tb-empty">Caricamento…</p>
        ) : live.length === 0 ? (
          <EmptyState icon={CalendarClock} title="Nessun turno registrato" />
        ) : (
          <ul className="rec-list">
            {live.slice(0, 40).map((s) => (
              <li key={s.id} className="rec-card">
                <div className="rec-card-head">
                  <div>
                    <span className="rec-code">Turno odierno · {fmtDay(s.date)}</span>
                    <strong>{s.nome}</strong>
                  </div>
                  <Badge tone="ok">{fmtDuration(s.minutes)}</Badge>
                </div>
                <div className="rec-card-meta">
                  <span>{s.matricola}</span>
                  <span>
                    {s.start}–{s.end}
                  </span>
                  {s.messageId ? <span>su Discord</span> : null}
                  {owner ? (
                    <button type="button" className="link-btn is-danger" onClick={() => remove(s)}>
                      <Trash2 size={12} strokeWidth={2} /> Elimina
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

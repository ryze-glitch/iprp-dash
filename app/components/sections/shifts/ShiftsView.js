"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, arrayRemove, arrayUnion, collection, doc, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { addDays, dayLabel, fmtDay, isoDay, weekStart } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { fade } from "@/lib/motion";
import { Badge, Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import { useCollection } from "../../ui/useCollection";
import { absentOn, useApprovedLeave } from "../leave/LeaveView";

export const SHIFT_TYPES = ["Pattuglia", "Volante", "Centrale Operativa", "Servizio d'ordine", "Ufficio", "Formazione"];
const TYPE_TONE = {
  Pattuglia: "accent",
  Volante: "accent",
  "Centrale Operativa": "info",
  "Servizio d'ordine": "warn",
  Ufficio: "muted",
  Formazione: "ok",
};

const byTime = (a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start);

function ShiftForm({ profile, shift, defaultDate, onClose }) {
  const editing = Boolean(shift);
  const [date, setDate] = useState(shift?.date || defaultDate);
  const [start, setStart] = useState(shift?.start || "20:00");
  const [end, setEnd] = useState(shift?.end || "23:00");
  const [type, setType] = useState(shift?.type || SHIFT_TYPES[0]);
  const [title, setTitle] = useState(shift?.title || "");
  const [slots, setSlots] = useState(shift?.slots || 4);
  const [note, setNote] = useState(shift?.note || "");
  const [status, setStatus] = useState(null);

  async function save(e) {
    e.preventDefault();
    const n = Number(slots);
    if (!date || !start || !end) return setStatus({ kind: "error", text: "Indica data e orari." });
    if (!Number.isInteger(n) || n < 1 || n > 50) return setStatus({ kind: "error", text: "I posti vanno da 1 a 50." });
    if (editing && n < shift.members.length)
      return setStatus({ kind: "error", text: `Ci sono già ${shift.members.length} prenotati: non puoi scendere sotto.` });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    const data = { date, start, end, type, title: title.trim().slice(0, 80), slots: n, note: note.trim().slice(0, 500) };
    try {
      if (editing) {
        await updateDoc(doc(db, "shifts", shift.id), { ...data, updatedBy: profile.discordId, updatedAt: serverTimestamp() });
      } else {
        await addDoc(collection(db, "shifts"), {
          ...data,
          members: [],
          cancelled: false,
          createdBy: profile.discordId,
          createdNome: profile.nome,
          createdAt: serverTimestamp(),
        });
        publish(profile, {
          kind: "turno",
          title: `Nuovo turno: ${type} ${fmtDay(date, { weekday: true })}, ${start}–${end}`,
          text: `${data.title ? `${data.title} · ` : ""}${n} posti disponibili. Prenota dalla dashboard.`,
          view: "turni",
          hash: "turni-di-servizio",
        });
      }
      logAction(profile, "turni", `${editing ? "Modificato" : "Creato"} il turno ${type} del ${fmtDay(date)}`, {
        detail: `${start}–${end} · ${n} posti`,
        view: "turni",
      });
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? "Modifica turno" : "Nuovo turno"} kicker="Turni di Servizio" onClose={onClose}>
      <form className="hr-card is-plain" onSubmit={save}>
        <div className="grid-3">
          <Field label="Data">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Inizio">
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="Fine">
            <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Tipo di servizio">
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {SHIFT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label="Posti disponibili">
            <input type="number" min={1} max={50} value={slots} onChange={(e) => setSlots(e.target.value)} />
          </Field>
        </div>
        <Field label="Zona o descrizione breve">
          <input maxLength={80} placeholder="es. Centro città, Questura" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Note">
          <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="submit" className="btn-accent" disabled={status?.kind === "busy"}>
            {editing ? "Salva modifiche" : "Crea turno"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function ShiftCard({ s, me, profile, manager, nameOf, absent, onEdit }) {
  const joined = s.members.includes(me);
  const full = s.members.length >= s.slots;
  const past = s.date < isoDay();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      await updateDoc(doc(db, "shifts", s.id), { members: joined ? arrayRemove(me) : arrayUnion(me) });
    } catch {
      /* posti esauriti nel frattempo o regole: lo stato live si riallinea */
    }
    setBusy(false);
  }

  async function kick(id) {
    await updateDoc(doc(db, "shifts", s.id), {
      members: arrayRemove(id),
      updatedBy: me,
      updatedAt: serverTimestamp(),
    })
      .then(() => logAction(profile, "turni", `Rimosso ${nameOf(id)} dal turno del ${fmtDay(s.date)}`, { view: "turni" }))
      .catch(() => {});
  }

  async function cancelShift() {
    await updateDoc(doc(db, "shifts", s.id), { cancelled: true, updatedBy: me, updatedAt: serverTimestamp() })
      .then(() => logAction(profile, "turni", `Annullato il turno ${s.type} del ${fmtDay(s.date)}`, { detail: `${s.start}–${s.end}`, view: "turni" }))
      .catch(() => {});
  }

  return (
    <div className={`shift${joined ? " is-mine" : ""}${past ? " is-past" : ""}`}>
      <div className="shift-top">
        <span className="shift-time">
          <Clock size={12} strokeWidth={2} />
          {s.start}–{s.end}
        </span>
        {manager ? (
          <span className="shift-tools">
            <button type="button" aria-label="Modifica turno" title="Modifica" onClick={() => onEdit(s)}>
              <Pencil size={12} strokeWidth={2} />
            </button>
            <button type="button" aria-label="Annulla turno" title="Annulla turno" onClick={cancelShift}>
              <Trash2 size={12} strokeWidth={2} />
            </button>
          </span>
        ) : null}
      </div>
      <Badge tone={TYPE_TONE[s.type] || "info"}>{s.type}</Badge>
      {s.title ? <p className="shift-title">{s.title}</p> : null}
      {s.note ? <p className="shift-note">{s.note}</p> : null}
      <div className="shift-slots">
        <Users size={12} strokeWidth={2} />
        {s.members.length}/{s.slots}
        <span className="shift-bar">
          <i style={{ width: `${Math.min(100, (s.members.length / s.slots) * 100)}%` }} />
        </span>
      </div>
      {s.members.length ? (
        <ul className="shift-members">
          {s.members.map((id) => (
            <li key={id} className={absent.has(id) ? "is-absent" : undefined} title={absent.has(id) ? "In permesso quel giorno" : undefined}>
              {id === me ? "Tu" : nameOf(id)}
              {manager && id !== me && !past ? (
                <button type="button" aria-label="Rimuovi dal turno" onClick={() => kick(id)}>
                  <X size={10} strokeWidth={2.4} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {past ? null : (
        <button type="button" className={joined ? "btn-ghost shift-btn" : "btn-accent shift-btn"} disabled={busy || (!joined && full)} onClick={toggle}>
          {joined ? "Annulla prenotazione" : full ? "Completo" : "Prenota"}
        </button>
      )}
    </div>
  );
}

export default function ShiftsView({ profile, roster }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const today = isoDay();
  const [week, setWeek] = useState(() => weekStart(today));
  const [form, setForm] = useState(null);
  const weekEnd = addDays(week, 6);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(week, i)), [week]);

  const shifts = useCollection("shifts", [where("date", ">=", week), where("date", "<=", weekEnd)], [week], { sort: null });
  const mine = useCollection("shifts", [where("members", "array-contains", me)], [me], { sort: null });
  const approved = useApprovedLeave();

  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  const nameOf = (id) => byId.get(id)?.nome || "Agente";
  const active = (shifts || []).filter((s) => !s.cancelled).sort(byTime);
  const next = (mine || []).filter((s) => !s.cancelled && s.date >= today).sort(byTime)[0];
  const myWeek = active.filter((s) => s.members.includes(me)).length;

  return (
    <div className="section">
      <div className="shift-summary">
        <div className="stat-tile">
          <div className="stat-tile-value is-small">
            {next ? `${dayLabel(next.date).weekday} ${dayLabel(next.date).day} · ${next.start}` : "—"}
          </div>
          <div className="stat-tile-label">{next ? `Prossimo turno: ${next.type}` : "Nessun turno prenotato"}</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{myWeek}</div>
          <div className="stat-tile-label">I tuoi turni questa settimana</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{active.length}</div>
          <div className="stat-tile-label">Turni in calendario</div>
        </div>
      </div>

      <div className="section-toolbar">
        <div className="week-nav">
          <button type="button" className="tb-btn" aria-label="Settimana precedente" onClick={() => setWeek(addDays(week, -7))}>
            <ChevronLeft size={16} strokeWidth={2} />
          </button>
          <strong>
            {fmtDay(week)} – {fmtDay(weekEnd)}
          </strong>
          <button type="button" className="tb-btn" aria-label="Settimana successiva" onClick={() => setWeek(addDays(week, 7))}>
            <ChevronRight size={16} strokeWidth={2} />
          </button>
          {week !== weekStart(today) ? (
            <button type="button" className="btn-ghost is-small" onClick={() => setWeek(weekStart(today))}>
              Oggi
            </button>
          ) : null}
        </div>
        {manager ? (
          <button type="button" className="btn-accent" onClick={() => setForm({ date: week < today && weekEnd >= today ? today : week })}>
            <Plus size={15} strokeWidth={2} />
            Nuovo turno
          </button>
        ) : null}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={week} className="week" {...fade}>
          {shifts === null ? (
            <p className="tb-empty">Caricamento…</p>
          ) : (
            days.map((day) => {
              const list = active.filter((s) => s.date === day);
              const label = dayLabel(day);
              const absent = new Set(absentOn(approved, day).map((r) => r.by));
              return (
                <section key={day} className={`week-day${day === today ? " is-today" : ""}${day < today ? " is-past" : ""}`}>
                  <header>
                    <span>{label.weekday}</span>
                    <strong>{label.day}</strong>
                    <small>{label.month}</small>
                    {manager && day >= today ? (
                      <button type="button" aria-label={`Nuovo turno ${fmtDay(day)}`} title="Nuovo turno" onClick={() => setForm({ date: day })}>
                        <Plus size={13} strokeWidth={2} />
                      </button>
                    ) : null}
                  </header>
                  {list.length ? (
                    list.map((s) => (
                      <ShiftCard key={s.id} s={s} me={me} profile={profile} manager={manager} nameOf={nameOf} absent={absent} onEdit={(x) => setForm({ shift: x })} />
                    ))
                  ) : (
                    <p className="week-empty">Nessun turno</p>
                  )}
                </section>
              );
            })
          )}
        </motion.div>
      </AnimatePresence>

      {shifts && !active.length ? (
        <EmptyState
          icon={manager ? CalendarDays : CalendarCheck}
          title="Settimana libera"
          text={manager ? "Crea il primo turno con il pulsante “Nuovo turno”." : "La dirigenza non ha ancora pubblicato turni per questa settimana."}
        />
      ) : null}

      <AnimatePresence>
        {form ? <ShiftForm profile={profile} shift={form.shift} defaultDate={form.date} onClose={() => setForm(null)} /> : null}
      </AnimatePresence>
    </div>
  );
}

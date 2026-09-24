"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, arrayRemove, arrayUnion, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Award, BookOpen, CalendarDays, Clock, GraduationCap, Library, Lock, MapPin, Pencil, Plus, Unlock, Users } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { fmtDay, isoDay } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { stepSwap } from "@/lib/motion";
import { AgentSearch } from "../../ui/AgentSearch";
import { Badge, Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import RichText from "../../ui/RichText";
import { useCollection } from "../../ui/useCollection";
import { sendMail } from "../mail/useMail";

export const COURSE_CATEGORIES = ["Formazione base", "Specializzazione", "Abilitazione", "Aggiornamento"];

const STATUS = {
  open: { label: "Iscrizioni aperte", tone: "ok" },
  closed: { label: "Iscrizioni chiuse", tone: "warn" },
  done: { label: "Concluso", tone: "muted" },
  cancelled: { label: "Annullato", tone: "danger" },
};

function CourseForm({ profile, roster, course, onClose }) {
  const editing = Boolean(course);
  const [f, setF] = useState(() => ({
    title: course?.title || "",
    category: course?.category || COURSE_CATEGORIES[0],
    description: course?.description || "",
    date: course?.date || isoDay(),
    time: course?.time || "21:00",
    place: course?.place || "Aula formazione, Questura",
    seats: course?.seats || 10,
    instructorId: course?.instructorId || profile.discordId,
    instructorNome: course?.instructorNome || profile.nome,
  }));
  const [status, setStatus] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save() {
    const seats = Number(f.seats);
    if (!f.title.trim()) return setStatus({ kind: "error", text: "Dai un titolo al corso." });
    if (!Number.isInteger(seats) || seats < 1 || seats > 100) return setStatus({ kind: "error", text: "I posti vanno da 1 a 100." });
    if (editing && seats < course.enrolled.length) return setStatus({ kind: "error", text: `Ci sono già ${course.enrolled.length} iscritti.` });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    const data = {
      ...f,
      seats,
      title: f.title.trim().slice(0, 120),
      description: f.description.trim().slice(0, 6000),
      place: f.place.trim().slice(0, 120),
    };
    try {
      if (editing) {
        await updateDoc(doc(db, "courses", course.id), { ...data, updatedBy: profile.discordId, updatedAt: serverTimestamp() });
      } else {
        await addDoc(collection(db, "courses"), {
          ...data,
          enrolled: [],
          certified: [],
          status: "open",
          createdBy: profile.discordId,
          createdAt: serverTimestamp(),
        });
        publish(profile, {
          kind: "corso",
          title: `Nuovo corso: ${data.title}`,
          text: `${data.category} · ${fmtDay(data.date, { weekday: true })} alle ${data.time} · ${data.place}. ${seats} posti, iscrizioni aperte.`,
          view: "formazione",
          hash: "formazione",
        });
      }
      logAction(profile, "formazione", `${editing ? "Modificato" : "Pubblicato"} il corso ${data.title}`, { detail: fmtDay(data.date), view: "formazione" });
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? "Modifica corso" : "Nuovo corso"} kicker="Formazione" onClose={onClose} wide>
      <div className="hr-card is-plain">
        <div className="grid-2">
          <Field label="Titolo">
            <input maxLength={120} placeholder="es. Guida operativa in emergenza" value={f.title} onChange={set("title")} />
          </Field>
          <Field label="Categoria">
            <select value={f.category} onChange={set("category")}>
              {COURSE_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid-3">
          <Field label="Data">
            <input type="date" value={f.date} onChange={set("date")} />
          </Field>
          <Field label="Ora">
            <input type="time" value={f.time} onChange={set("time")} />
          </Field>
          <Field label="Posti">
            <input type="number" min={1} max={100} value={f.seats} onChange={set("seats")} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Luogo">
            <input maxLength={120} value={f.place} onChange={set("place")} />
          </Field>
          <div className="field">
            <span>Istruttore: {f.instructorNome}</span>
            <AgentSearch
              roster={roster}
              placeholder="Cambia istruttore"
              onPick={(a) => setF((x) => ({ ...x, instructorId: a.id, instructorNome: a.nome }))}
            />
          </div>
        </div>
        <RichText label="Programma del corso" value={f.description} onChange={(description) => setF((x) => ({ ...x, description }))} rows={7} max={6000} />
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
            {editing ? "Salva modifiche" : "Pubblica corso"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function ResultsForm({ profile, course, nameOf, onClose }) {
  const [passed, setPassed] = useState(course.certified?.length ? course.certified : course.enrolled);
  const [status, setStatus] = useState(null);
  const toggle = (id) => setPassed((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function save() {
    setStatus({ kind: "busy", text: "Salvataggio…" });
    try {
      await updateDoc(doc(db, "courses", course.id), {
        status: "done",
        certified: passed,
        updatedBy: profile.discordId,
        updatedAt: serverTimestamp(),
      });
      const fresh = passed.filter((id) => !(course.certified || []).includes(id));
      logAction(profile, "formazione", `Concluso il corso ${course.title}`, {
        detail: passed.length ? `Certificati: ${passed.map(nameOf).join(", ")}` : "Nessun certificato",
        view: "formazione",
      });
      sendMail(
        profile,
        fresh,
        `Certificazione: ${course.title}`,
        `Hai superato il corso **${course.title}** (${course.category}) del ${fmtDay(course.date)}.\n\nLa certificazione è ora nel tuo *Fascicolo Operatore*.`
      );
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title="Chiudi corso e certifica" kicker={course.title} onClose={onClose}>
      <div className="hr-card is-plain">
        <p className="hr-hint">Seleziona chi ha superato il corso: riceverà la certificazione nel fascicolo e un messaggio.</p>
        {course.enrolled.length ? (
          <ul className="check-list">
            {course.enrolled.map((id) => (
              <li key={id}>
                <label className="check-row">
                  <input type="checkbox" checked={passed.includes(id)} onChange={() => toggle(id)} />
                  <span>{nameOf(id)}</span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hr-hint">Nessun iscritto.</p>
        )}
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
            <Award size={14} strokeWidth={2} />
            Concludi corso
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function CourseCard({ c, me, manager, profile, nameOf, onEdit, onResults }) {
  const st = STATUS[c.status] || STATUS.open;
  const enrolled = c.enrolled.includes(me);
  const full = c.enrolled.length >= c.seats;
  const staff = manager || c.instructorId === me;
  const [open, setOpen] = useState(false);

  const toggle = () => updateDoc(doc(db, "courses", c.id), { enrolled: enrolled ? arrayRemove(me) : arrayUnion(me) }).catch(() => {});
  const setStatus = (status) =>
    updateDoc(doc(db, "courses", c.id), { status, updatedBy: me, updatedAt: serverTimestamp() }).catch(() => {});

  return (
    <li className={`course${enrolled ? " is-mine" : ""}`}>
      <div className="rec-card-head">
        <div>
          <span className="rec-code">{c.category}</span>
          <strong>{c.title}</strong>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      <div className="rec-card-meta">
        <span>
          <CalendarDays size={12} strokeWidth={2} /> {fmtDay(c.date, { weekday: true })}
        </span>
        <span>
          <Clock size={12} strokeWidth={2} /> {c.time}
        </span>
        <span>
          <MapPin size={12} strokeWidth={2} /> {c.place}
        </span>
        <span>
          <GraduationCap size={12} strokeWidth={2} /> {c.instructorNome}
        </span>
      </div>
      <div className="shift-slots">
        <Users size={12} strokeWidth={2} />
        {c.enrolled.length}/{c.seats} iscritti
        <span className="shift-bar">
          <i style={{ width: `${Math.min(100, (c.enrolled.length / c.seats) * 100)}%` }} />
        </span>
      </div>
      {c.description ? (
        <>
          <button type="button" className="link-btn" onClick={() => setOpen((o) => !o)}>
            <BookOpen size={13} strokeWidth={2} />
            {open ? "Nascondi programma" : "Leggi il programma"}
          </button>
          <AnimatePresence initial={false}>
            {open ? (
              <motion.div className="course-desc" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.2 }}>
                <Markdown text={c.description} />
              </motion.div>
            ) : null}
          </AnimatePresence>
        </>
      ) : null}
      {staff && c.enrolled.length ? <p className="shift-note">Iscritti: {c.enrolled.map(nameOf).join(", ")}</p> : null}
      {c.status === "done" && c.certified?.length ? <p className="shift-note">Certificati: {c.certified.map(nameOf).join(", ")}</p> : null}
      <div className="hearing-actions">
        {c.status === "open" ? (
          <button type="button" className={enrolled ? "btn-ghost is-small" : "btn-accent is-small"} disabled={!enrolled && full} onClick={toggle}>
            {enrolled ? "Annulla iscrizione" : full ? "Posti esauriti" : "Iscriviti"}
          </button>
        ) : enrolled && c.status === "closed" ? (
          <span className="badge is-info">Sei iscritto</span>
        ) : null}
        {staff && (c.status === "open" || c.status === "closed") ? (
          <>
            <button type="button" className="btn-ghost is-small" onClick={() => setStatus(c.status === "open" ? "closed" : "open")}>
              {c.status === "open" ? <Lock size={13} strokeWidth={2} /> : <Unlock size={13} strokeWidth={2} />}
              {c.status === "open" ? "Chiudi iscrizioni" : "Riapri iscrizioni"}
            </button>
            <button type="button" className="btn-ghost is-small" onClick={() => onEdit(c)}>
              <Pencil size={13} strokeWidth={2} />
              Modifica
            </button>
            <button type="button" className="btn-ghost is-small" onClick={() => onResults(c)}>
              <Award size={13} strokeWidth={2} />
              Concludi e certifica
            </button>
          </>
        ) : null}
      </div>
    </li>
  );
}

export default function TrainingView({ profile, roster }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const [tab, setTab] = useState("catalog");
  const [form, setForm] = useState(null);
  const [results, setResults] = useState(null);
  const all = useCollection("courses", [], [], { sort: null });

  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  const nameOf = (id) => byId.get(id)?.nome || "Agente";
  const sorted = (all || []).slice().sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const catalog = sorted.filter((c) => c.status === "open" || c.status === "closed");
  const mine = sorted.filter((c) => c.enrolled.includes(me) && c.status !== "cancelled");
  const certs = sorted.filter((c) => c.status === "done" && (c.certified || []).includes(me)).reverse();
  const archive = sorted.filter((c) => c.status === "done" || c.status === "cancelled").reverse();

  const tabs = [
    { key: "catalog", label: "Corsi", Icon: GraduationCap, count: catalog.length },
    { key: "mine", label: "I miei corsi", Icon: BookOpen },
    { key: "certs", label: "Certificazioni", Icon: Award, count: certs.length },
    { key: "archive", label: "Archivio", Icon: Library },
  ];
  const list = { catalog, mine, archive }[tab];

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
        {manager ? (
          <button type="button" className="btn-accent" onClick={() => setForm({})}>
            <Plus size={15} strokeWidth={2} />
            Nuovo corso
          </button>
        ) : null}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} {...stepSwap}>
          {all === null ? (
            <p className="tb-empty">Caricamento…</p>
          ) : tab === "certs" ? (
            certs.length ? (
              <ul className="cert-grid">
                {certs.map((c) => (
                  <li key={c.id} className="cert">
                    <Award size={26} strokeWidth={1.6} />
                    <strong>{c.title}</strong>
                    <span>{c.category}</span>
                    <small>
                      {fmtDay(c.date)} · Istruttore {c.instructorNome}
                    </small>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Award} title="Nessuna certificazione" text="Iscriviti a un corso: quando lo supererai la certificazione comparirà qui." />
            )
          ) : list.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title={tab === "catalog" ? "Nessun corso in programma" : tab === "mine" ? "Non sei iscritto a nessun corso" : "Archivio vuoto"}
            />
          ) : (
            <ul className="rec-list">
              {list.map((c) => (
                <CourseCard
                  key={c.id}
                  c={c}
                  me={me}
                  manager={manager}
                  profile={profile}
                  nameOf={nameOf}
                  onEdit={(x) => setForm({ course: x })}
                  onResults={setResults}
                />
              ))}
            </ul>
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {form ? <CourseForm key="form" profile={profile} roster={roster} course={form.course} onClose={() => setForm(null)} /> : null}
        {results ? <ResultsForm key="results" profile={profile} course={results} nameOf={nameOf} onClose={() => setResults(null)} /> : null}
      </AnimatePresence>
    </div>
  );
}

// Per il Fascicolo Operatore.
export function certificationsOf(courses, id) {
  return (courses || []).filter((c) => c.status === "done" && (c.certified || []).includes(id));
}

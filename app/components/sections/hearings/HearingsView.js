"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, arrayRemove, arrayUnion, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Ban, CalendarClock, CheckCircle2, Clock, Gavel, MapPin, Pencil, Plus, Scale, UserCheck } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { dayLabel, fmtDay, isoDay } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { stepSwap } from "@/lib/motion";
import { AgentMultiPicker } from "../../ui/AgentSearch";
import { Badge, Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import { useCollection } from "../../ui/useCollection";
import { sendMail } from "../mail/useMail";

export const HEARING_TYPES = ["Convalida dell'arresto", "Direttissima", "Udienza preliminare", "Dibattimento", "Riesame"];

const STATUS = {
  scheduled: { label: "In programma", tone: "accent" },
  held: { label: "Conclusa", tone: "ok" },
  cancelled: { label: "Annullata", tone: "muted" },
};

const byWhen = (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time);

function HearingForm({ profile, roster, hearing, onClose }) {
  const editing = Boolean(hearing);
  const [f, setF] = useState(() => ({
    date: hearing?.date || isoDay(),
    time: hearing?.time || "21:00",
    place: hearing?.place || "Tribunale",
    type: hearing?.type || HEARING_TYPES[0],
    defendant: hearing?.defendant || "",
    charges: hearing?.charges || "",
    judge: hearing?.judge || "",
    notes: hearing?.notes || "",
    convocati: hearing?.convocati || [],
  }));
  const [status, setStatus] = useState(null);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save() {
    if (!f.defendant.trim()) return setStatus({ kind: "error", text: "Indica l'imputato." });
    if (!f.date || !f.time) return setStatus({ kind: "error", text: "Indica data e ora." });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    const data = {
      ...f,
      place: f.place.trim().slice(0, 120),
      defendant: f.defendant.trim().slice(0, 120),
      charges: f.charges.trim().slice(0, 500),
      judge: f.judge.trim().slice(0, 120),
      notes: f.notes.trim().slice(0, 1000),
    };
    try {
      if (editing) {
        const confirmed = (hearing.confirmed || []).filter((id) => data.convocati.includes(id));
        await updateDoc(doc(db, "hearings", hearing.id), { ...data, confirmed, updatedBy: profile.discordId, updatedAt: serverTimestamp() });
        const added = data.convocati.filter((id) => !hearing.convocati.includes(id));
        const moved = data.date !== hearing.date || data.time !== hearing.time;
        const notify = moved ? data.convocati : added;
        if (notify.length) {
          sendMail(
            profile,
            notify,
            `${moved ? "Udienza spostata" : "Convocazione udienza"}: ${data.defendant}`,
            `${moved ? "L'udienza è stata **spostata**." : "Sei convocato come teste."}\n\n- **${data.type}** a carico di **${data.defendant}**\n- ${fmtDay(data.date, { weekday: true })}, ore ${data.time}\n- ${data.place}\n\nConferma la presenza nella sezione *Udienze*.`
          );
        }
      } else {
        await addDoc(collection(db, "hearings"), {
          ...data,
          confirmed: [],
          status: "scheduled",
          outcome: "",
          createdBy: profile.discordId,
          createdNome: profile.nome,
          createdAt: serverTimestamp(),
        });
        publish(profile, {
          kind: "udienza",
          to: [],
          title: `Udienza fissata: ${data.type} a carico di ${data.defendant}`,
          text: `${fmtDay(data.date, { weekday: true })}, ore ${data.time} · ${data.place}${data.convocati.length ? ` · ${data.convocati.length} agenti convocati` : ""}`,
          hash: "udienze",
        });
        sendMail(
          profile,
          data.convocati,
          `Convocazione udienza: ${data.defendant}`,
          `Sei convocato come teste.\n\n- **${data.type}** a carico di **${data.defendant}**${data.charges ? ` (${data.charges})` : ""}\n- ${fmtDay(data.date, { weekday: true })}, ore ${data.time}\n- ${data.place}\n\nConferma la presenza nella sezione *Udienze*.`
        );
      }
      logAction(profile, "udienze", `${editing ? "Modificata" : "Fissata"} l'udienza di ${data.defendant}`, {
        detail: `${data.type} · ${fmtDay(data.date)} ${data.time}`,
        view: "udienze",
      });
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? "Modifica udienza" : "Nuova udienza"} kicker="Udienze" onClose={onClose} wide>
      <div className="hr-card is-plain">
        <div className="grid-3">
          <Field label="Data">
            <input type="date" value={f.date} onChange={set("date")} />
          </Field>
          <Field label="Ora">
            <input type="time" value={f.time} onChange={set("time")} />
          </Field>
          <Field label="Tipo">
            <select value={f.type} onChange={set("type")}>
              {HEARING_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Imputato">
            <input maxLength={120} value={f.defendant} onChange={set("defendant")} />
          </Field>
          <Field label="Capi d'imputazione">
            <input maxLength={500} placeholder="es. Rapina aggravata, resistenza a P.U." value={f.charges} onChange={set("charges")} />
          </Field>
        </div>
        <div className="grid-2">
          <Field label="Aula / luogo">
            <input maxLength={120} value={f.place} onChange={set("place")} />
          </Field>
          <Field label="Giudice / P.M.">
            <input maxLength={120} value={f.judge} onChange={set("judge")} />
          </Field>
        </div>
        <Field label="Agenti convocati (testi)">
          <AgentMultiPicker roster={roster} value={f.convocati} onChange={(convocati) => setF((x) => ({ ...x, convocati }))} />
        </Field>
        <Field label="Note">
          <textarea rows={3} maxLength={1000} value={f.notes} onChange={set("notes")} />
        </Field>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
            {editing ? "Salva modifiche" : "Fissa udienza"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function OutcomeForm({ profile, hearing, onClose }) {
  const [outcome, setOutcome] = useState(hearing.outcome || "");
  const [status, setStatus] = useState(null);

  async function save() {
    if (!outcome.trim()) return setStatus({ kind: "error", text: "Scrivi l'esito." });
    try {
      await updateDoc(doc(db, "hearings", hearing.id), {
        status: "held",
        outcome: outcome.trim().slice(0, 1000),
        updatedBy: profile.discordId,
        updatedAt: serverTimestamp(),
      });
      logAction(profile, "udienze", `Registrato l'esito dell'udienza di ${hearing.defendant}`, { detail: outcome.trim().slice(0, 200), view: "udienze" });
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title="Esito dell'udienza" kicker={hearing.defendant} onClose={onClose}>
      <div className="hr-card is-plain">
        <Field label="Esito">
          <textarea rows={5} maxLength={1000} placeholder="es. Arresto convalidato, custodia cautelare in carcere." value={outcome} onChange={(e) => setOutcome(e.target.value)} />
        </Field>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save}>
            Registra esito
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function HearingCard({ h, me, manager, nameOf, onEdit, onOutcome, profile }) {
  const st = STATUS[h.status] || STATUS.scheduled;
  const label = dayLabel(h.date);
  const convocato = h.convocati.includes(me);
  const confirmed = (h.confirmed || []).includes(me);

  const toggleConfirm = () =>
    updateDoc(doc(db, "hearings", h.id), { confirmed: confirmed ? arrayRemove(me) : arrayUnion(me) }).catch(() => {});
  const cancel = () =>
    updateDoc(doc(db, "hearings", h.id), { status: "cancelled", updatedBy: profile.discordId, updatedAt: serverTimestamp() })
      .then(() => logAction(profile, "udienze", `Annullata l'udienza di ${h.defendant}`, { detail: fmtDay(h.date), view: "udienze" }))
      .catch(() => {});

  return (
    <li className={`hearing${convocato ? " is-mine" : ""}`}>
      <div className="hearing-date">
        <span>{label.weekday}</span>
        <strong>{label.day}</strong>
        <small>{label.month}</small>
      </div>
      <div className="hearing-body">
        <div className="rec-card-head">
          <div>
            <span className="rec-code">{h.type}</span>
            <strong>{h.defendant}</strong>
          </div>
          <Badge tone={st.tone}>{st.label}</Badge>
        </div>
        {h.charges ? <p className="rec-card-text">{h.charges}</p> : null}
        <div className="rec-card-meta">
          <span>
            <Clock size={12} strokeWidth={2} /> {h.time}
          </span>
          <span>
            <MapPin size={12} strokeWidth={2} /> {h.place}
          </span>
          {h.judge ? (
            <span>
              <Scale size={12} strokeWidth={2} /> {h.judge}
            </span>
          ) : null}
        </div>
        {h.convocati.length ? (
          <ul className="shift-members">
            {h.convocati.map((id) => (
              <li key={id} className={(h.confirmed || []).includes(id) ? "is-confirmed" : undefined}>
                {(h.confirmed || []).includes(id) ? <UserCheck size={11} strokeWidth={2.2} /> : null}
                {id === me ? "Tu" : nameOf(id)}
              </li>
            ))}
          </ul>
        ) : null}
        {h.notes ? <p className="shift-note">{h.notes}</p> : null}
        {h.outcome ? (
          <p className="rec-card-note">
            <strong>Esito:</strong> {h.outcome}
          </p>
        ) : null}
        {h.status === "scheduled" && (convocato || manager) ? (
          <div className="hearing-actions">
            {convocato ? (
              <button type="button" className={confirmed ? "btn-ghost is-small" : "btn-accent is-small"} onClick={toggleConfirm}>
                <CheckCircle2 size={13} strokeWidth={2} />
                {confirmed ? "Presenza confermata" : "Conferma presenza"}
              </button>
            ) : null}
            {manager ? (
              <>
                <button type="button" className="btn-ghost is-small" onClick={() => onOutcome(h)}>
                  <Gavel size={13} strokeWidth={2} />
                  Esito
                </button>
                <button type="button" className="btn-ghost is-small" onClick={() => onEdit(h)}>
                  <Pencil size={13} strokeWidth={2} />
                  Modifica
                </button>
                <button type="button" className="btn-ghost is-small is-danger" onClick={cancel}>
                  <Ban size={13} strokeWidth={2} />
                  Annulla
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  );
}

export default function HearingsView({ profile, roster }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const today = isoDay();
  const [tab, setTab] = useState("upcoming");
  const [form, setForm] = useState(null);
  const [outcome, setOutcome] = useState(null);
  const all = useCollection("hearings", [], [], { sort: null });

  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  const nameOf = (id) => byId.get(id)?.nome || "Agente";
  const upcoming = (all || []).filter((h) => h.status === "scheduled").sort(byWhen);
  const mine = upcoming.filter((h) => h.convocati.includes(me));
  const past = (all || []).filter((h) => h.status !== "scheduled").sort((a, b) => byWhen(b, a));
  const list = { upcoming, mine, past }[tab];
  const toConfirm = mine.filter((h) => !(h.confirmed || []).includes(me)).length;

  const tabs = [
    { key: "upcoming", label: "In programma", Icon: CalendarClock, count: upcoming.length },
    { key: "mine", label: "Le mie convocazioni", Icon: UserCheck, count: toConfirm },
    { key: "past", label: "Concluse e annullate", Icon: Gavel },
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
        {manager ? (
          <button type="button" className="btn-accent" onClick={() => setForm({})}>
            <Plus size={15} strokeWidth={2} />
            Nuova udienza
          </button>
        ) : null}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} {...stepSwap}>
          {all === null ? (
            <p className="tb-empty">Caricamento…</p>
          ) : list.length === 0 ? (
            <EmptyState
              icon={Gavel}
              title={tab === "mine" ? "Nessuna convocazione" : tab === "past" ? "Archivio vuoto" : "Nessuna udienza in programma"}
              text={tab === "mine" ? "Quando sarai convocato come teste riceverai anche un messaggio in Posta Interna." : undefined}
            />
          ) : (
            <ul className="rec-list">
              {list.map((h) => (
                <HearingCard
                  key={h.id}
                  h={h}
                  me={me}
                  manager={manager}
                  profile={profile}
                  nameOf={nameOf}
                  onEdit={(x) => setForm({ hearing: x })}
                  onOutcome={setOutcome}
                />
              ))}
            </ul>
          )}
          {tab === "upcoming" && upcoming.some((h) => h.date < today) ? (
            <p className="hr-hint">Le udienze con data passata restano “in programma” finché non se ne registra l&apos;esito.</p>
          ) : null}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {form ? <HearingForm key="form" profile={profile} roster={roster} hearing={form.hearing} onClose={() => setForm(null)} /> : null}
        {outcome ? <OutcomeForm key="outcome" profile={profile} hearing={outcome} onClose={() => setOutcome(null)} /> : null}
      </AnimatePresence>
    </div>
  );
}

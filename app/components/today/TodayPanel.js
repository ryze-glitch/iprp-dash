"use client";

import { where } from "firebase/firestore";
import { CalendarDays, CheckCircle2, ChevronRight, ClipboardList, FileText, Gavel, Mail, Power, TrendingUp, UserCheck } from "lucide-react";
import { dayLabel, isoDay, tsMillis } from "@/lib/dates";
import { HR_OWNER_ID } from "@/lib/hr";
import { isManager } from "@/lib/perm";
import { rankLabel } from "@/lib/ranks";
import { useCollection } from "../ui/useCollection";
import { openView } from "../useView";
import { isUnread, useInbox } from "../sections/mail/useMail";
import DutyButton from "../duty/DutyButton";
import { endDuty, fmtHours, totals, useSessionsOf } from "../duty/useDuty";

function Todo({ Icon, count, label, view, param, tone = "" }) {
  return (
    <li>
      <button type="button" className={`today-todo ${tone}`} onClick={() => openView(view, param)}>
        <span className="today-todo-icon">
          <Icon size={15} strokeWidth={1.9} />
        </span>
        <strong>{count}</strong>
        <span>{label}</span>
        <ChevronRight size={14} strokeWidth={2} />
      </button>
    </li>
  );
}

export default function TodayPanel({ profile, onDuty }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const owner = me === HR_OWNER_ID;
  const today = isoDay();
  const mine = (onDuty || []).find((d) => d.id === me);

  const sessions = useSessionsOf(me);
  const shifts = useCollection("shifts", [where("members", "array-contains", me)], [me], { sort: null });
  const hearings = useCollection("hearings", [where("convocati", "array-contains", me)], [me], { sort: null });
  const reports = useCollection("reports", [where("by", "==", me)], [me]);
  const leave = useCollection("leaveRequests", [where("by", "==", me)], [me]);
  const inbox = useInbox(me);
  const leaveAll = useCollection("leaveRequests", [where("status", "==", "pending")], [], { enabled: manager });
  const reportsAll = useCollection("reports", [where("status", "==", "submitted")], [], { enabled: manager });
  const proposals = useCollection("promotions", [where("status", "==", "pending")], [], { enabled: owner });

  const next = (shifts || [])
    .filter((s) => !s.cancelled && s.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))[0];
  const week = totals(sessions, mine ? tsMillis(mine.since) : 0).week;

  const todos = [
    [Mail, (inbox || []).filter((m) => isUnread(m, me)).length, "messaggi da leggere", "posta"],
    [Gavel, (hearings || []).filter((h) => h.status === "scheduled" && !(h.confirmed || []).includes(me)).length, "udienze da confermare", "udienze"],
    [FileText, (reports || []).filter((r) => r.status === "revise").length, "rapporti da correggere", "rapporti"],
    [ClipboardList, (leave || []).filter((r) => r.status === "pending").length, "richieste di permesso in attesa", "permessi"],
    ...(manager
      ? [
          [ClipboardList, (leaveAll || []).length, "permessi da valutare", "permessi", "is-manager"],
          [FileText, (reportsAll || []).filter((r) => r.by !== me).length, "rapporti da revisionare", "rapporti", "is-manager"],
        ]
      : []),
    ...(owner ? [[TrendingUp, (proposals || []).length, "proposte di promozione", "promozioni", "is-manager"]] : []),
  ].filter(([, n]) => n > 0);

  return (
    <section className="today">
      <div className="today-duty">
        <div className="today-duty-head">
          <Power size={16} strokeWidth={2} />
          <div>
            <strong>{mine ? "Sei in servizio" : "Sei fuori servizio"}</strong>
            <small>Questa settimana: {fmtHours(week)}</small>
          </div>
        </div>
        <DutyButton profile={profile} entry={mine} />
        {next ? (
          <button type="button" className="today-next" onClick={() => openView("turni")}>
            <CalendarDays size={14} strokeWidth={1.9} />
            <span>
              Prossimo turno: <strong>{dayLabel(next.date).weekday} {dayLabel(next.date).day} {dayLabel(next.date).month}</strong>, {next.start}–{next.end} · {next.type}
            </span>
          </button>
        ) : (
          <button type="button" className="today-next" onClick={() => openView("turni")}>
            <CalendarDays size={14} strokeWidth={1.9} />
            <span>Nessun turno prenotato · vedi calendario</span>
          </button>
        )}
      </div>

      <div className="today-todos">
        <p className="list-title">Da fare</p>
        {todos.length ? (
          <ul>
            {todos.map(([Icon, count, label, view, tone]) => (
              <Todo key={label} Icon={Icon} count={count} label={label} view={view} tone={tone} />
            ))}
          </ul>
        ) : (
          <p className="today-clear">
            <CheckCircle2 size={16} strokeWidth={1.9} />
            Tutto in ordine, niente in sospeso.
          </p>
        )}
      </div>

      <div className="today-onduty">
        <p className="list-title">
          In servizio ora <span className="count-pill">{(onDuty || []).length}</span>
        </p>
        {onDuty && onDuty.length ? (
          <ul>
            {onDuty.map((d) => (
              <li key={d.id}>
                <UserCheck size={13} strokeWidth={2} />
                <span>
                  {d.id === me ? "Tu" : d.nome}
                  <small>{rankLabel(d.qualifica)}</small>
                </span>
                {manager && d.id !== me && d.since ? (
                  <button type="button" className="link-btn" title="Chiudi il suo servizio" onClick={() => endDuty(d, me).catch(() => {})}>
                    Chiudi
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="hr-hint">Nessuno in servizio.</p>
        )}
      </div>
    </section>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { where } from "firebase/firestore";
import {
  Award,
  Bell,
  BookOpenCheck,
  CalendarDays,
  CalendarPlus,
  Camera,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  FilePen,
  FileText,
  Gavel,
  GraduationCap,
  Mail,
  Megaphone,
  PenSquare,
  RefreshCw,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { addDays, dayLabel, daysBetween, isoDay, tsMillis, weekStart } from "@/lib/dates";
import { resolveRoles } from "@/lib/discordRoles";
import { titleCase } from "@/lib/hr";
import { TIERS, canManagePhotos, rankInfo } from "@/lib/ranks";
import { useNotifications } from "../notify/useNotifications";
import { RankLine } from "../Rank";
import { RoleChip } from "../Sidebar";
import { Dialog } from "../ui/Kit";
import { useCollection } from "../ui/useCollection";
import { useAgentPhoto, useRoleMeta } from "../useLiveDoc";
import { openView } from "../useView";
import { useUnreadMail } from "../sections/mail/useMail";
import { useSheetBoard } from "../sections/promotions/useSheet";

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const GIORNI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
const ALL_RANKS = TIERS.flatMap((t) => t.ranks);

const KIND_ICON = {
  mail: Mail,
  turno: CalendarDays,
  corso: GraduationCap,
  udienza: Gavel,
  regolamento: BookOpenCheck,
  circolare: Megaphone,
  promozione: Award,
  permesso: ClipboardList,
  rapporto: FileText,
  proposta: TrendingUp,
};

const ACTIONS = [
  { label: "Prenota un turno", Icon: CalendarPlus, view: "turni" },
  { label: "Scrivi un rapporto", Icon: FilePen, view: "rapporti" },
  { label: "Nuovo messaggio", Icon: PenSquare, view: "posta" },
  { label: "Chiedi un permesso", Icon: ClipboardList, view: "permessi" },
];

// Giorni di [from, to] che cadono nel mese "YYYY-MM".
function daysInMonth(from, to, ym) {
  const [y, m] = ym.split("-").map(Number);
  const first = `${ym}-01`;
  const last = isoDay(new Date(y, m, 0));
  const a = from > first ? from : first;
  const b = to < last ? to : last;
  return a > b ? 0 : daysBetween(a, b);
}

function timeAgo(at, now) {
  const m = Math.max(0, Math.round((now - at) / 60000));
  if (m < 1) return "ora";
  if (m < 60) return `${m} min fa`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h fa`;
  const d = Math.round(h / 24);
  return d === 1 ? "ieri" : `${d} giorni fa`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Home: profilo e riepilogo in testata, indicatori del mese, agenda con
// i turni liberi, novità del reparto e carriera. Dati veri dell'agente.
export default function HomeOverview({ profile, onSync, syncing, onManagePhotos }) {
  const me = profile.discordId;
  const today = isoDay();
  const ym = today.slice(0, 7);
  const photo = useAgentPhoto(me);
  const roleMeta = useRoleMeta();
  const roles = resolveRoles(profile.roleIds ?? profile.ruoli ?? [], roleMeta);
  const roleCount = roles.filter((r) => !r.separator).length;
  const [showRoles, setShowRoles] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const mine = useCollection("shifts", [where("members", "array-contains", me)], [me], { sort: null });
  const upcomingAll = useCollection("shifts", [where("date", ">=", today)], [today], { sort: null });
  const reports = useCollection("reports", [where("by", "==", me)], [me], { sort: "updatedAt" });
  const leave = useCollection("leaveRequests", [where("by", "==", me)], [me]);
  const hearings = useCollection("hearings", [where("convocati", "array-contains", me)], [me], { sort: null });
  const { inbox, unread } = useUnreadMail(me);
  const { items: news } = useNotifications(profile);
  const sheet = useSheetBoard(profile, { action: "mine" });
  const promo = (sheet.data?.rows || []).find((r) => r.discordId === me) || null;

  const s = useMemo(() => {
    const live = (mine || []).filter((x) => !x.cancelled);
    const done = live.filter((x) => x.date < today && x.date.startsWith(ym)).length;
    const ws = weekStart(today);
    const week = live.filter((x) => x.date >= ws && x.date <= addDays(ws, 6)).length;
    const list = reports || [];
    const approved = list.filter((r) => r.status === "approved" && (r.date || "").startsWith(ym)).length;
    const inReview = list.filter((r) => r.status === "submitted").length;
    const revise = list.filter((r) => r.status === "revise").length;
    const leaveDays = (leave || []).filter((r) => r.status === "approved").reduce((n, r) => n + daysInMonth(r.from, r.to, ym), 0);
    const myHearings = (hearings || []).filter((h) => h.status === "scheduled" && h.date >= today);
    const toConfirm = myHearings.filter((h) => !(h.confirmed || []).includes(me)).length;
    const horizon = addDays(today, 7);
    const open = (upcomingAll || [])
      .filter((x) => !x.cancelled && x.date <= horizon && !(x.members || []).includes(me) && (x.members || []).length < (x.slots || 0))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""))
      .slice(0, 4);
    const agenda = [
      ...live
        .filter((x) => x.date >= today)
        .map((x) => ({
          id: `s-${x.id}`,
          kind: "turno",
          date: x.date,
          time: x.start,
          title: x.title || x.type,
          sub: `${x.start}–${x.end} · ${x.type}`,
          view: "turni",
        })),
      ...myHearings.map((h) => ({
        id: `h-${h.id}`,
        kind: "udienza",
        date: h.date,
        time: h.time,
        title: h.type,
        sub: `ore ${h.time} · ${h.place}`,
        flag: (h.confirmed || []).includes(me) ? null : "Da confermare",
        view: "udienze",
      })),
    ]
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""))
      .slice(0, 5);
    return { done, week, approved, inReview, revise, leaveDays, toConfirm, open, agenda, next: agenda.find((a) => a.kind === "turno") || null };
  }, [mine, upcomingAll, reports, leave, hearings, today, ym, me]);

  const info = rankInfo(profile.qualifica);
  const nextRank = info && info.pos > 1 ? ALL_RANKS[info.pos - 2] : null;
  const ticks = promo ? Object.entries(promo.ticks || {}) : [];
  const ticksDone = ticks.filter(([, v]) => v).length;
  const initials = (profile.nome || "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  const d = new Date(now);
  const dateLine = `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]}`;
  const when = (iso) => {
    if (iso === today) return "Oggi";
    if (iso === addDays(today, 1)) return "Domani";
    const l = dayLabel(iso);
    return `${l.weekday} ${l.day} ${l.month}`;
  };

  const loading = mine === null || reports === null || inbox === null;
  const summary = [];
  if (s.next) summary.push(`prossimo turno ${when(s.next.date).toLowerCase()} alle ${s.next.time}`);
  if (unread.length) summary.push(plural(unread.length, "messaggio da leggere", "messaggi da leggere"));
  if (s.revise) summary.push(plural(s.revise, "rapporto da correggere", "rapporti da correggere"));
  if (s.toConfirm) summary.push(plural(s.toConfirm, "udienza da confermare", "udienze da confermare"));
  const summaryText = loading
    ? "Carico il tuo riepilogo…"
    : summary.length
      ? summary.join(" · ").replace(/^./, (c) => c.toUpperCase())
      : "Niente in sospeso: posta letta e nessun rapporto da correggere.";

  const kpis = [
    { label: "Turni svolti", caption: `a ${MESI[d.getMonth()]}`, value: s.done, Icon: CalendarDays, tone: "blue", view: "turni" },
    { label: "Rapporti approvati", caption: "questo mese", value: s.approved, Icon: ClipboardCheck, tone: "sky", view: "rapporti" },
    {
      label: "Rapporti in revisione",
      caption: s.revise ? plural(s.revise, "da correggere", "da correggere") : "in attesa di esito",
      value: s.inReview,
      Icon: FileText,
      tone: "violet",
      view: "rapporti",
    },
    { label: "Giorni di permesso", caption: `a ${MESI[d.getMonth()]}`, value: s.leaveDays, Icon: ClipboardList, tone: "gold", view: "permessi" },
  ];

  return (
    <div className="hv3">
      {/* ---------- testata ---------- */}
      <section className="hv3-hero">
        <div className="hv3-hero-top">
          <div className="hv3-id">
            <span className={`hv3-avatar${photo || profile.avatar ? " has-photo" : ""}`}>
              {photo || profile.avatar ? <img src={photo || profile.avatar} alt="" /> : initials}
              {canManagePhotos(profile.qualifica) && onManagePhotos ? (
                <button type="button" className="hv3-avatar-edit" onClick={() => onManagePhotos(me)} aria-label="Cambia foto in-game" title="Cambia foto in-game">
                  <Camera size={11} strokeWidth={2.2} />
                </button>
              ) : null}
            </span>
            <div className="hv3-id-text">
              <p className="hv3-date">{dateLine}</p>
              <h2>{titleCase(profile.nome)}</h2>
              <div className="hv3-id-meta">
                <RankLine qualifica={profile.qualifica} className="hv3-rank" />
                <span className="hv3-dot" aria-hidden="true" />
                <span>{profile.matricola}</span>
                {roleCount ? (
                  <button type="button" className="hv3-roles-btn" onClick={() => setShowRoles(true)}>
                    <UserRound size={12} strokeWidth={2.2} />
                    {roleCount === 1 ? "1 ruolo" : `${roleCount} ruoli`}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
          <div className="hv3-hero-side">
            <div className="hv3-emblem">
              <img src="/assets/stemma-polizia.png" alt="Stemma della Polizia di Stato" width={58} height={92} />
              <span>
                <strong>Polizia di Stato</strong>
                <small>IPRP XI</small>
              </span>
            </div>
            <button type="button" className="hv3-sync" onClick={onSync} disabled={syncing} aria-label="Aggiorna grado e ruoli" title="Aggiorna grado e ruoli">
              <RefreshCw size={16} strokeWidth={1.9} className={syncing ? "is-spinning" : ""} />
            </button>
          </div>
        </div>
        <p className="hv3-summary">
          <Bell size={14} strokeWidth={2} />
          {summaryText}
        </p>
        <div className="hv3-actions">
          {ACTIONS.map(({ label, Icon, view }) => (
            <button key={view} type="button" onClick={() => openView(view)}>
              <Icon size={16} strokeWidth={1.9} />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* ---------- indicatori del mese ---------- */}
      <section className="hv3-kpis" aria-label="Il tuo mese">
        {kpis.map(({ label, caption, value, Icon, tone, view }) => (
          <button key={label} type="button" className={`hv3-kpi is-${tone}`} onClick={() => openView(view)}>
            <span className="hv3-kpi-icon">
              <Icon size={18} strokeWidth={1.9} />
            </span>
            <span className="hv3-kpi-text">
              <strong>{loading ? "…" : value}</strong>
              <span>{label}</span>
              <small>{caption}</small>
            </span>
          </button>
        ))}
      </section>

      <div className="hv3-grid">
        {/* ---------- agenda ---------- */}
        <section className="hv3-card hv3-agenda">
          <header>
            <h3>In agenda</h3>
            <button type="button" className="hv3-link" onClick={() => openView("turni")}>
              Tutti i turni <ChevronRight size={14} strokeWidth={2} />
            </button>
          </header>
          {s.agenda.length ? (
            <ul className="hv3-list">
              {s.agenda.map((a) => {
                const l = dayLabel(a.date);
                return (
                  <li key={a.id}>
                    <button type="button" onClick={() => openView(a.view)}>
                      <span className={`hv3-day is-${a.kind}`}>
                        <small>{l.weekday}</small>
                        <strong>{l.day}</strong>
                      </span>
                      <span className="hv3-item-text">
                        <strong>{a.title}</strong>
                        <small>
                          {when(a.date)} · {a.sub}
                        </small>
                      </span>
                      {a.flag ? <span className="hv3-flag">{a.flag}</span> : <ChevronRight size={16} strokeWidth={1.8} className="hv3-chev" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="hv3-empty">{loading ? "Caricamento…" : "Non hai turni né udienze in programma."}</p>
          )}

          <h4 className="hv3-subtitle">Turni con posti liberi · prossimi 7 giorni</h4>
          {s.open.length ? (
            <ul className="hv3-list">
              {s.open.map((x) => {
                const free = (x.slots || 0) - (x.members || []).length;
                const l = dayLabel(x.date);
                return (
                  <li key={x.id}>
                    <button type="button" onClick={() => openView("turni")}>
                      <span className="hv3-day is-open">
                        <small>{l.weekday}</small>
                        <strong>{l.day}</strong>
                      </span>
                      <span className="hv3-item-text">
                        <strong>{x.title || x.type}</strong>
                        <small>
                          {when(x.date)} · {x.start}–{x.end} · {x.type}
                        </small>
                      </span>
                      <span className="hv3-seats">{plural(free, "posto", "posti")}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="hv3-empty">{upcomingAll === null ? "Caricamento…" : "Nessun turno con posti liberi nei prossimi giorni."}</p>
          )}
        </section>

        <div className="hv3-side">
          {/* ---------- novità ---------- */}
          <section className="hv3-card">
            <header>
              <h3>Novità</h3>
              {unread.length ? (
                <button type="button" className="hv3-link" onClick={() => openView("posta")}>
                  Posta · {unread.length} <ChevronRight size={14} strokeWidth={2} />
                </button>
              ) : null}
            </header>
            {news && news.length ? (
              <ul className="hv3-news">
                {news.slice(0, 5).map((n) => {
                  const Icon = KIND_ICON[n.kind] || Bell;
                  return (
                    <li key={n.id}>
                      <button type="button" onClick={() => n.view && openView(n.view, n.param || undefined)}>
                        <span className={`hv3-news-icon is-${n.kind}`}>
                          <Icon size={14} strokeWidth={2} />
                        </span>
                        <span className="hv3-item-text">
                          <strong>{n.title}</strong>
                          <small>
                            {n.byNome ? `${titleCase(n.byNome)} · ` : ""}
                            {timeAgo(tsMillis(n.createdAt), now)}
                          </small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="hv3-empty">{news === null ? "Caricamento…" : "Nessuna novità negli ultimi 30 giorni."}</p>
            )}
          </section>

          {/* ---------- carriera ---------- */}
          <section className="hv3-card hv3-career">
            <header>
              <h3>Carriera</h3>
              {promo && ticks.length ? <span className="hv3-pill">{`${ticksDone}/${ticks.length} valutazioni`}</span> : null}
            </header>
            <div className="hv3-career-rank">
              <RankLine qualifica={profile.qualifica} className="hv3-rank-big" />
              {info ? (
                <small>
                  {info.tierName} · {info.pos}° grado su {info.total}
                </small>
              ) : null}
            </div>
            {promo ? (
              <>
                <div className="hv3-bar">
                  <i style={{ width: `${ticks.length ? (ticksDone / ticks.length) * 100 : 0}%` }} />
                </div>
                <p className="hv3-career-line">
                  <b>{promo.giorni}</b> giorni dall&apos;ultima promozione{promo.stato ? ` · ${promo.stato}` : ""}
                </p>
              </>
            ) : null}
            <p className="hv3-career-next">
              {nextRank ? (
                <>
                  Prossimo grado <b>{nextRank}</b>
                </>
              ) : (
                "Hai raggiunto il grado più alto."
              )}
            </p>
          </section>
        </div>
      </div>

      <AnimatePresence>
        {showRoles ? (
          <Dialog key="roles" title={`Ruoli Discord · ${roleCount}`} kicker={titleCase(profile.nome)} onClose={() => setShowRoles(false)}>
            <ul className="hv3-roles-list">
              {roles.map((role, i) => (
                <RoleChip key={role.id} role={role} index={i} />
              ))}
            </ul>
          </Dialog>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

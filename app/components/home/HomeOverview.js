"use client";

import { BASE } from "@/lib/base";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { where } from "@/lib/db";
import {
  ArrowUpRight,
  Award,
  Bell,
  BookOpenCheck,
  CalendarDays,
  CalendarPlus,
  Camera,
  ChevronRight,
  ClipboardList,
  FilePen,
  FileText,
  Gavel,
  GraduationCap,
  LayoutGrid,
  Mail,
  Megaphone,
  PenSquare,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import { addDays, dayLabel, isoDay, tsMillis } from "@/lib/dates";
import { resolveRoles } from "@/lib/discordRoles";
import { titleCase } from "@/lib/hr";
import { canManagePhotos, rankInfo } from "@/lib/ranks";
import { useNotifications } from "../notify/useNotifications";
import { RoleChip } from "../Sidebar";
import { Dialog } from "../ui/Kit";
import { useCollection } from "../ui/useCollection";
import { portraitOf, useAgentPhoto, useRoleMeta } from "../useLiveDoc";
import { openView } from "../useView";
import { OPEN_SEARCH } from "../search/CommandPalette";
import { useUnreadMail } from "../sections/mail/useMail";
import { callSheet } from "../sections/promotions/useSheet";
import { useReportForm } from "../sections/reports/useReportForm";

const GIORNI_BREVI = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
const dayShort = (iso) => GIORNI_BREVI[new Date(`${iso}T12:00:00`).getDay()];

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
  { label: "Turno", Icon: CalendarPlus, go: () => openView("turni") },
  { label: "Rapporto", Icon: FilePen, go: () => openView("rapporti") },
  { label: "Messaggio", Icon: PenSquare, go: () => openView("posta") },
  { label: "Altro", Icon: LayoutGrid, go: () => window.dispatchEvent(new Event(OPEN_SEARCH)) },
];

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
const fmtMin = (m) => {
  const h = Math.floor((m || 0) / 60);
  const r = (m || 0) % 60;
  return h ? `${h}h${r ? ` ${r}m` : ""}` : `${r}m`;
};
const mask = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  return digits ? `•••• ${digits.slice(-4).padStart(4, "0")}` : "•••• ••••";
};

// Home: tessera di servizio, azioni rapide, la cosa più importante del
// momento, attività della settimana e agenda/novità. Dati veri.
export default function HomeOverview({ profile, onSync, syncing, onManagePhotos }) {
  const me = profile.discordId;
  const today = isoDay();
  const photo = useAgentPhoto(me, true);
  const roleMeta = useRoleMeta();
  const roles = resolveRoles(profile.roleIds ?? profile.ruoli ?? [], roleMeta);
  const realRoles = roles.filter((r) => !r.separator);
  const [showRoles, setShowRoles] = useState(false);
  const [tab, setTab] = useState("agenda");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  const mine = useCollection("shifts", [where("members", "array-contains", me)], [me], { sort: null });
  const upcomingAll = useCollection("shifts", [where("date", ">=", today)], [today], { sort: null });
  const reports = useCollection("reports", [where("by", "==", me)], [me], { sort: "updatedAt" });
  const hearings = useCollection("hearings", [where("convocati", "array-contains", me)], [me], { sort: null });
  const { inbox, unread } = useUnreadMail(me);
  const { items: news } = useNotifications(profile);
  const formConfig = useReportForm();
  const sheetUrl = formConfig?.webAppUrl || "";
  const [dept, setDept] = useState(null);

  // rapporti di servizio di tutti gli operatori, dal Modulo Rapporto di Servizio
  useEffect(() => {
    if (!sheetUrl || !profile.accessToken) return undefined;
    let alive = true;
    const load = () =>
      callSheet(sheetUrl, profile.accessToken, { action: "settimanaRapporti", from: addDays(isoDay(), -6) }).then((r) => {
        if (alive) setDept(r.ok ? r : null);
      });
    load();
    const t = setInterval(load, 5 * 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [sheetUrl, profile.accessToken]);

  const s = useMemo(() => {
    const live = (mine || []).filter((x) => !x.cancelled);
    const list = reports || [];
    const revise = list.filter((r) => r.status === "revise");
    const myHearings = (hearings || []).filter((h) => h.status === "scheduled" && h.date >= today);
    const toConfirm = myHearings.filter((h) => !(h.confirmed || []).includes(me));
    // ultimi 7 giorni fino a oggi: la giornata precedente c'è sempre
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const perDay = days.map(
      (d) =>
        live.filter((x) => x.date === d).length +
        list.filter((r) => r.date === d).length +
        (hearings || []).filter((h) => h.date === d && h.status !== "cancelled").length
    );
    const open = (upcomingAll || [])
      .filter((x) => !x.cancelled && x.date <= addDays(today, 7) && !(x.members || []).includes(me) && (x.members || []).length < (x.slots || 0))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""));
    const agenda = [
      ...live
        .filter((x) => x.date >= today)
        .map((x) => ({
          id: `s-${x.id}`,
          Icon: CalendarDays,
          date: x.date,
          time: x.start,
          title: x.title || x.type,
          sub: x.title ? `${x.type} · fino alle ${x.end}` : `fino alle ${x.end}`,
          right: x.start,
          view: "turni",
        })),
      ...myHearings.map((h) => ({
        id: `h-${h.id}`,
        Icon: Gavel,
        date: h.date,
        time: h.time,
        title: h.type,
        sub: `ore ${h.time} · ${h.place}`,
        right: (h.confirmed || []).includes(me) ? "Confermata" : "Da confermare",
        warn: !(h.confirmed || []).includes(me),
        view: "udienze",
      })),
    ].sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));
    return { revise, toConfirm, days, perDay, open, agenda, next: agenda.find((a) => a.view === "turni") || null };
  }, [mine, upcomingAll, reports, hearings, today, me]);

  const info = rankInfo(profile.qualifica);
  const initials = (profile.nome || "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  const when = (iso) => {
    if (iso === today) return "Oggi";
    if (iso === addDays(today, 1)) return "Domani";
    const l = dayLabel(iso);
    return `${l.weekday} ${l.day} ${l.month}`;
  };
  const loading = mine === null || reports === null || inbox === null;

  // la cosa più importante del momento, in una riga
  let focus = { Icon: Bell, title: "Tutto in ordine", text: "Nessuna scadenza: posta letta e nessun rapporto da correggere.", cta: null };
  if (loading) focus = { Icon: Bell, title: "Carico il tuo riepilogo…", text: "", cta: null };
  else if (s.toConfirm.length)
    focus = {
      Icon: Gavel,
      title: plural(s.toConfirm.length, "udienza da confermare", "udienze da confermare"),
      text: `${s.toConfirm[0].type} · ${when(s.toConfirm[0].date)} ore ${s.toConfirm[0].time}`,
      cta: "Conferma",
      go: () => openView("udienze"),
      dot: true,
    };
  else if (s.revise.length)
    focus = {
      Icon: FilePen,
      title: plural(s.revise.length, "rapporto da correggere", "rapporti da correggere"),
      text: s.revise[0].title,
      cta: "Correggi",
      go: () => openView("rapporti", s.revise[0].id),
      dot: true,
    };
  else if (unread.length)
    focus = {
      Icon: Mail,
      title: plural(unread.length, "messaggio da leggere", "messaggi da leggere"),
      text: `Da ${titleCase(unread[0].fromNome || "")} · ${unread[0].subject}`,
      cta: "Apri",
      go: () => openView("posta", unread[0].id),
      dot: true,
    };
  else if (s.next)
    focus = { Icon: CalendarDays, title: `Prossimo turno ${when(s.next.date).toLowerCase()}`, text: `${s.next.title} · ore ${s.next.time}`, cta: "Vedi", go: () => openView("turni") };
  else if (s.open.length)
    focus = {
      Icon: CalendarPlus,
      title: plural(s.open.length, "turno con posti liberi", "turni con posti liberi"),
      text: `${s.open[0].title || s.open[0].type} · ${when(s.open[0].date)} ${s.open[0].start}`,
      cta: "Prenota",
      go: () => openView("turni"),
    };

  // con il modulo collegato: rapporti di tutti; altrimenti la propria attività
  const perDay = dept ? dept.days.map((d) => d.reports) : s.perDay;
  const perDayMin = dept ? dept.days.map((d) => d.minutes) : null;
  const weekTotal = perDay.reduce((a, b) => a + b, 0);
  const max = Math.max(...perDay, 0);
  const todayIdx = s.days.indexOf(today);
  const peakIdx = max > 0 ? perDay.indexOf(max) : todayIdx;
  const FocusIcon = focus.Icon;

  const agendaRows = [
    ...s.agenda.slice(0, 4),
    ...s.open.slice(0, Math.max(0, 5 - Math.min(4, s.agenda.length))).map((x) => ({
      id: `o-${x.id}`,
      Icon: CalendarPlus,
      date: x.date,
      title: x.title || x.type,
      sub: `${x.start}–${x.end} · posti liberi`,
      right: plural((x.slots || 0) - (x.members || []).length, "posto", "posti"),
      ok: true,
      view: "turni",
    })),
  ];

  return (
    <div className="hv4">
      <div className="hv4-col">
        {/* ---------- tessera di servizio ---------- */}
        <section className="hv4-wallet" aria-label="Tessera di servizio">
          <div className="hv4-card is-front">
            <div className="hv4-card-top">
              <span className="hv4-brand">
                <img src={`${BASE}/assets/stemma-polizia.png`} alt="" width={26} height={41} />
                <span>
                  <strong>Polizia di Stato</strong>
                  <small>Tessera di servizio · IPRP XI</small>
                </span>
              </span>
              <span className="hv4-mask">{mask(profile.matricola)}</span>
            </div>
            <div className="hv4-card-mid">
              <div>
                <small>Grado</small>
                <strong>{info?.rank || profile.qualifica}</strong>
              </div>
              <div className="hv4-card-side">
                <small>Matricola</small>
                <span>{profile.matricola}</span>
              </div>
            </div>
            <div className="hv4-card-bottom">
              <span className={`hv4-photo${portraitOf(photo, profile.avatar) ? " has-photo" : ""}`}>
                {portraitOf(photo, profile.avatar) ? <img src={portraitOf(photo, profile.avatar)} alt="" /> : initials}
                {canManagePhotos(profile.qualifica) && onManagePhotos ? (
                  <button type="button" onClick={() => onManagePhotos(me)} aria-label="Cambia foto in-game" title="Cambia foto in-game">
                    <Camera size={10} strokeWidth={2.4} />
                  </button>
                ) : null}
              </span>
              <div>
                <small>Nome</small>
                <span>{titleCase(profile.nome)}</span>
              </div>
            </div>
          </div>
          <div className="hv4-notch">
            <button type="button" onClick={onSync} disabled={syncing}>
              <span className="hv4-notch-icon">
                <RefreshCw size={15} strokeWidth={2.2} className={syncing ? "is-spinning" : ""} />
              </span>
              {syncing ? "Aggiorno…" : "Aggiorna"}
            </button>
          </div>
        </section>

        {/* ---------- azioni rapide ---------- */}
        <section className="hv4-panel hv4-actions">
          {ACTIONS.map(({ label, Icon, go }) => (
            <button key={label} type="button" onClick={go}>
              <span>
                <Icon size={22} strokeWidth={1.8} />
              </span>
              {label}
            </button>
          ))}
        </section>

        {/* ---------- la cosa più importante ---------- */}
        <section className="hv4-panel hv4-focus">
          <span className="hv4-focus-icon">
            <FocusIcon size={20} strokeWidth={1.8} />
            {focus.dot ? <i aria-hidden="true" /> : null}
          </span>
          <span className="hv4-focus-text">
            <strong>{focus.title}</strong>
            {focus.text ? <small>{focus.text}</small> : null}
          </span>
          {focus.cta ? (
            <button type="button" className="hv4-pill-btn" onClick={focus.go}>
              {focus.cta}
            </button>
          ) : null}
        </section>

        {realRoles.length ? (
          <button type="button" className="hv4-roles" onClick={() => setShowRoles(true)}>
            <span className="hv4-roles-dots" aria-hidden="true">
              {realRoles.slice(0, 4).map((r) => (
                <i key={r.id} style={r.color ? { background: r.color } : undefined} />
              ))}
            </span>
            {plural(realRoles.length, "ruolo Discord", "ruoli Discord")}
            <ChevronRight size={15} strokeWidth={2} />
          </button>
        ) : null}
      </div>

      <div className="hv4-col">
        {/* ---------- attività della settimana ---------- */}
        <section className="hv4-panel hv4-chart">
          <header>
            <div>
              <small>{dept ? "Rapporti di servizio degli ultimi 7 giorni" : "La tua attività degli ultimi 7 giorni"}</small>
              <strong>{dept ? plural(weekTotal, "rapporto", "rapporti") : loading ? "…" : plural(weekTotal, "attività", "attività")}</strong>
              {dept ? (
                <span className="hv4-chart-sub">
                  {fmtMin(dept.totalMinutes)} di servizio · {plural(dept.operators, "operatore", "operatori")}
                </span>
              ) : null}
            </div>
            <button type="button" className="hv4-round-dark" onClick={() => openView("fascicolo")} aria-label="Apri il Fascicolo Operatore">
              <ArrowUpRight size={18} strokeWidth={2} />
            </button>
          </header>
          <div
            className="hv4-bars"
            role="img"
            aria-label={`${dept ? "Rapporti di servizio" : "Turni, rapporti e udienze"} per giorno: ${perDay.join(", ")}`}
          >
            {perDay.map((n, i) => {
              const h = max > 0 ? 20 + (62 * n) / max : 20 + (i === todayIdx ? 24 : 0);
              const hot = i === peakIdx;
              return (
                <div
                  key={s.days[i]}
                  className={`hv4-bar${hot ? " is-hot" : ""}`}
                  title={dept ? `${dayShort(s.days[i])}: ${plural(n, "rapporto", "rapporti")} · ${fmtMin(perDayMin[i])} di servizio` : `${dayShort(s.days[i])}: ${n}`}
                >
                  <div className="hv4-bar-track">
                    {hot ? (
                      <motion.span
                        className="hv4-bar-tip"
                        style={{ bottom: `calc(${h}% + 12px)` }}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                      >
                        {i === todayIdx ? "Oggi · " : ""}
                        {n}
                        {perDayMin && perDayMin[i] ? ` · ${fmtMin(perDayMin[i])}` : ""}
                      </motion.span>
                    ) : (
                      <i className="hv4-bar-dot" style={{ bottom: `calc(${h}% + 10px)` }} />
                    )}
                    <motion.span
                      className="hv4-bar-fill"
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      transition={{ duration: 0.6, delay: i * 0.04, ease: [0.2, 0, 0, 1] }}
                    >
                      {hot ? <i /> : null}
                    </motion.span>
                  </div>
                  <small>{i === todayIdx ? "Oggi" : i === todayIdx - 1 ? "Ieri" : dayShort(s.days[i])}</small>
                </div>
              );
            })}
          </div>
        </section>

        {/* ---------- agenda / novità ---------- */}
        <section className="hv4-panel hv4-feed">
          <div className="hv4-seg" role="tablist">
            {[
              ["agenda", "Agenda"],
              ["novita", "Novità"],
            ].map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "is-on" : undefined} onClick={() => setTab(k)}>
                {label}
                {k === "novita" && news?.length ? <b>{news.length > 9 ? "9+" : news.length}</b> : null}
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.ul
              key={tab}
              className="hv4-rows"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              {tab === "agenda" ? (
                agendaRows.length ? (
                  agendaRows.map((a) => (
                    <li key={a.id}>
                      <button type="button" onClick={() => openView(a.view)}>
                        <span className="hv4-row-icon">
                          <a.Icon size={18} strokeWidth={1.8} />
                        </span>
                        <span className="hv4-row-text">
                          <strong>{a.title}</strong>
                          <small>
                            {when(a.date)} · {a.sub}
                          </small>
                        </span>
                        <span className={`hv4-row-right${a.warn ? " is-warn" : a.ok ? " is-ok" : ""}`}>{a.right}</span>
                      </button>
                    </li>
                  ))
                ) : (
                  <li className="hv4-empty">
                    <CalendarDays size={22} strokeWidth={1.6} />
                    <span>{loading ? "Caricamento…" : "Nessun turno o udienza in programma."}</span>
                    <button type="button" className="hv4-pill-btn" onClick={() => openView("turni")}>
                      Vai ai turni
                    </button>
                  </li>
                )
              ) : news && news.length ? (
                news.slice(0, 5).map((n) => {
                  const Icon = KIND_ICON[n.kind] || Bell;
                  return (
                    <li key={n.id}>
                      <button type="button" onClick={() => n.view && openView(n.view, n.param || undefined)}>
                        <span className="hv4-row-icon">
                          <Icon size={18} strokeWidth={1.8} />
                        </span>
                        <span className="hv4-row-text">
                          <strong>{n.title}</strong>
                          <small>{n.byNome ? titleCase(n.byNome) : "Dashboard"}</small>
                        </span>
                        <span className="hv4-row-right is-muted">{timeAgo(tsMillis(n.createdAt), now)}</span>
                      </button>
                    </li>
                  );
                })
              ) : (
                <li className="hv4-empty">
                  <Bell size={22} strokeWidth={1.6} />
                  <span>{news === null ? "Caricamento…" : "Nessuna novità negli ultimi 30 giorni."}</span>
                </li>
              )}
            </motion.ul>
          </AnimatePresence>
        </section>
      </div>

      <AnimatePresence>
        {showRoles ? (
          <Dialog key="roles" title={`Ruoli Discord · ${realRoles.length}`} kicker={titleCase(profile.nome)} onClose={() => setShowRoles(false)}>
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

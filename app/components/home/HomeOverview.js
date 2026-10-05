"use client";

import { useMemo } from "react";
import { where } from "firebase/firestore";
import { ArrowUpRight, CalendarClock, CalendarDays, Camera, Check, ClipboardCheck, Mail, RefreshCw } from "lucide-react";
import { addDays, dayLabel, daysBetween, isoDay, weekStart } from "@/lib/dates";
import { canManagePhotos, rankLabel } from "@/lib/ranks";
import { titleCase } from "@/lib/hr";
import { useAgentPhoto } from "../useLiveDoc";
import { useCollection } from "../ui/useCollection";
import { openView } from "../useView";
import { useUnreadMail } from "../sections/mail/useMail";
import { useSheetBoard } from "../sections/promotions/useSheet";

const MESI = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];

// Giorni di [from, to] che cadono nel mese "YYYY-MM".
function daysInMonth(from, to, ym) {
  const [y, m] = ym.split("-").map(Number);
  const first = `${ym}-01`;
  const last = isoDay(new Date(y, m, 0));
  const a = from > first ? from : first;
  const b = to < last ? to : last;
  return a > b ? 0 : daysBetween(a, b);
}

function Donut({ parts, total }) {
  const R = 74;
  const C = 2 * Math.PI * R;
  const GAP = total > 1 ? 16 : 0;
  let offset = 0;
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`Attività del mese: ${total}`}>
      <circle cx="100" cy="100" r={R} fill="none" className="hv2-donut-track" strokeWidth="20" />
      {parts
        .filter((p) => p.value > 0)
        .map((p) => {
          const len = (p.value / total) * C;
          const dash = Math.max(len - GAP, 2);
          const el = (
            <circle
              key={p.label}
              cx="100"
              cy="100"
              r={R}
              fill="none"
              stroke={p.color}
              strokeWidth="20"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${C - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 100 100)"
            />
          );
          offset += len;
          return el;
        })}
    </svg>
  );
}

function Tile({ Icon, label, value, unit, pill, tone = "", onClick }) {
  return (
    <button type="button" className="hv2-tile" onClick={onClick}>
      <span className="hv2-tile-top">
        <span className="hv2-tile-icon">
          <Icon size={19} strokeWidth={1.9} />
        </span>
        {pill ? <span className={`hv2-pill ${tone}`}>{pill}</span> : null}
      </span>
      <span>
        <span className="hv2-tile-label">{label}</span>
        <span className="hv2-tile-value">
          <strong>{value}</strong>
          {unit ? <span>{unit}</span> : null}
        </span>
      </span>
    </button>
  );
}

// Home: profilo (da telefono), stato di servizio del mese, vaglio
// promozioni e le cose da fare oggi. Dati veri dell'agente collegato.
export default function HomeOverview({ profile, onSync, syncing, onManagePhotos }) {
  const me = profile.discordId;
  const today = isoDay();
  const ym = today.slice(0, 7);
  const photo = useAgentPhoto(me);

  const shifts = useCollection("shifts", [where("members", "array-contains", me)], [me], { sort: null });
  const reports = useCollection("reports", [where("by", "==", me)], [me], { sort: "updatedAt" });
  const leave = useCollection("leaveRequests", [where("by", "==", me)], [me]);
  const hearings = useCollection("hearings", [where("convocati", "array-contains", me)], [me], { sort: null });
  const { inbox, unread } = useUnreadMail(me);
  const sheet = useSheetBoard(profile, { action: "mine" });
  const promo = (sheet.data?.rows || []).find((r) => r.discordId === me) || null;

  const stats = useMemo(() => {
    const live = (shifts || []).filter((s) => !s.cancelled);
    const done = live.filter((s) => s.date < today && s.date.startsWith(ym)).length;
    const upcoming = live
      .filter((s) => s.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""));
    const ws = weekStart(today);
    const we = addDays(ws, 6);
    const week = live.filter((s) => s.date >= ws && s.date <= we).length;
    const mine = reports || [];
    const approved = mine.filter((r) => r.status === "approved" && (r.date || "").startsWith(ym)).length;
    const inReview = mine.filter((r) => r.status === "submitted").length;
    const revise = mine.filter((r) => r.status === "revise").length;
    const leaveDays = (leave || [])
      .filter((r) => r.status === "approved")
      .reduce((n, r) => n + daysInMonth(r.from, r.to, ym), 0);
    const pendingHearings = (hearings || [])
      .filter((h) => h.status === "scheduled" && h.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || (a.time || "").localeCompare(b.time || ""));
    const toConfirm = pendingHearings.filter((h) => !(h.confirmed || []).includes(me)).length;
    return { done, next: upcoming[0] || null, week, approved, inReview, revise, leaveDays, nextHearing: pendingHearings[0] || null, toConfirm };
  }, [shifts, reports, leave, hearings, today, ym, me]);

  const parts = [
    { label: "Turni svolti", value: stats.done, color: "var(--seg-1)" },
    { label: "Rapporti approvati", value: stats.approved, color: "var(--seg-2)" },
    { label: "In revisione", value: stats.inReview, color: "var(--seg-3)" },
    { label: "Giorni di permesso", value: stats.leaveDays, color: "var(--seg-4)" },
  ];
  const total = parts.reduce((n, p) => n + p.value, 0);
  const loading = shifts === null || reports === null;

  const ticks = promo ? Object.entries(promo.ticks || {}) : [];
  const ticksDone = ticks.filter(([, v]) => v).length;
  const initials = (profile.nome || "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("");
  const when = (d, t) => {
    const l = dayLabel(d);
    return d === today ? `Oggi ${t || ""}`.trim() : d === addDays(today, 1) ? `Domani ${t || ""}`.trim() : `${l.weekday} ${l.day} ${l.month}`;
  };

  return (
    <div className="hv2">
      <p className="hv2-label">Il tuo profilo</p>
      <div className="hv2-profile">
        <span className="hv2-avatar">
          {photo || profile.avatar ? <img src={photo || profile.avatar} alt="" /> : initials}
          {canManagePhotos(profile.qualifica) && onManagePhotos ? (
            <button type="button" className="hv2-avatar-edit" onClick={() => onManagePhotos(me)} aria-label="Cambia foto in-game" title="Cambia foto in-game">
              <Camera size={11} strokeWidth={2.2} />
            </button>
          ) : null}
        </span>
        <span className="hv2-profile-main">
          <strong>{titleCase(profile.nome)}</strong>
          <small>
            {profile.matricola}
            {profile.username ? ` · @${profile.username}` : ""}
          </small>
          <small className="hv2-rank-inline">{rankLabel(profile.qualifica)}</small>
        </span>
        <span className="hv2-rank">
          <i aria-hidden="true" />
          {rankLabel(profile.qualifica)}
        </span>
        <button type="button" className="hv2-round" onClick={onSync} disabled={syncing} aria-label="Aggiorna grado e ruoli" title="Aggiorna grado e ruoli">
          <RefreshCw size={17} strokeWidth={1.9} className={syncing ? "is-spinning" : ""} />
        </button>
      </div>

      <div className="hv2-row">
        <article className="hv2-hero">
          <div className="hv2-hero-head">
            <div>
              <h2>Stato di servizio</h2>
              <small>
                {MESI[Number(ym.slice(5)) - 1]} {ym.slice(0, 4)}
              </small>
            </div>
            <button type="button" className="hv2-round is-dark" onClick={() => openView("fascicolo")} aria-label="Apri il Fascicolo Operatore">
              <ArrowUpRight size={18} strokeWidth={1.9} />
            </button>
          </div>
          <div className="hv2-hero-body">
            <div className="hv2-donut">
              <Donut parts={parts} total={total} />
              <div className="hv2-donut-center">
                <small>Attività del mese</small>
                <strong>{loading ? "…" : total}</strong>
              </div>
            </div>
            <div className="hv2-legend">
              {parts.map((p) => (
                <div key={p.label} style={{ "--c": p.color }}>
                  <span>{p.label}</span>
                  <strong>{loading ? "…" : p.value}</strong>
                </div>
              ))}
            </div>
          </div>
        </article>

        <article className="hv2-promo">
          <div className="hv2-promo-head">
            <div>
              <p className="hv2-kicker">Vaglio Promozioni</p>
              <h2>Verso la prossima promozione</h2>
            </div>
            {promo && ticks.length ? <span className="hv2-pill is-accent">{`${ticksDone}/${ticks.length}`}</span> : null}
          </div>
          {!sheet.configured ? (
            <p className="hv2-empty">
              Il foglio del personale non è ancora collegato: qui vedrai i giorni dall&apos;ultima promozione e le valutazioni ottenute.
            </p>
          ) : promo ? (
            <>
              <div className="hv2-promo-figure">
                <strong>{promo.giorni}</strong>
                <span>giorni dall&apos;ultima promozione</span>
              </div>
              <div className="hv2-bar">
                <i style={{ width: `${ticks.length ? (ticksDone / ticks.length) * 100 : 0}%` }} />
              </div>
              <div className="hv2-bar-foot">
                <span>Ultima promozione: {promo.ultima || "—"}</span>
                <b>{promo.stato || `${ticksDone} valutazioni su ${ticks.length}`}</b>
              </div>
              <div className="hv2-evals">
                {ticks.map(([k, v]) => (
                  <span key={k} className={`hv2-eval${v ? " is-done" : ""}`}>
                    {v ? <Check size={13} strokeWidth={2.6} /> : null}
                    {k}
                  </span>
                ))}
              </div>
            </>
          ) : sheet.loading || sheet.configLoading || (!sheet.data && !sheet.error) ? (
            <p className="hv2-empty">Lettura del foglio del personale…</p>
          ) : sheet.error ? (
            <p className="hv2-empty">Il foglio del personale non risponde in questo momento. Riprova più tardi.</p>
          ) : (
            <p className="hv2-empty">Non risulti nel Vaglio Promozioni del foglio del personale.</p>
          )}
        </article>
      </div>

      <div className="hv2-title-row">
        <h2 className="hv2-title">Da fare oggi</h2>
        <button type="button" className="hv2-link" onClick={() => document.getElementById("servizi")?.scrollIntoView({ behavior: "smooth" })}>
          Tutti i servizi
        </button>
      </div>
      <div className="hv2-tiles">
        <Tile
          Icon={Mail}
          label="Posta Interna"
          value={inbox === null ? "…" : unread.length}
          unit="da leggere"
          pill={unread.length ? `${unread.length} ${unread.length === 1 ? "nuovo" : "nuovi"}` : "Tutto letto"}
          tone={unread.length ? "is-accent" : "is-ok"}
          onClick={() => openView("posta")}
        />
        <Tile
          Icon={ClipboardCheck}
          label="Revisione Rapporti"
          value={reports === null ? "…" : stats.revise || stats.inReview}
          unit={stats.revise ? "da correggere" : "in revisione"}
          pill={stats.revise ? "Da correggere" : "In regola"}
          tone={stats.revise ? "is-warn" : "is-ok"}
          onClick={() => openView("rapporti")}
        />
        <Tile
          Icon={CalendarDays}
          label="Prossimo turno"
          value={shifts === null ? "…" : stats.next ? when(stats.next.date, stats.next.start) : "—"}
          unit={stats.next ? (stats.next.date === today || stats.next.date === addDays(today, 1) ? stats.next.type : `${stats.next.start} · ${stats.next.type}`) : "nessun turno prenotato"}
          pill={`${stats.week} in settimana`}
          onClick={() => openView("turni")}
        />
        <Tile
          Icon={CalendarClock}
          label="Udienze"
          value={hearings === null ? "…" : stats.toConfirm || (stats.nextHearing ? when(stats.nextHearing.date, stats.nextHearing.time) : 0)}
          unit={stats.toConfirm ? "da confermare" : stats.nextHearing ? "prossima udienza" : "convocazioni"}
          pill={stats.toConfirm ? "Da confermare" : "Nessuna in sospeso"}
          tone={stats.toConfirm ? "is-warn" : "is-ok"}
          onClick={() => openView("udienze")}
        />
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { dropdown, toastSlide } from "@/lib/motion";
import {
  Award,
  Bell,
  BellOff,
  BookOpenCheck,
  Camera,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  Gavel,
  GraduationCap,
  History,
  LifeBuoy,
  LogOut,
  Mail,
  Megaphone,
  Moon,
  Eye,
  RefreshCw,
  Search,
  Sun,
  TrendingUp,
} from "lucide-react";
import { APP_VERSION, NEW_HOME, isComingSoon } from "@/lib/features";
import { useTheme } from "@/lib/theme";
import { canManagePhotos, rankLabel } from "@/lib/ranks";
import { DiscordIcon } from "./icons";
import { initials } from "@/lib/initials";
import { portraitOf, useAgentPhoto } from "./useLiveDoc";
import { RankLine } from "./Rank";
import { openView, useView } from "./useView";
import { useUnreadMail } from "./sections/mail/useMail";
import { useNotifications } from "./notify/useNotifications";
import { tsMillis } from "@/lib/dates";
import { isOwnerId } from "@/lib/hr";
import { OPEN_SEARCH } from "./search/CommandPalette";

function useDropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return { open, setOpen, ref };
}

function timeAgo(at, now) {
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 45) return "ora";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min fa`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h fa`;
  const d = Math.round(h / 24);
  return d === 1 ? "ieri" : `${d} giorni fa`;
}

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

function EventLine({ event }) {
  const Icon = KIND_ICON[event.kind] || Bell;
  return (
    <>
      <span className={`tb-event-icon is-${event.kind}`} aria-hidden="true">
        <Icon size={13} strokeWidth={2} />
      </span>
      <span className="tb-event-text">
        <strong>{event.title}</strong>
        {event.text ? <small>{event.text}</small> : null}
      </span>
    </>
  );
}

// Posta non letta + avvisi, in un unico formato per campanella e toast.
function toEvents(unreadMail, notifications) {
  const mails = (unreadMail || []).map((m) => ({
    id: `mail-${m.id}`,
    kind: m.broadcast ? "circolare" : "mail",
    title: `${m.fromNome} ti ha scritto`,
    text: m.subject,
    at: tsMillis(m.createdAt) || Date.now(),
    view: "posta",
    param: m.id,
    unread: true,
  }));
  const notes = (notifications || []).map((n) => ({
    id: `n-${n.id}`,
    kind: n.kind,
    title: n.title,
    text: n.text,
    at: tsMillis(n.createdAt) || Date.now(),
    view: n.view,
    param: n.param,
  }));
  return [...mails, ...notes].sort((x, y) => y.at - x.at);
}

const TOAST_MS = 5000;

// Toast solo per ciò che arriva durante la sessione: il primo elenco
// (anche se arriva in ritardo) è la base, poi conta l'orario di apertura.
function useToasts(events, ready) {
  const [toasts, setToasts] = useState([]);
  const known = useRef(null);
  const mountedAt = useRef(Date.now());

  useEffect(() => {
    if (!ready) return;
    if (!known.current) {
      known.current = new Set(events.filter((e) => e.at < mountedAt.current).map((e) => e.id));
    }
    const fresh = events.filter((e) => !known.current.has(e.id));
    if (!fresh.length) return;
    fresh.forEach((e) => known.current.add(e.id));
    setToasts((t) => [...fresh.slice(0, 3), ...t].slice(0, 4));
    for (const e of fresh) {
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== e.id)), TOAST_MS);
    }
  }, [events, ready]);

  return toasts;
}

function Avatar({ src, name, size }) {
  return src ? (
    <img className="tb-avatar-img" src={src} alt="" width={size} height={size} />
  ) : (
    <span className="tb-avatar-img tb-avatar-initials" style={{ width: size, height: size }}>
      {initials(name)}
    </span>
  );
}

export default function TopbarActions({
  profile,
  onlineCount,
  onlinePeople,
  onSync,
  syncing,
  onLogout,
  onManagePhotos,
  onPreview = null,
}) {
  const v2 = NEW_HOME;
  const { theme, toggle: toggleTheme } = useTheme();
  const notif = useDropdown();
  const menu = useDropdown();
  const photo = useAgentPhoto(profile.discordId, true);
  const avatar = portraitOf(photo, profile.avatar);
  const canEdit = canManagePhotos(profile.qualifica);
  const view = useView();
  const { inbox, unread: unreadMail } = useUnreadMail(profile.discordId);
  const { items: notifications, seenAt, markSeen } = useNotifications(profile);
  const events = useMemo(() => toEvents(inbox && !isComingSoon("posta") ? unreadMail : [], notifications), [inbox, unreadMail, notifications]);
  const ready = inbox !== null && notifications !== null && seenAt !== null;
  const toasts = useToasts(events, ready);
  const unread = ready ? events.filter((e) => e.unread || e.at > seenAt).length : 0;
  const now = Date.now();

  function go(e) {
    notif.setOpen(false);
    if (e.view) openView(e.view, e.param || undefined);
  }

  return (
    <div className="tb-bar">
      {v2 ? null : (
        <>
      <div className="tb-online" tabIndex={0} aria-label={`${onlineCount} agenti online`}>
        <span className="tb-online-dot" aria-hidden="true" />
        <span className="tb-online-count" key={onlineCount}>
          {onlineCount}
        </span>
        <div className="tb-pop tb-online-pop" role="tooltip">
          <p className="tb-pop-title">Online ora · {onlineCount}</p>
          <ul className="tb-online-list">
            {onlinePeople.length > 0 ? (
              onlinePeople.map((p) => (
                <li key={p.id}>
                  <span className="tb-online-dot" aria-hidden="true" />
                  <span>
                    {p.nome}
                    {p.self ? <em> (tu)</em> : null}
                    <small>
                      <RankLine qualifica={p.qualifica} compact />
                    </small>
                  </span>
                </li>
              ))
            ) : (
              <li className="tb-empty">Solo tu, per ora</li>
            )}
          </ul>
        </div>
      </div>

      <span className="tb-sep" aria-hidden="true" />

        </>
      )}

      {v2 ? (
        <button
          type="button"
          className="tb-search-pill"
          aria-label="Cerca (Ctrl+K)"
          onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}
        >
          <Search size={17} strokeWidth={1.9} />
          <span>Cerca agenti, rapporti, articoli</span>
          <kbd>Ctrl K</kbd>
        </button>
      ) : (
        <button
          className="tb-btn"
          aria-label="Cerca (Ctrl+K)"
          title="Cerca (Ctrl+K)"
          onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}
        >
          <Search size={15} strokeWidth={1.9} />
        </button>
      )}

      {v2 || isComingSoon("posta") ? null : (
      <button
        className={`tb-btn${view === "posta" ? " is-open" : ""}`}
        aria-label={unreadMail.length ? `Posta Interna, ${unreadMail.length} da leggere` : "Posta Interna"}
        title="Posta Interna"
        onClick={() => openView("posta")}
      >
        <Mail size={15} strokeWidth={1.9} />
        {unreadMail.length ? (
          <span className="tb-badge" key={unreadMail.length}>
            {unreadMail.length > 9 ? "9+" : unreadMail.length}
          </span>
        ) : null}
      </button>
      )}

      <div className="tb-menu" ref={notif.ref}>
        <button
          className={`tb-btn${notif.open ? " is-open" : ""}`}
          aria-label={unread ? `Notifiche, ${unread} nuove` : "Notifiche"}
          aria-expanded={notif.open}
          onClick={() => {
            notif.setOpen((o) => !o);
            markSeen();
          }}
        >
          <Bell size={15} strokeWidth={1.9} className={unread ? "tb-bell-ring" : undefined} />
          {unread ? (
            <span className="tb-badge" key={unread}>
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </button>
        <AnimatePresence>
        {notif.open ? (
          <motion.div className="tb-pop tb-pop-right tb-notif-pop" {...dropdown}>
            <p className="tb-pop-title">Notifiche · ultimi 30 giorni</p>
            {events.length ? (
              <ul className="tb-event-list">
                {events.slice(0, 40).map((e) => (
                  <li key={e.id}>
                    <button type="button" className={e.unread || e.at > seenAt ? "is-new" : undefined} onClick={() => go(e)}>
                      <EventLine event={e} />
                      <time>{timeAgo(e.at, now)}</time>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="tb-notif-empty">
                <BellOff size={18} strokeWidth={1.6} />
                Nessuna nuova notifica
              </div>
            )}
          </motion.div>
        ) : null}
        </AnimatePresence>
      </div>

      {v2 ? (
        <button
          type="button"
          className="tb-btn tb-theme"
          aria-label={theme === "light" ? "Passa al tema scuro" : "Passa al tema chiaro"}
          title={theme === "light" ? "Tema scuro" : "Tema chiaro"}
          onClick={toggleTheme}
        >
          {theme === "light" ? <Moon size={16} strokeWidth={1.9} /> : <Sun size={16} strokeWidth={1.9} />}
        </button>
      ) : (
        <>
      <button
        className={`tb-btn${syncing ? " is-syncing" : ""}`}
        aria-label="Sincronizza dati"
        title="Sincronizza grado e ruoli"
        onClick={onSync}
        disabled={syncing}
      >
        <RefreshCw size={15} strokeWidth={1.9} />
      </button>

      <span className="tb-sep" aria-hidden="true" />

      <span className="tb-timer" title="Versione della dashboard">
        <span className="mono">{APP_VERSION}</span>
      </span>

      <span className="tb-sep" aria-hidden="true" />
        </>
      )}

      <div className="tb-menu" ref={menu.ref}>
        <button
          className={`tb-avatar${menu.open ? " is-open" : ""}`}
          aria-label="Opzioni profilo"
          aria-expanded={menu.open}
          onClick={() => menu.setOpen((o) => !o)}
        >
          <span className="tb-avatar-wrap">
            <Avatar src={avatar} name={profile.nome} size={26} />
            <span className="tb-avatar-badge" aria-hidden="true">
              <DiscordIcon size={9} />
            </span>
          </span>
          <ChevronDown size={13} strokeWidth={2} />
        </button>

        <AnimatePresence>
        {menu.open ? (
          <motion.div className="tb-pop tb-pop-right tb-profile-pop" role="menu" {...dropdown}>
            <div className="tb-profile-head">
              <Avatar src={avatar} name={profile.nome} size={40} />
              <div>
                <strong>{profile.nome}</strong>
                <span>@{profile.username}</span>
                <RankLine qualifica={profile.qualifica} className="tb-profile-rank" compact />
              </div>
            </div>
            <a
              className="tb-item"
              role="menuitem"
              href={`https://discord.com/users/${profile.discordId}`}
              target="_blank"
              rel="noreferrer"
            >
              <DiscordIcon size={15} />
              Profilo Discord
            </a>
            {isComingSoon("guida") ? null : (
              <button
                className="tb-item"
                role="menuitem"
                onClick={() => {
                  menu.setOpen(false);
                  openView("guida");
                }}
              >
                <LifeBuoy size={15} strokeWidth={1.9} />
                Guida alla dashboard
              </button>
            )}
            {canEdit ? (
              <button
                className="tb-item"
                role="menuitem"
                onClick={() => {
                  menu.setOpen(false);
                  onManagePhotos();
                }}
              >
                <Camera size={15} strokeWidth={1.9} />
                Foto agenti in-game
              </button>
            ) : null}
            {isOwnerId(profile.discordId) ? (
              <button
                className="tb-item"
                role="menuitem"
                onClick={() => {
                  menu.setOpen(false);
                  openView("registro");
                }}
              >
                <History size={15} strokeWidth={1.9} />
                Registro attività
              </button>
            ) : null}
            <button
              className="tb-item"
              role="menuitem"
              onClick={() => {
                menu.setOpen(false);
                onSync();
              }}
            >
              <RefreshCw size={15} strokeWidth={1.9} />
              Sincronizza dati
            </button>
            {onPreview ? (
              <button
                className="tb-item"
                role="menuitem"
                onClick={() => {
                  menu.setOpen(false);
                  onPreview();
                }}
              >
                <Eye size={15} strokeWidth={1.9} />
                Account di prova
              </button>
            ) : null}
            {v2 ? (
              <button className="tb-item" role="menuitem" onClick={toggleTheme}>
                {theme === "light" ? <Moon size={15} strokeWidth={1.9} /> : <Sun size={15} strokeWidth={1.9} />}
                {theme === "light" ? "Tema scuro" : "Tema chiaro"}
              </button>
            ) : null}
            <button className="tb-item is-danger" role="menuitem" onClick={onLogout}>
              <LogOut size={15} strokeWidth={1.9} />
              Esci
            </button>
          </motion.div>
        ) : null}
        </AnimatePresence>
      </div>

      {/* portal: .main keeps a transform from its entrance animation, which
          would otherwise turn position:fixed into position:absolute */}
      {createPortal(
        <div className="toasts" aria-live="polite">
          <AnimatePresence initial={false}>
            {toasts.map((t) => (
              <motion.div
                className={`toast${t.view ? " is-clickable" : ""}`}
                key={t.id}
                layout
                onClick={t.view ? () => openView(t.view, t.param || undefined) : undefined}
                {...toastSlide}
              >
                <EventLine event={t} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>,
        document.body
      )}
    </div>
  );
}

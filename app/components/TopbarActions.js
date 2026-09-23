"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { dropdown, toastSlide } from "@/lib/motion";
import { Bell, BellOff, Camera, ChevronDown, Clock, LogIn, LogOut, Mail, RefreshCw } from "lucide-react";
import { canManagePhotos, rankLabel } from "@/lib/ranks";
import { DiscordIcon } from "./icons";
import SessionTimer from "./SessionTimer";
import { initials } from "@/lib/initials";
import { useAgentPhoto } from "./useLiveDoc";
import { RankLine } from "./Rank";
import { openView, useView } from "./useView";
import { useUnreadMail } from "./sections/mail/useMail";
import { tsMillis } from "@/lib/dates";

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
  return `${Math.round(m / 60)} h fa`;
}

function EventLine({ event }) {
  if (event.type === "mail") {
    return (
      <>
        <span className="tb-event-icon is-mail" aria-hidden="true">
          <Mail size={13} strokeWidth={2} />
        </span>
        <span className="tb-event-text">
          <strong>{event.nome}</strong> ti ha scritto
          <small>{event.subject}</small>
        </span>
      </>
    );
  }
  const join = event.type === "join";
  return (
    <>
      <span className={`tb-event-icon ${join ? "is-join" : "is-leave"}`} aria-hidden="true">
        {join ? <LogIn size={13} strokeWidth={2} /> : <LogOut size={13} strokeWidth={2} />}
      </span>
      <span className="tb-event-text">
        <strong>{event.nome}</strong> {join ? "è entrato nella dashboard" : "è uscito dalla dashboard"}
        <small>{rankLabel(event.qualifica)}</small>
      </span>
    </>
  );
}

const TOAST_MS = 4500;

// Messaggi arrivati durante la sessione (non quelli già in casella al
// login). Il primo snapshot può arrivare tardi, insieme al messaggio nuovo:
// per questo si confronta anche l'orario di invio con l'apertura della pagina.
function useMailEvents(unread) {
  const known = useRef(null);
  const mountedAt = useRef(Date.now());
  const [events, setEvents] = useState([]);

  useEffect(() => {
    if (!unread) return;
    if (!known.current) {
      known.current = new Set(unread.filter((m) => tsMillis(m.createdAt) < mountedAt.current).map((m) => m.id));
    }
    const fresh = unread.filter((m) => !known.current.has(m.id));
    if (!fresh.length) return;
    fresh.forEach((m) => known.current.add(m.id));
    setEvents((ev) => [
      ...fresh.map((m) => ({ id: `mail-${m.id}`, type: "mail", nome: m.fromNome, subject: m.subject, at: Date.now() })),
      ...ev,
    ]);
  }, [unread]);

  return events;
}

function useToasts(events) {
  const [toasts, setToasts] = useState([]);
  const shownRef = useRef(new Set());

  useEffect(() => {
    const fresh = events.filter((e) => !shownRef.current.has(e.id));
    if (!fresh.length) return;
    fresh.forEach((e) => shownRef.current.add(e.id));
    setToasts((t) => [...fresh.slice(0, 3), ...t].slice(0, 4));
    for (const e of fresh) {
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== e.id)), TOAST_MS);
    }
  }, [events]);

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
  events,
  onSync,
  syncing,
  onLogout,
  onManagePhotos,
}) {
  const notif = useDropdown();
  const menu = useDropdown();
  const photo = useAgentPhoto(profile.discordId);
  const avatar = photo || profile.avatar;
  const canEdit = canManagePhotos(profile.qualifica);
  const [seenAt, setSeenAt] = useState(() => Date.now());
  const unread = events.filter((e) => e.at > seenAt).length;
  const view = useView();
  const { inbox, unread: unreadMail } = useUnreadMail(profile.discordId);
  const mailEvents = useMailEvents(inbox ? unreadMail : null);
  const toastEvents = useMemo(() => [...mailEvents, ...events], [mailEvents, events]);
  const toasts = useToasts(toastEvents);
  const now = Date.now();

  useEffect(() => {
    if (notif.open) setSeenAt(Date.now());
  }, [events, notif.open]);

  return (
    <div className="tb-bar">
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
                      <RankLine qualifica={p.qualifica} />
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

      <div className="tb-menu" ref={notif.ref}>
        <button
          className={`tb-btn${notif.open ? " is-open" : ""}`}
          aria-label={unread ? `Notifiche, ${unread} nuove` : "Notifiche"}
          aria-expanded={notif.open}
          onClick={() => {
            notif.setOpen((o) => !o);
            setSeenAt(Date.now());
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
            <p className="tb-pop-title">Notifiche · questa sessione</p>
            {events.length ? (
              <ul className="tb-event-list">
                {events.map((e) => (
                  <li key={e.id}>
                    <EventLine event={e} />
                    <time>{timeAgo(e.at, now)}</time>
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

      <span className="tb-timer" title="Durata sessione (riparte solo dopo il logout)">
        <Clock size={13} strokeWidth={1.9} />
        <SessionTimer since={profile.loginAt ?? Date.now()} />
      </span>

      <span className="tb-sep" aria-hidden="true" />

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
                <RankLine qualifica={profile.qualifica} className="tb-profile-rank" />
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
                className={`toast${t.type === "mail" ? " is-clickable" : ""}`}
                key={t.id}
                layout
                onClick={t.type === "mail" ? () => openView("posta") : undefined}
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

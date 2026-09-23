"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, Camera, ChevronDown, Clock, LogOut, RefreshCw } from "lucide-react";
import { canManagePhotos } from "@/lib/ranks";
import { DiscordIcon } from "./icons";
import SessionTimer from "./SessionTimer";
import { initials } from "@/lib/initials";
import { useAgentPhoto } from "./useLiveDoc";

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
}) {
  const notif = useDropdown();
  const menu = useDropdown();
  const photo = useAgentPhoto(profile.discordId);
  const avatar = photo || profile.avatar;
  const canEdit = canManagePhotos(profile.qualifica);

  return (
    <div className="tb-bar">
      <div className="tb-online" tabIndex={0} aria-label={`${onlineCount} agenti online`}>
        <span className="tb-online-dot" aria-hidden="true" />
        {onlineCount}
        <div className="tb-pop tb-online-pop" role="tooltip">
          <p className="tb-pop-title">Online ora · {onlineCount}</p>
          <ul className="tb-online-list">
            {onlinePeople.length > 0 ? (
              onlinePeople.map((p) => (
                <li key={p.id}>
                  <span className="tb-online-dot" aria-hidden="true" />
                  <span>
                    {p.nome}
                    <small>{p.qualifica}</small>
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

      <div className="tb-menu" ref={notif.ref}>
        <button
          className={`tb-btn${notif.open ? " is-open" : ""}`}
          aria-label="Notifiche"
          aria-expanded={notif.open}
          onClick={() => notif.setOpen((o) => !o)}
        >
          <Bell size={15} strokeWidth={1.9} />
        </button>
        {notif.open ? (
          <div className="tb-pop tb-pop-right tb-notif-pop">
            <p className="tb-pop-title">Notifiche</p>
            <div className="tb-notif-empty">
              <BellOff size={18} strokeWidth={1.6} />
              Nessuna nuova notifica
            </div>
          </div>
        ) : null}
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

        {menu.open ? (
          <div className="tb-pop tb-pop-right tb-profile-pop" role="menu">
            <div className="tb-profile-head">
              <Avatar src={avatar} name={profile.nome} size={40} />
              <div>
                <strong>{profile.nome}</strong>
                <span>@{profile.username}</span>
                <span className="tb-profile-rank">{profile.qualifica}</span>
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
          </div>
        ) : null}
      </div>
    </div>
  );
}

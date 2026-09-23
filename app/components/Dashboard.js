"use client";

import { useMemo, useState } from "react";
import { Bell, LogOut, RefreshCw, Users } from "lucide-react";
import { categories, services } from "../data";
import ServiceCard from "./ServiceCard";
import SessionTimer from "./SessionTimer";
import { usePresence } from "./usePresence";
import { useBuildWatcher } from "./useBuildWatcher";

export default function Dashboard({ profile, onLogout }) {
  const [active, setActive] = useState("tutto");
  const { count: onlineCount, people: onlinePeople } = usePresence(profile);
  useBuildWatcher();

  const counts = useMemo(() => {
    const c = { tutto: services.length };
    for (const cat of categories) {
      c[cat.key] = services.filter((s) => s.category === cat.key).length;
    }
    return c;
  }, []);

  const visibleCategories =
    active === "tutto" ? categories : categories.filter((c) => c.key === active);

  return (
    <main className="main">
      <div className="topbar">
        <div>
          <p className="topbar-kicker">IPRP — Fascicolo Agente</p>
          <h1 className="topbar-title">
            Benvenuto, <span>{profile.nome}</span>
          </h1>
          <p className="topbar-sub">
            Sei autenticato come <strong>{profile.qualifica}</strong>. Le
            funzioni disponibili dipendono dal tuo grado.
          </p>
        </div>
        <div className="topbar-actions">
          <span className="topbar-online">
            <Users size={14} strokeWidth={1.8} />
            {onlineCount}
            <div className="online-popover">
              <p className="online-popover-title">Online ora</p>
              <ul>
                {onlinePeople.length > 0 ? (
                  onlinePeople.map((p) => (
                    <li key={p.id}>
                      <span>{p.nome}</span>
                      <span className="online-popover-role">{p.qualifica}</span>
                    </li>
                  ))
                ) : (
                  <li className="online-popover-empty">Solo tu, per ora</li>
                )}
              </ul>
            </div>
          </span>
          <span className="topbar-timer" title="Durata sessione">
            <SessionTimer since={profile.loginAt ?? Date.now()} />
          </span>
          <button className="icon-btn" aria-label="Notifiche">
            <Bell size={16} strokeWidth={1.8} />
          </button>
          <button
            className="icon-btn"
            aria-label="Aggiorna"
            onClick={() => window.location.reload()}
          >
            <RefreshCw size={16} strokeWidth={1.8} />
          </button>
          <a
            className="icon-btn"
            aria-label="Profilo Discord"
            href={`https://discord.com/users/${profile.discordId}`}
            target="_blank"
            rel="noreferrer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M20.32 4.37a19.8 19.8 0 0 0-4.9-1.52.07.07 0 0 0-.08.04c-.21.38-.45.87-.61 1.26a18.27 18.27 0 0 0-5.48 0 12.6 12.6 0 0 0-.62-1.26.08.08 0 0 0-.08-.04 19.74 19.74 0 0 0-4.9 1.52.07.07 0 0 0-.03.03C1.24 9.1.45 13.67.84 18.18a.08.08 0 0 0 .03.06 19.9 19.9 0 0 0 5.99 3.03.08.08 0 0 0 .08-.03c.46-.63.87-1.3 1.23-2a.08.08 0 0 0-.04-.11 13.1 13.1 0 0 1-1.87-.89.08.08 0 0 1 0-.13c.13-.09.25-.19.37-.28a.08.08 0 0 1 .08-.01c3.93 1.79 8.18 1.79 12.06 0a.08.08 0 0 1 .08.01c.12.1.24.19.37.28a.08.08 0 0 1 0 .13c-.6.35-1.22.65-1.87.89a.08.08 0 0 0-.04.11c.36.7.78 1.37 1.23 2a.08.08 0 0 0 .08.03 19.84 19.84 0 0 0 6-3.03.08.08 0 0 0 .03-.06c.46-5.19-.77-9.72-3.27-13.78a.06.06 0 0 0-.03-.03ZM8.68 15.4c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.17 1.1 2.15 2.42 0 1.34-.95 2.42-2.15 2.42Zm6.65 0c-1.18 0-2.15-1.08-2.15-2.42 0-1.33.95-2.42 2.15-2.42 1.21 0 2.17 1.1 2.15 2.42 0 1.34-.94 2.42-2.15 2.42Z" />
            </svg>
          </a>
          <button className="icon-btn" aria-label="Esci" onClick={onLogout}>
            <LogOut size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-tile">
          <div className="stat-tile-value">0</div>
          <div className="stat-tile-label">I miei arresti</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">0</div>
          <div className="stat-tile-label">Arresti totali (reparto)</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">0</div>
          <div className="stat-tile-label">Denunce totali (reparto)</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{profile.matricola}</div>
          <div className="stat-tile-label">Matricola</div>
        </div>
      </div>

      <div className="section-head">
        <h2>Servizi disponibili</h2>
        <div className="tabs" role="tablist">
          <button
            className={`tab${active === "tutto" ? " is-active" : ""}`}
            onClick={() => setActive("tutto")}
            role="tab"
            aria-selected={active === "tutto"}
          >
            Tutto <span>{counts.tutto}</span>
          </button>
          {categories.map((c) => (
            <button
              key={c.key}
              className={`tab${active === c.key ? " is-active" : ""}`}
              onClick={() => setActive(c.key)}
              role="tab"
              aria-selected={active === c.key}
            >
              {c.label} <span>{counts[c.key]}</span>
            </button>
          ))}
        </div>
      </div>

      {visibleCategories.map((cat) => {
        const items = services.filter((s) => s.category === cat.key);
        return (
          <section className="service-section" key={cat.key}>
            <h3 className="service-section-title">{cat.label}</h3>
            <div className="service-grid">
              {items.map((item) => (
                <ServiceCard key={item.title} {...item} />
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
}

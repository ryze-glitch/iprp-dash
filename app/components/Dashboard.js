"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { categories, services } from "../data";
import { rankLabel } from "@/lib/ranks";
import ServiceCard from "./ServiceCard";
import TopbarActions from "./TopbarActions";
import { usePresence } from "./usePresence";
import HrView from "./hr/HrView";
import { useHrAccess } from "./hr/useHr";

export default function Dashboard({ profile, onLogout, onSync, syncing, onManagePhotos }) {
  const [active, setActive] = useState("tutto");
  const [view, setView] = useState("home");
  const { allowed: hrAllowed } = useHrAccess(profile.discordId);

  // La vista sta nell'hash così un refresh resta nella sezione aperta.
  useEffect(() => {
    const read = () => setView(window.location.hash === "#risorse-umane" ? "hr" : "home");
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  function openView(next) {
    window.location.hash = next === "hr" ? "risorse-umane" : "";
    if (next === "home") window.history.replaceState(null, "", window.location.pathname);
    setView(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const { count: onlineCount, people: onlinePeople, events } = usePresence(profile);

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
        {view === "hr" ? (
          <div key="hr-head">
            <button type="button" className="back-link" onClick={() => openView("home")}>
              <ArrowLeft size={14} strokeWidth={2} />
              Torna alla dashboard
            </button>
            <h1 className="topbar-title">
              Risorse <span>Umane</span>
            </h1>
            <p className="topbar-sub">Rilascio equipaggiamento agli agenti, con invio automatico su Discord.</p>
          </div>
        ) : (
          <div key="home-head">
            <p className="topbar-kicker">IPRP — Fascicolo Agente</p>
            <h1 className="topbar-title">
              Benvenuto, <span>{profile.nome}</span>
            </h1>
            <p className="topbar-sub">
              Sei autenticato come <strong>{rankLabel(profile.qualifica)}</strong>. Le
              funzioni disponibili dipendono dal tuo grado.
            </p>
          </div>
        )}
        <TopbarActions
          profile={profile}
          onlineCount={onlineCount}
          onlinePeople={onlinePeople}
          events={events}
          onSync={onSync}
          syncing={syncing}
          onLogout={onLogout}
          onManagePhotos={() => onManagePhotos(null)}
        />
      </div>

      {view === "hr" ? (
        <HrView profile={profile} />
      ) : (
        <>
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

        <div className="service-sections" key={active}>
          {visibleCategories.map((cat, ci) => {
            const items = services.filter((s) => s.category === cat.key);
            return (
              <section className="service-section" key={cat.key} style={{ "--s": ci }}>
                <h3 className="service-section-title">{cat.label}</h3>
                <div className="service-grid">
                  {items.map((item, i) => (
                    <ServiceCard
                      key={item.title}
                      index={i}
                      {...item}
                      locked={item.view ? !hrAllowed : item.locked}
                      onOpen={item.view ? () => openView(item.view) : undefined}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        </>
      )}
    </main>
  );
}

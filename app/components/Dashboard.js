"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { categories, services } from "../data";
import { rankInfo, rankLabel } from "@/lib/ranks";
import { fade, pageSwap } from "@/lib/motion";
import ServiceCard from "./ServiceCard";
import TopbarActions from "./TopbarActions";
import { usePresence } from "./usePresence";
import HrView from "./hr/HrView";
import HierarchyView from "./HierarchyView";
import { useHrAccess, useRoster } from "./hr/useHr";
import { openView, useView } from "./useView";

export default function Dashboard({ profile, onLogout, onSync, syncing, onManagePhotos }) {
  const [active, setActive] = useState("tutto");
  const view = useView();
  const { allowed: hrAllowed } = useHrAccess(profile.discordId);
  const roster = useRoster();
  const rank = rankInfo(profile.qualifica);
  const { count: onlineCount, people: onlinePeople, events } = usePresence(profile);
  const onlineIds = useMemo(() => new Set(onlinePeople.map((p) => p.id)), [onlinePeople]);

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
        <div className="topbar-heading">
          <AnimatePresence mode="wait" initial={false}>
            {view === "gerarchia" ? (
              <motion.div key="hier-head" {...pageSwap}>
                <button type="button" className="back-link" onClick={() => openView("home")}>
                  <ArrowLeft size={14} strokeWidth={2} />
                  Torna alla dashboard
                </button>
                <h1 className="topbar-title">
                  <span>Gerarchia</span>
                </h1>
                <p className="topbar-sub">L&apos;organico della Polizia di Stato ordinato per grado, dal Dirigente Generale all&apos;Allievo Agente.</p>
              </motion.div>
            ) : view === "hr" ? (
              <motion.div key="hr-head" {...pageSwap}>
                <button type="button" className="back-link" onClick={() => openView("home")}>
                  <ArrowLeft size={14} strokeWidth={2} />
                  Torna alla dashboard
                </button>
                <h1 className="topbar-title">
                  Risorse <span>Umane</span>
                </h1>
                <p className="topbar-sub">Rilascio equipaggiamento agli agenti, con invio automatico su Discord.</p>
              </motion.div>
            ) : (
              <motion.div key="home-head" {...pageSwap}>
                <p className="topbar-kicker">IPRP — Fascicolo Agente</p>
                <h1 className="topbar-title">
                  Benvenuto, <span>{profile.nome}</span>
                </h1>
                <p className="topbar-sub">
                  Sei autenticato come <strong>{rankLabel(profile.qualifica)}</strong>. Le
                  funzioni disponibili dipendono dal tuo grado.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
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

      <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0 })}>
      <motion.div key={view} {...pageSwap}>
      {view === "gerarchia" ? (
        <HierarchyView profile={profile} onlineIds={onlineIds} />
      ) : view === "hr" ? (
        <HrView profile={profile} />
      ) : (
        <>
        <div className="stat-grid">
          <div className="stat-tile">
            <div className="stat-tile-value">{roster ? roster.length : "…"}</div>
            <div className="stat-tile-label">Agenti in servizio</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-value is-online">{onlineCount}</div>
            <div className="stat-tile-label">Online ora</div>
          </div>
          <div className="stat-tile">
            <div className="stat-tile-value">{rank ? `${rank.pos}°` : "—"}</div>
            <div className="stat-tile-label">{rank ? `Grado su ${rank.total}` : "Grado"}</div>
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

        <AnimatePresence mode="wait" initial={false}>
        <motion.div className="service-sections" key={active} {...fade}>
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
                      locked={item.view === "hr" ? !hrAllowed : item.locked}
                      onOpen={item.view ? () => openView(item.view) : undefined}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </motion.div>
        </AnimatePresence>
        </>
      )}
      </motion.div>
      </AnimatePresence>
    </main>
  );
}

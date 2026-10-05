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
import { SECTIONS } from "./sections/registry";
import CommandPalette from "./search/CommandPalette";
import WelcomeTour from "./sections/guide/WelcomeTour";
import { isManager } from "@/lib/perm";
import { useAccess, useRoleAccessSync, useRoster } from "./hr/useHr";
import { openView, useRoute } from "./useView";
import { NEW_HOME } from "@/lib/features";
import HomeOverview from "./home/HomeOverview";

const greeting = () => {
  const h = new Date().getHours();
  return h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
};

export default function Dashboard({ profile, onLogout, onSync, syncing, onManagePhotos }) {
  const [active, setActive] = useState("tutto");
  const route = useRoute();
  const section = SECTIONS[route.view];
  const view = section ? route.view : "home";
  useRoleAccessSync(profile);
  const { allowed: hrAllowed } = useAccess("hrAccess", profile);
  const { allowed: invAllowed } = useAccess("invAccess", profile);
  const restricted = { hr: hrAllowed, investigativa: invAllowed, promozioni: isManager(profile), statistiche: isManager(profile) };
  const roster = useRoster();
  const rank = rankInfo(profile.qualifica);
  const { count: onlineCount, people: onlinePeople } = usePresence(profile);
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
    <main className={`main${NEW_HOME ? " ui-v2" : ""}`}>
      <CommandPalette profile={profile} roster={roster} access={{ hr: hrAllowed, investigativa: invAllowed }} />
      <WelcomeTour profile={profile} />
      <div className="topbar">
        <div className="topbar-heading">
          <AnimatePresence mode="wait" initial={false}>
            {section ? (
              <motion.div key={`${view}-head`} {...pageSwap}>
                <button type="button" className="back-link" onClick={() => openView("home")}>
                  <ArrowLeft size={14} strokeWidth={2} />
                  Torna alla dashboard
                </button>
                <h1 className="topbar-title">
                  {section.title[0] ? `${section.title[0]} ` : null}
                  <span>{section.title[1]}</span>
                </h1>
                <p className="topbar-sub">{section.sub}</p>
              </motion.div>
            ) : (
              <motion.div key="home-head" {...pageSwap}>
                <p className="topbar-kicker">Polizia di Stato · IPRP XI</p>
                <h1 className="topbar-title">
                  {NEW_HOME ? greeting() : "Benvenuto"}, <span>{profile.nome}</span>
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
          onSync={onSync}
          syncing={syncing}
          onLogout={onLogout}
          onManagePhotos={() => onManagePhotos(null)}
        />
      </div>

      <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0 })}>
      <motion.div key={view} {...pageSwap}>
      {section ? (
        <section.Component profile={profile} onlineIds={onlineIds} roster={roster} param={route.param} />
      ) : (
        <>
        {NEW_HOME ? <HomeOverview profile={profile} onSync={onSync} syncing={syncing} /> : (
        <div className="stat-grid">
          <div className="stat-tile">
            <div className="stat-tile-value">{roster ? roster.length : "…"}</div>
            <div className="stat-tile-label">Agenti in organico</div>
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
        )}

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
                      locked={item.view in restricted ? !restricted[item.view] : item.locked}
                      soon={!item.view || !SECTIONS[item.view]}
                      onOpen={item.view && SECTIONS[item.view] ? () => openView(item.view) : undefined}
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

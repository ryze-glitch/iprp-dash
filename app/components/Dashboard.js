"use client";

import InstallApp from "./InstallApp";
import { useAppUsageReporter } from "./hr/useAppUsage";
import { useMemo, useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, CalendarDays, Eye, FolderOpen, Home, Mail } from "lucide-react";
import { stopPreview } from "@/lib/preview";
import PreviewPicker from "./PreviewPicker";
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
import { NEW_HOME, isBeta, isComingSoon } from "@/lib/features";
import HomeOverview from "./home/HomeOverview";
import NavSidebar from "./NavSidebar";
import { useUnreadMail } from "./sections/mail/useMail";

const PILL = [
  { view: "home", label: "Home", Icon: Home },
  { view: "posta", label: "Posta", Icon: Mail },
  { view: "turni", label: "Turni", Icon: CalendarDays },
  { view: "fascicolo", label: "Profilo", Icon: FolderOpen },
];

// Barra a pillola da telefono (nuova interfaccia): la voce attiva si allarga.
function PillNav({ view, unreadMail }) {
  return (
    <nav className="pill-nav" aria-label="Navigazione">
      {PILL.map(({ view: key, label, Icon }) => (
        <button
          key={key}
          type="button"
          className={view === key ? "is-active" : undefined}
          aria-label={label}
          aria-current={view === key ? "page" : undefined}
          onClick={() => openView(key)}
        >
          <i className="pill-icon">
            <Icon size={20} strokeWidth={1.9} />
            {key === "posta" && unreadMail ? <b aria-hidden="true" /> : null}
          </i>
          <span>{label}</span>
        </button>
      ))}
    </nav>
  );
}

const firstName = (nome) => {
  const w = (nome || "").trim().split(/\s+/)[0] || "";
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera";
};

export default function Dashboard({ profile, ownerMode = false, onLogout, onSync, syncing, onManagePhotos }) {
  const [active, setActive] = useState("tutto");
  const [picker, setPicker] = useState(false);
  const route = useRoute();
  const section = SECTIONS[route.view];
  const view = section ? route.view : "home";

  // Titolo della scheda del browser: "<Sezione>  -  PDS XI" (nella home "Dashboard  -  PDS XI")
  const sectionName = section ? `${section.title[0] ? `${section.title[0]} ` : ""}${section.title[1]}`.trim() : "Dashboard";
  useEffect(() => {
    document.title = `${sectionName}\u00a0 -\u00a0 PDS XI`;
    return () => {
      document.title = "Dashboard\u00a0 -\u00a0 PDS XI"; // uscendo, torna il titolo della pagina di accesso
    };
  }, [sectionName]);
  useRoleAccessSync(profile);
  useAppUsageReporter(profile);
  const { allowed: hrAllowed } = useAccess("hrAccess", profile);
  const { allowed: invAllowed } = useAccess("invAccess", profile);
  const { allowed: staffAllowed } = useAccess("staffAccess", profile);
  const restricted = { hr: hrAllowed || staffAllowed, investigativa: invAllowed, promozioni: isManager(profile), statistiche: isManager(profile) };
  const roster = useRoster();
  const rank = rankInfo(profile.qualifica);
  const { count: onlineCount, people: onlinePeople } = usePresence(profile);
  const onlineIds = useMemo(() => new Set(onlinePeople.map((p) => p.id)), [onlinePeople]);
  const { unread: unreadMail } = useUnreadMail(profile.discordId);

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
    <>
    {NEW_HOME ? (
      <NavSidebar
        view={view}
        restricted={restricted}
        unreadMail={unreadMail.length}
        onlineCount={onlineCount}
        onPreview={ownerMode && !profile.preview ? () => setPicker(true) : null}
      />
    ) : null}
    <main className={`main${NEW_HOME ? " ui-v2" : ""}`}>
      {profile.preview ? (
        <div className="preview-banner" role="status">
          <Eye size={16} strokeWidth={2} />
          <span>
            <strong>Account di prova</strong> · stai vedendo la dashboard come {profile.nome} ({rankLabel(profile.qualifica)}
            {profile.roleIds?.length ? `, ${profile.roleIds.length} ${profile.roleIds.length === 1 ? "ruolo" : "ruoli"}` : ", nessun ruolo"}).
          </span>
          <button type="button" onClick={stopPreview}>
            Torna al tuo account
          </button>
        </div>
      ) : null}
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
                  <span className="tt-full">
                    {NEW_HOME ? greeting() : "Benvenuto"}, <span>{NEW_HOME ? firstName(profile.nome) : profile.nome}</span>
                  </span>
                  {NEW_HOME ? <span className="tt-short">Home</span> : null}
                </h1>
                {NEW_HOME ? null : (
                  <p className="topbar-sub">
                    Sei autenticato come <strong>{rankLabel(profile.qualifica)}</strong>. Le
                    funzioni disponibili dipendono dal tuo grado.
                  </p>
                )}
                <InstallApp />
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
          onPreview={ownerMode && !profile.preview ? () => setPicker(true) : null}
        />
      </div>

      <AnimatePresence mode="wait" initial={false} onExitComplete={() => window.scrollTo({ top: 0 })}>
      <motion.div key={view} {...pageSwap}>
      {section ? (
        <section.Component profile={profile} onlineIds={onlineIds} roster={roster} param={route.param} />
      ) : (
        <>
        {NEW_HOME ? <HomeOverview profile={profile} onSync={onSync} syncing={syncing} onManagePhotos={onManagePhotos} /> : (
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

        {NEW_HOME ? null : (
        <>
        <div className="section-head" id="servizi">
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
                      beta={Boolean(item.view) && isBeta(item.view)}
                      soon={!item.view || !SECTIONS[item.view] || isComingSoon(item.view)}
                      onOpen={item.view && SECTIONS[item.view] && !isComingSoon(item.view) ? () => openView(item.view) : undefined}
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
        </>
      )}
      </motion.div>
      </AnimatePresence>
    </main>
    <AnimatePresence>{picker ? <PreviewPicker key="preview" onClose={() => setPicker(false)} /> : null}</AnimatePresence>
    {NEW_HOME ? <PillNav view={view} unreadMail={unreadMail.length} /> : null}
    </>
  );
}

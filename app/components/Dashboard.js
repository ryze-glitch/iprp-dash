"use client";

import { useMemo, useState } from "react";
import { Bell, RefreshCw, LogOut } from "lucide-react";
import { agent, stats, categories, services } from "../data";
import ServiceCard from "./ServiceCard";

export default function Dashboard() {
  const [active, setActive] = useState("tutto");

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
            Benvenuto, <span>{agent.name}</span>
          </h1>
          <p className="topbar-sub">
            Sei autenticato come <strong>{agent.grado}</strong>. Le funzioni
            disponibili dipendono dal tuo grado.
          </p>
        </div>
        <div className="topbar-actions">
          <button className="icon-btn" aria-label="Aggiorna">
            <RefreshCw size={16} strokeWidth={1.8} />
          </button>
          <button className="icon-btn" aria-label="Notifiche">
            <Bell size={16} strokeWidth={1.8} />
          </button>
          <button className="icon-btn" aria-label="Esci">
            <LogOut size={16} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <div className="stat-grid">
        {stats.map((s) => (
          <div className="stat-tile" key={s.label}>
            <div className="stat-tile-value">{s.value}</div>
            <div className="stat-tile-label">{s.label}</div>
          </div>
        ))}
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

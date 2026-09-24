"use client";

import { useMemo, useState } from "react";
import { Timestamp, where } from "firebase/firestore";
import { History, Lock, Search } from "lucide-react";
import { AUDIT_AREAS } from "@/lib/audit";
import { fmtDay, isoDay, tsMillis } from "@/lib/dates";
import { HR_OWNER_ID } from "@/lib/hr";
import { Badge, EmptyState } from "../../ui/Kit";
import { useCollection } from "../../ui/useCollection";
import { openView } from "../../useView";

const RANGES = { 7: "Ultimi 7 giorni", 30: "Ultimi 30 giorni", 90: "Ultimi 90 giorni" };

function useLog(days) {
  const [since] = useState(() => Timestamp.fromMillis(Date.now() - days * 86400000));
  return useCollection("auditLog", [where("at", ">=", since)], [since], { sort: "at" });
}

function AuditList({ days, q, area }) {
  const log = useLog(days);
  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = (log || [])
      .filter((e) => area === "all" || e.area === area)
      .filter((e) => !t || `${e.action} ${e.detail} ${e.byNome}`.toLowerCase().includes(t));
    const map = new Map();
    for (const e of list) {
      const day = isoDay(new Date(tsMillis(e.at) || Date.now()));
      map.set(day, [...(map.get(day) || []), e]);
    }
    return [...map.entries()];
  }, [log, q, area]);

  if (log === null) return <p className="tb-empty">Caricamento…</p>;
  if (!groups.length) return <EmptyState icon={History} title="Nessuna attività" text="Prova a cambiare periodo o filtro." />;

  return (
    <div className="audit">
      {groups.map(([day, list]) => (
        <section key={day}>
          <h3 className="list-title">
            {day === isoDay() ? "Oggi" : fmtDay(day, { weekday: true })} <span className="count-pill">{list.length}</span>
          </h3>
          <ul className="audit-list">
            {list.map((e) => {
              const d = new Date(tsMillis(e.at) || Date.now());
              return (
                <li key={e.id}>
                  <time>
                    {String(d.getHours()).padStart(2, "0")}:{String(d.getMinutes()).padStart(2, "0")}
                  </time>
                  <Badge tone="info">{AUDIT_AREAS[e.area] || e.area}</Badge>
                  <div>
                    {e.view ? (
                      <button type="button" className="audit-action" onClick={() => openView(e.view, e.param || undefined)}>
                        {e.action}
                      </button>
                    ) : (
                      <span className="audit-action">{e.action}</span>
                    )}
                    {e.detail ? <small>{e.detail}</small> : null}
                  </div>
                  <strong>{e.byNome}</strong>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function AuditView({ profile }) {
  const [days, setDays] = useState(7);
  const [q, setQ] = useState("");
  const [area, setArea] = useState("all");

  if (profile.discordId !== HR_OWNER_ID) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>Il registro attività è visibile solo al responsabile.</p>
      </div>
    );
  }

  return (
    <div className="section">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {Object.entries(RANGES).map(([d, label]) => (
            <button key={d} className={`tab${days === Number(d) ? " is-active" : ""}`} role="tab" aria-selected={days === Number(d)} onClick={() => setDays(Number(d))}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="audit-filters">
        <label className="search-box">
          <Search size={14} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca per azione o agente" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="select-box" value={area} onChange={(e) => setArea(e.target.value)} aria-label="Sezione">
          <option value="all">Tutte le sezioni</option>
          {Object.entries(AUDIT_AREAS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <AuditList key={days} days={days} q={q} area={area} />
    </div>
  );
}

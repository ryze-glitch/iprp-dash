"use client";

import { useMemo, useState } from "react";
import { MonitorSmartphone } from "lucide-react";
import { tsMillis } from "@/lib/dates";
import { Badge, EmptyState } from "../ui/Kit";
import { useCollection } from "../ui/useCollection";

const ONLINE_MS = 6 * 60 * 1000;

function ago(ms, now) {
  if (!ms) return "—";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 90) return "adesso";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min fa`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} ${h === 1 ? "ora" : "ore"} fa`;
  const d = Math.round(h / 24);
  return `${d} giorni fa`;
}

const dateIt = (ms) => (ms ? new Date(ms).toLocaleDateString("it-IT") : "—");

// Solo per il responsabile (si vede in Gestione accessi): chi usa la dashboard
// come app installata, su che dispositivo e quando l'ha usata l'ultima volta.
export default function AppUsageList() {
  const rows = useCollection("appUsage", [], [], { sort: "lastSeenAt" });
  return <AppUsageView rows={rows} />;
}

export function AppUsageView({ rows }) {
  const [filter, setFilter] = useState("tutti");
  const now = Date.now();

  const list = useMemo(() => {
    return (rows || []).map((r) => {
      const app = tsMillis(r.lastStandaloneAt);
      return { ...r, appMs: app, seenMs: tsMillis(r.lastSeenAt), instMs: tsMillis(r.installedAt), online: app && now - app < ONLINE_MS };
    });
  }, [rows, now]);

  const withApp = list.filter((r) => r.appMs);
  const shown = filter === "app" ? withApp : filter === "browser" ? list.filter((r) => !r.appMs) : list;
  const online = withApp.filter((r) => r.online).length;

  return (
    <section className="hr-card app-usage">
      <h3>
        <MonitorSmartphone size={16} strokeWidth={1.9} />
        Chi usa l&apos;app installata
      </h3>
      <p className="hr-hint">
        Si compila quando una persona apre la dashboard. “Usa l&apos;app” = l&apos;ha aperta dall&apos;icona installata; chi l&apos;ha installata e non
        la apre non compare. L&apos;ultimo uso vecchio di settimane vuol dire che probabilmente non la usa più.
      </p>
      <p className="app-usage-sum">
        <strong>{withApp.length}</strong> usano l&apos;app · <strong>{online}</strong> online ora con l&apos;app · <strong>{list.length - withApp.length}</strong> solo
        da browser
      </p>
      <div className="tabs">
        {[
          ["tutti", "Tutti"],
          ["app", "Con l'app"],
          ["browser", "Solo browser"],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`tab${filter === key ? " is-active" : ""}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>
      {rows === null ? (
        <p className="tb-empty">Caricamento…</p>
      ) : shown.length === 0 ? (
        <EmptyState icon={MonitorSmartphone} title="Ancora nessun dato" text="Compare man mano che le persone aprono la dashboard." />
      ) : (
        <ul className="rec-list">
          {shown.map((r) => (
            <li key={r.id} className="rec-card">
              <div className="rec-card-head">
                <div>
                  <span className="rec-code">{r.matricola || "—"}</span>
                  <strong>{r.nome}</strong>
                </div>
                {r.online ? <Badge tone="ok">online con l&apos;app</Badge> : r.appMs ? <Badge tone="info">usa l&apos;app</Badge> : <Badge tone="warn">solo browser</Badge>}
              </div>
              <div className="rec-card-meta">
                <span>{r.platform || "—"}</span>
                <span>App: {r.appMs ? ago(r.appMs, now) : "mai aperta"}</span>
                <span>Ultima visita: {ago(r.seenMs, now)}</span>
                {r.instMs ? <span>Installata il {dateIt(r.instMs)}</span> : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

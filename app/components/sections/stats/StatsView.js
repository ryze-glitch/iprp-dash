"use client";

import { useMemo, useState } from "react";
import { where } from "firebase/firestore";
import { BarChart3, Lock } from "lucide-react";
import { addDays, dayLabel, isoDay, tsMillis, weekStart } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { useCollection } from "../../ui/useCollection";
import { absentOn, useApprovedLeave } from "../leave/LeaveView";

const RANGES = [4, 8, 12];

const weekOf = (ms) => weekStart(isoDay(new Date(ms)));
const weekLabel = (iso) => {
  const d = dayLabel(iso);
  return `${d.day} ${d.month}`;
};
// Tacche pulite per l'asse: 0 e un massimo "tondo".
function niceMax(n) {
  if (n <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(n));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * pow >= n / 2) * pow;
  return Math.ceil(n / step) * step;
}

function ChartCard({ title, sub, table, children }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="hr-card chart-card">
      <div className="chart-head">
        <div>
          <h3>{title}</h3>
          {sub ? <p>{sub}</p> : null}
        </div>
        <div className="seg" role="tablist" aria-label="Vista">
          <button type="button" className={asTable ? "" : "is-active"} onClick={() => setAsTable(false)}>
            Grafico
          </button>
          <button type="button" className={asTable ? "is-active" : ""} onClick={() => setAsTable(true)}>
            Tabella
          </button>
        </div>
      </div>
      {asTable ? (
        <table className="chart-table">
          <thead>
            <tr>
              {table.head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={i}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        children
      )}
    </section>
  );
}

// Colonne per settimana, una sola serie: niente legenda, etichette solo
// sul valore massimo e sull'ultima settimana, il resto nel tooltip.
function Columns({ data, unit }) {
  const [hover, setHover] = useState(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const peak = data.reduce((m, d, i) => (d.value > data[m].value ? i : m), 0);
  const last = data.length - 1;

  return (
    <div className="cols">
      <div className="cols-grid" aria-hidden="true">
        <span style={{ bottom: "100%" }}>{max}</span>
        <span style={{ bottom: "50%" }}>{max / 2}</span>
        <span style={{ bottom: "0%" }}>0</span>
      </div>
      <div className={`cols-plot${data.length > 6 ? " is-dense" : ""}`} onPointerLeave={() => setHover(null)}>
        {data.map((d, i) => {
          const h = (d.value / max) * 100;
          const showLabel = d.value > 0 && (i === peak || i === last);
          return (
            <button
              type="button"
              key={d.key}
              className={`col${hover === i ? " is-hover" : ""}${i >= data.length / 2 ? " tip-left" : ""}`}
              onPointerEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`Settimana del ${d.label}: ${d.value} ${unit}`}
            >
              <span className="col-bar" style={{ height: `${h}%` }}>
                {showLabel ? <em>{d.value}</em> : null}
              </span>
              <small>{d.label}</small>
              {hover === i ? (
                <span className="chart-tip" role="tooltip">
                  <strong>{d.value}</strong>
                  <span>
                    {unit} · settimana del {d.label}
                  </span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Classifica orizzontale: valore sulla punta, dettaglio nel tooltip.
function Ranking({ rows }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ol className="rank-bars" onPointerLeave={() => setHover(null)}>
      {rows.map((r, i) => (
        <li key={r.id}>
          <button
            type="button"
            className={hover === i ? "is-hover" : undefined}
            onPointerEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            aria-label={`${r.nome}: ${r.value} attività (${r.detail})`}
          >
            <span className="rank-name">
              <b>{i + 1}</b> {r.nome}
            </span>
            <span className="rank-track">
              <span className="rank-bar" style={{ width: `${(r.value / max) * 100}%` }} />
              <em>{r.value}</em>
            </span>
            {hover === i ? (
              <span className="chart-tip is-right" role="tooltip">
                <strong>{r.value} attività</strong>
                <span>{r.detail}</span>
              </span>
            ) : null}
          </button>
        </li>
      ))}
    </ol>
  );
}

export default function StatsView({ profile, roster }) {
  const manager = isManager(profile);
  const [weeks, setWeeks] = useState(8);
  const today = isoDay();
  const firstWeek = addDays(weekStart(today), -7 * (weeks - 1));

  const reports = useCollection("reports", [], [], { enabled: manager, sort: null });
  const shifts = useCollection("shifts", [where("date", ">=", firstWeek)], [firstWeek], { enabled: manager, sort: null });
  const hearings = useCollection("hearings", [], [], { enabled: manager, sort: null });
  const leave = useCollection("leaveRequests", [], [], { enabled: manager, sort: null });
  const courses = useCollection("courses", [], [], { enabled: manager, sort: null });
  const approved = useApprovedLeave();

  const weekKeys = useMemo(() => Array.from({ length: weeks }, (_, i) => addDays(firstWeek, i * 7)), [firstWeek, weeks]);
  const inRange = (week) => week >= firstWeek;

  const stats = useMemo(() => {
    const byName = new Map((roster || []).map((a) => [a.id, a.nome]));
    const repWeek = Object.fromEntries(weekKeys.map((k) => [k, 0]));
    const seatWeek = Object.fromEntries(weekKeys.map((k) => [k, 0]));
    const score = new Map();
    const bump = (id, field) => {
      if (!byName.has(id)) return;
      const s = score.get(id) || { turni: 0, rapporti: 0, udienze: 0 };
      s[field] += 1;
      score.set(id, s);
    };

    for (const r of reports || []) {
      const w = weekOf(tsMillis(r.createdAt) || Date.now());
      if (w in repWeek) repWeek[w] += 1;
      if (inRange(w)) bump(r.by, "rapporti");
    }
    for (const s of shifts || []) {
      if (s.cancelled) continue;
      const w = weekStart(s.date);
      if (w in seatWeek) seatWeek[w] += s.members.length;
      if (s.date <= today) s.members.forEach((id) => bump(id, "turni"));
    }
    for (const h of hearings || []) {
      if (h.status === "cancelled" || !inRange(weekStart(h.date))) continue;
      (h.confirmed || []).forEach((id) => bump(id, "udienze"));
    }

    const ranking = [...score.entries()]
      .map(([id, s]) => ({
        id,
        nome: byName.get(id),
        value: s.turni + s.rapporti + s.udienze,
        detail: `${s.turni} turni · ${s.rapporti} rapporti · ${s.udienze} udienze`,
      }))
      .sort((a, b) => b.value - a.value || a.nome.localeCompare(b.nome))
      .slice(0, 10);

    const reviewed = (reports || []).filter((r) => r.status === "approved" || r.status === "rejected");
    const approvedPct = reviewed.length ? Math.round(((reviewed.filter((r) => r.status === "approved").length) / reviewed.length) * 100) : null;
    const thisWeek = weekStart(today);

    return {
      repSeries: weekKeys.map((k) => ({ key: k, label: weekLabel(k), value: repWeek[k] })),
      seatSeries: weekKeys.map((k) => ({ key: k, label: weekLabel(k), value: seatWeek[k] })),
      ranking,
      kpi: [
        [(reports || []).filter((r) => r.status === "submitted").length, "Rapporti in revisione"],
        [approvedPct === null ? "—" : `${approvedPct}%`, "Rapporti approvati"],
        [(shifts || []).filter((s) => !s.cancelled && weekStart(s.date) === thisWeek).length, "Turni questa settimana"],
        [absentOn(approved).length, "Assenti oggi"],
        [(leave || []).filter((r) => r.status === "pending").length, "Permessi in attesa"],
        [(courses || []).reduce((n, c) => n + (c.status === "done" ? (c.certified || []).length : 0), 0), "Certificazioni rilasciate"],
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reports, shifts, hearings, leave, courses, approved, roster, weekKeys, today]);

  if (!manager) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>Le statistiche sono riservate alla dirigenza.</p>
      </div>
    );
  }

  const loading = [reports, shifts, hearings, leave, courses].some((x) => x === null);

  return (
    <div className={`section stats${loading ? " is-loading" : ""}`}>
      <div className="section-toolbar">
        <div className="tabs" role="tablist" aria-label="Periodo">
          {RANGES.map((w) => (
            <button key={w} className={`tab${weeks === w ? " is-active" : ""}`} role="tab" aria-selected={weeks === w} onClick={() => setWeeks(w)}>
              Ultime {w} settimane
            </button>
          ))}
        </div>
      </div>

      <div className="stat-grid stats-kpi">
        {stats.kpi.map(([v, l]) => (
          <div className="stat-tile" key={l}>
            <div className="stat-tile-value">{v}</div>
            <div className="stat-tile-label">{l}</div>
          </div>
        ))}
      </div>

      <div className="stats-grid">
        <ChartCard
          title="Rapporti inviati"
          sub="Per settimana di invio"
          table={{ head: ["Settimana", "Rapporti"], rows: stats.repSeries.map((d) => [d.label, d.value]) }}
        >
          <Columns data={stats.repSeries} unit="rapporti" />
        </ChartCard>
        <ChartCard
          title="Posti prenotati nei turni"
          sub="Somma dei prenotati sui turni della settimana"
          table={{ head: ["Settimana", "Posti prenotati"], rows: stats.seatSeries.map((d) => [d.label, d.value]) }}
        >
          <Columns data={stats.seatSeries} unit="posti prenotati" />
        </ChartCard>
        <ChartCard
          title="Agenti più attivi"
          sub={`Turni svolti, rapporti inviati e udienze confermate · ultime ${weeks} settimane`}
          table={{ head: ["Agente", "Totale", "Dettaglio"], rows: stats.ranking.map((r) => [r.nome, r.value, r.detail]) }}
        >
          {stats.ranking.length ? (
            <Ranking rows={stats.ranking} />
          ) : (
            <p className="hr-hint chart-empty">
              <BarChart3 size={15} strokeWidth={1.9} /> Ancora nessuna attività nel periodo.
            </p>
          )}
        </ChartCard>
      </div>
    </div>
  );
}

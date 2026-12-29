"use client";

import { useMemo, useState } from "react";
import { Download, Network } from "lucide-react";
import { tsMillis } from "@/lib/dates";
import { Badge, EmptyState } from "../ui/Kit";
import { useCollection } from "../ui/useCollection";

function ago(ms, now) {
  if (!ms) return "mai";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 90) return "adesso";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min fa`;
  const h = Math.round(m / 60);
  if (h < 36) return `${h} ${h === 1 ? "ora" : "ore"} fa`;
  return `${Math.round(h / 24)} giorni fa`;
}

const dateTime = (ms) => (ms ? new Date(ms).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" }) : "");

// Solo per il responsabile: tutta la Gerarchia come sta nel foglio (si aggiorna ogni 10
// minuti) con l'ultimo accesso di ognuno e se usa l'app. Si può scaricare in CSV.
export default function HierarchyLog() {
  const people = useCollection("gerarchiaFoglio", [], [], { sort: null });
  const usage = useCollection("appUsage", [], [], { sort: null });
  return <HierarchyLogView people={people} usage={usage} />;
}

export function HierarchyLogView({ people, usage }) {
  const [filter, setFilter] = useState("tutti");
  const now = Date.now();

  const rows = useMemo(() => {
    const byId = new Map((usage || []).map((u) => [u.id, u]));
    return (people || [])
      .slice()
      .sort((a, b) => (a.riga || 0) - (b.riga || 0))
      .map((p) => {
        const u = byId.get(p.discordId) || {};
        return { ...p, loginMs: tsMillis(u.lastLoginAt), seenMs: tsMillis(u.lastSeenAt), appMs: tsMillis(u.lastStandaloneAt), matricola: u.matricola || "" };
      });
  }, [people, usage, now]);

  const never = rows.filter((r) => !r.loginMs && !r.seenMs);
  const shown = filter === "mai" ? never : filter === "app" ? rows.filter((r) => r.appMs) : rows;

  function downloadCsv() {
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Blocco", "Grado", "Nome", "ID Discord", "Giorno libero", "Incarico", "Ultimo login", "Ultima visita", "Ultimo uso app"];
    const lines = [head.map(esc).join(";")].concat(
      rows.map((r) => [r.blocco, r.grado, r.nome, r.discordId, r.giorno, r.incarico, dateTime(r.loginMs), dateTime(r.seenMs), dateTime(r.appMs)].map(esc).join(";"))
    );
    const blob = new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gerarchia-ultimo-accesso-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  let lastGrade = "";
  return (
    <section className="hr-card hier-log">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <h3 style={{ margin: 0 }}>
          <Network size={16} strokeWidth={1.9} />
          Gerarchia e ultimo accesso
        </h3>
        <button type="button" className="btn-ghost" onClick={downloadCsv} disabled={!rows.length}>
          <Download size={14} strokeWidth={2} />
          Scarica CSV
        </button>
      </div>
      <p className="hr-hint">
        La Gerarchia è quella del foglio, aggiornata ogni 10 minuti. L&apos;ultimo accesso si segna quando una persona entra con Discord: chi non è
        mai entrato dopo l&apos;attivazione risulta “mai”.
      </p>
      <p className="app-usage-sum">
        <strong>{rows.length}</strong> persone in gerarchia · <strong>{rows.length - never.length}</strong> sono entrate · <strong>{never.length}</strong> mai
      </p>
      <div className="tabs">
        {[
          ["tutti", "Tutti"],
          ["mai", "Mai entrati"],
          ["app", "Con l'app"],
        ].map(([key, label]) => (
          <button key={key} type="button" className={`tab${filter === key ? " is-active" : ""}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>
      {people === null ? (
        <p className="tb-empty">Caricamento…</p>
      ) : shown.length === 0 ? (
        <EmptyState icon={Network} title="Nessuna persona" text="La Gerarchia compare dopo la prima sincronizzazione dal foglio." />
      ) : (
        <ul className="rec-list">
          {shown.map((r) => {
            const head = r.grado !== lastGrade && filter === "tutti" ? r.grado : null;
            lastGrade = r.grado;
            return (
              <li key={r.id} className="hier-row">
                {head ? <div className="hier-grade">{head}</div> : null}
                <div className="rec-card">
                  <div className="rec-card-head">
                    <div>
                      {filter === "tutti" ? null : <span className="rec-code">{r.grado}</span>}
                      <strong>{r.nome}</strong>
                    </div>
                    {r.loginMs ? <Badge tone="ok">ultimo login {ago(r.loginMs, now)}</Badge> : r.seenMs ? <Badge tone="info">visto {ago(r.seenMs, now)}</Badge> : <Badge tone="warn">mai entrato</Badge>}
                  </div>
                  <div className="rec-card-meta">
                    <span>{r.discordId ? `ID ${r.discordId}` : "senza ID"}</span>
                    {r.loginMs ? <span>Login: {dateTime(r.loginMs)}</span> : null}
                    {r.appMs ? <span>App: {ago(r.appMs, now)}</span> : null}
                    {r.giorno && r.giorno !== "//" ? <span>Giorno libero: {r.giorno}</span> : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

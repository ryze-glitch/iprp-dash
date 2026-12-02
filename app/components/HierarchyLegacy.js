"use client";

// Gerarchia della vecchia interfaccia (NEW_HOME = false in lib/features.js).

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search } from "lucide-react";
import { TIERS, galloneOf, rankInfo, spallinaOf } from "@/lib/ranks";
import { initials } from "@/lib/initials";
import { fade } from "@/lib/motion";
import { useRoster } from "./hr/useHr";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

function AgentCard({ agent, online, self, index }) {
  return (
    <li className={`hx-card${self ? " is-self" : ""}`} style={{ "--i": index }}>
      <span className="hx-avatar" aria-hidden="true">
        {initials(agent.nome)}
        {online ? <i className="hx-dot" title="Online" /> : null}
      </span>
      <strong>{agent.nome}</strong>
      <small>{agent.matricola || "—"}</small>
      {self ? <em>Tu</em> : null}
    </li>
  );
}

export default function HierarchyLegacy({ profile, onlineIds }) {
  const roster = useRoster();
  const [q, setQ] = useState("");
  const [tierFilter, setTierFilter] = useState("all");
  const [showVacant, setShowVacant] = useState(false);

  const { byRank, others } = useMemo(() => {
    const map = new Map();
    const rest = [];
    for (const a of roster || []) {
      const info = rankInfo(a.qualifica);
      if (!info) rest.push(a);
      else (map.get(info.rank) || map.set(info.rank, []).get(info.rank)).push(a);
    }
    for (const list of map.values()) list.sort((x, y) => x.nome.localeCompare(y.nome));
    rest.sort((x, y) => x.nome.localeCompare(y.nome));
    return { byRank: map, others: rest };
  }, [roster]);

  const term = q.trim().toLowerCase();
  const match = (a) => !term || a.nome.toLowerCase().includes(term) || (a.matricola || "").toLowerCase().includes(term);

  const total = roster?.length || 0;
  const online = (roster || []).filter((a) => onlineIds.has(a.id)).length;
  const tierTotal = (t) => t.ranks.reduce((n, r) => n + (byRank.get(r)?.length || 0), 0);

  const tiers = TIERS.filter((t) => tierFilter === "all" || t.key === tierFilter)
    .map((t) => ({
      ...t,
      levels: t.ranks
        .map((rank, i) => ({ rank, level: t.ranks.length - i, info: rankInfo(rank), agents: (byRank.get(rank) || []).filter(match) }))
        .filter((l) => l.agents.length || (showVacant && !term)),
    }))
    .filter((t) => t.levels.length);
  const othersShown = tierFilter === "all" ? others.filter(match) : [];

  return (
    <div className="hx">
      <section className="hx-hero">
        <div className="hx-hero-top">
          <div className="hx-total">
            <span>{roster ? total : "…"}</span>
            <small>agenti in servizio</small>
          </div>
          <div className="hx-online">
            <i /> {online} online ora
          </div>
        </div>
        <div className="hx-bar" aria-hidden="true">
          {TIERS.map((t) => {
            const n = tierTotal(t);
            return n ? <span key={t.key} className={`tier-${t.key}`} style={{ flexGrow: n }} /> : null;
          })}
        </div>
        <div className="hx-legend">
          {TIERS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`tier-${t.key}${tierFilter === t.key ? " is-active" : ""}`}
              onClick={() => setTierFilter((f) => (f === t.key ? "all" : t.key))}
              aria-pressed={tierFilter === t.key}
            >
              <i className="rank-gem" aria-hidden="true" />
              {t.name}
              <b>{tierTotal(t)}</b>
            </button>
          ))}
        </div>
      </section>

      <div className="hx-tools">
        <label className="hx-search">
          <Search size={15} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca per nome o matricola" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="hx-toggle">
          <input type="checkbox" checked={showVacant} onChange={(e) => setShowVacant(e.target.checked)} />
          <span aria-hidden="true" />
          Mostra gradi vacanti
        </label>
      </div>

      {roster === null ? <p className="tb-empty">Caricamento organico…</p> : null}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div className="hx-chart" key={`${tierFilter}-${showVacant}`} {...fade}>
          {tiers.map((tier, ti) => (
            <section key={tier.key} className={`hx-tier tier-${tier.key}`} style={{ "--t": ti }}>
              <h3 className="hx-tier-label">
                <span>{tier.name}</span>
              </h3>
              {tier.levels.map(({ rank, level, info, agents }) => (
                <div key={rank} className={`hx-level${agents.length ? "" : " is-vacant"}`}>
                  <div className="hx-level-head" title={`${info.pos}° grado su ${info.total}`}>
                    {galloneOf(rank) ? (
                      <>
                        {spallinaOf(rank) ? <img className="hx-spallina" src={spallinaOf(rank)} alt="" width={22} height={36} /> : null}
                        <img className="hx-gallone" src={galloneOf(rank)} alt="" width={170} height={12} />
                      </>
                    ) : (
                      <span className="hx-roman">{ROMAN[level - 1]}</span>
                    )}
                    <h4>{rank}</h4>
                    <span className="hx-level-count">{agents.length}</span>
                  </div>
                  {agents.length ? (
                    <ul className="hx-cards">
                      {agents.map((a, i) => (
                        <AgentCard key={a.id} agent={a} index={i} online={onlineIds.has(a.id)} self={a.id === profile.discordId} />
                      ))}
                    </ul>
                  ) : (
                    <p className="hx-vacant">Grado vacante</p>
                  )}
                </div>
              ))}
            </section>
          ))}

          {othersShown.length ? (
            <section className="hx-tier hx-others">
              <h3 className="hx-tier-label">
                <span>Altre qualifiche</span>
              </h3>
              <div className="hx-level">
                <ul className="hx-cards">
                  {othersShown.map((a, i) => (
                    <AgentCard key={a.id} agent={a} index={i} online={onlineIds.has(a.id)} self={a.id === profile.discordId} />
                  ))}
                </ul>
              </div>
            </section>
          ) : null}

          {roster && !tiers.length && !othersShown.length ? (
            <p className="tb-empty hx-empty">{term ? `Nessun agente trovato per “${q}”.` : "Nessun agente in questa fascia."}</p>
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

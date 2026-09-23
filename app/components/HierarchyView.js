"use client";

import { useMemo, useState } from "react";
import { Search, Users } from "lucide-react";
import { TIERS, rankInfo } from "@/lib/ranks";
import { initials } from "@/lib/initials";
import { useRoster } from "./hr/useHr";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

function AgentCard({ agent, online, self, index }) {
  return (
    <li className={`hier-agent${online ? " is-online" : ""}${self ? " is-self" : ""}`} style={{ "--i": index }}>
      <span className="hier-avatar" aria-hidden="true">
        {initials(agent.nome)}
        {online ? <i className="hier-dot" /> : null}
      </span>
      <span className="hier-agent-text">
        <strong>
          {agent.nome}
          {self ? <em>Tu</em> : null}
        </strong>
        <small>{agent.matricola || "—"}</small>
      </span>
    </li>
  );
}

export default function HierarchyView({ profile, onlineIds }) {
  const roster = useRoster();
  const [q, setQ] = useState("");
  const [tierFilter, setTierFilter] = useState("all");

  const grouped = useMemo(() => {
    const byRank = new Map();
    const others = [];
    for (const a of roster || []) {
      const info = rankInfo(a.qualifica);
      if (!info) {
        others.push(a);
        continue;
      }
      if (!byRank.has(info.rank)) byRank.set(info.rank, []);
      byRank.get(info.rank).push(a);
    }
    for (const list of byRank.values()) list.sort((x, y) => x.nome.localeCompare(y.nome));
    others.sort((x, y) => x.nome.localeCompare(y.nome));
    return { byRank, others };
  }, [roster]);

  const term = q.trim().toLowerCase();
  const match = (a) =>
    !term || a.nome.toLowerCase().includes(term) || (a.matricola || "").toLowerCase().includes(term);

  const total = roster?.length || 0;
  const onlineTotal = (roster || []).filter((a) => onlineIds.has(a.id)).length;
  const tierCount = (tier) => tier.ranks.reduce((n, r) => n + (grouped.byRank.get(r)?.length || 0), 0);

  const visibleTiers = TIERS.filter((t) => tierFilter === "all" || tierFilter === t.key);
  const othersShown = tierFilter === "all" ? grouped.others.filter(match) : [];
  const hits =
    visibleTiers.reduce((n, t) => n + t.ranks.reduce((m, r) => m + (grouped.byRank.get(r) || []).filter(match).length, 0), 0) +
    othersShown.length;

  return (
    <div className="hier">
      <div className="hier-summary">
        <button
          type="button"
          className={`hier-stat${tierFilter === "all" ? " is-active" : ""}`}
          onClick={() => setTierFilter("all")}
        >
          <span className="hier-stat-value">{roster ? total : "…"}</span>
          <span className="hier-stat-label">
            <Users size={12} strokeWidth={2} /> Agenti in servizio
          </span>
          <span className="hier-stat-online">
            <i /> {onlineTotal} online
          </span>
        </button>
        {TIERS.map((t, i) => (
          <button
            key={t.key}
            type="button"
            className={`hier-stat tier-${t.key}${tierFilter === t.key ? " is-active" : ""}`}
            style={{ "--i": i + 1 }}
            onClick={() => setTierFilter((f) => (f === t.key ? "all" : t.key))}
          >
            <span className="hier-stat-value">{roster ? tierCount(t) : "…"}</span>
            <span className="hier-stat-label">
              <i className="rank-gem" aria-hidden="true" /> {t.name}
            </span>
          </button>
        ))}
      </div>

      <label className="hier-search">
        <Search size={15} strokeWidth={1.9} />
        <input
          type="search"
          placeholder="Cerca un agente per nome o matricola"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>

      {roster === null ? <p className="tb-empty">Caricamento roster…</p> : null}

      <ol className="hier-tiers">
        {visibleTiers.map((tier, ti) => (
          <li key={tier.key} className={`hier-tier tier-${tier.key}`} style={{ "--t": ti }}>
            <div className="hier-tier-head">
              <span className="hier-node" aria-hidden="true" />
              <h3>{tier.name}</h3>
              <span className="hier-count">{tierCount(tier)} agenti</span>
            </div>
            <div className="hier-ranks">
              {tier.ranks.map((rank, ri) => {
                const agents = (grouped.byRank.get(rank) || []).filter(match);
                const level = tier.ranks.length - ri;
                if (term && !agents.length) return null;
                const info = rankInfo(rank);
                return (
                  <section key={rank} className={`hier-rank${agents.length ? "" : " is-empty"}`}>
                    <header>
                      <span className="hier-level">{ROMAN[level - 1]}</span>
                      <h4>{rank}</h4>
                      <span className="hier-pos">
                        {info.pos}° grado · {agents.length} {agents.length === 1 ? "agente" : "agenti"}
                      </span>
                    </header>
                    {agents.length ? (
                      <ul className="hier-agents">
                        {agents.map((a, i) => (
                          <AgentCard
                            key={a.id}
                            agent={a}
                            index={i}
                            online={onlineIds.has(a.id)}
                            self={a.id === profile.discordId}
                          />
                        ))}
                      </ul>
                    ) : (
                      <p className="hier-none">Nessun agente con questo grado</p>
                    )}
                  </section>
                );
              })}
            </div>
          </li>
        ))}
      </ol>

      {othersShown.length ? (
        <section className="hier-rank hier-others">
          <header>
            <h4>Altre qualifiche</h4>
            <span className="hier-pos">Qualifiche non presenti nella gerarchia</span>
          </header>
          <ul className="hier-agents">
            {othersShown.map((a, i) => (
              <AgentCard key={a.id} agent={a} index={i} online={onlineIds.has(a.id)} self={a.id === profile.discordId} />
            ))}
          </ul>
        </section>
      ) : null}

      {roster && term && hits === 0 ? (
        <p className="tb-empty">Nessun agente trovato per “{q}”.</p>
      ) : null}
    </div>
  );
}

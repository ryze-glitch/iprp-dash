"use client";

import { BASE } from "@/lib/base";
import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, Search, UsersRound } from "lucide-react";
import { NEW_HOME } from "@/lib/features";
import { isManager } from "@/lib/perm";
import { TIERS, galloneOf, rankInfo } from "@/lib/ranks";
import { initials } from "@/lib/initials";
import { fade } from "@/lib/motion";
import HierarchyLegacy from "./HierarchyLegacy";
import { useRoster } from "./hr/useHr";
import { useAgentPhoto } from "./useLiveDoc";
import { openView } from "./useView";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function Avatar({ agent, tier, online, size = "md", photo = null }) {
  return (
    <span className={`gx-avatar is-${size} tier-${tier}`} aria-hidden="true">
      {photo ? <img src={photo} alt="" /> : initials(agent.nome)}
      {online ? <i className="gx-dot" /> : null}
    </span>
  );
}

// Vertice: pochi agenti, con la foto in-game se c'è.
function TopRow({ agent, info, online, self, onOpen }) {
  const photo = useAgentPhoto(agent.id);
  const Tag = onOpen ? "button" : "div";
  return (
    <li>
      <Tag type={onOpen ? "button" : undefined} className="gx-top-row" onClick={onOpen || undefined}>
        <Avatar agent={agent} tier={info.tier} online={online} size="lg" photo={photo} />
        <span className="gx-top-text">
          <strong>{agent.nome}</strong>
          <small>
            {info.rank} · {agent.matricola || "—"}
          </small>
        </span>
        {self ? <em className="gx-you">Tu</em> : null}
        <span className="gx-roman-pill">{info.roman}</span>
      </Tag>
    </li>
  );
}

function AgentChip({ agent, tier, online, self, index, onOpen }) {
  const Tag = onOpen ? "button" : "div";
  return (
    <li style={{ "--i": Math.min(index, 12) }}>
      <Tag type={onOpen ? "button" : undefined} className={`gx-chip${self ? " is-self" : ""}`} onClick={onOpen || undefined} title={onOpen ? "Apri il fascicolo" : undefined}>
        <Avatar agent={agent} tier={tier} online={online} />
        <span className="gx-chip-text">
          <strong>{agent.nome}</strong>
          <small>{agent.matricola || "—"}</small>
        </span>
        {self ? <em className="gx-you">Tu</em> : null}
      </Tag>
    </li>
  );
}

function HierarchyV2({ profile, onlineIds }) {
  const roster = useRoster();
  const manager = isManager(profile);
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
  const tierOnline = (t) => t.ranks.reduce((n, r) => n + (byRank.get(r) || []).filter((a) => onlineIds.has(a.id)).length, 0);
  const canOpen = (a) => manager || a.id === profile.discordId;
  const open = (a) => (canOpen(a) ? () => openView("fascicolo", a.id === profile.discordId ? undefined : a.id) : null);

  // vertice: i gradi più alti occupati (fino a 5 agenti)
  const top = useMemo(() => {
    const out = [];
    for (const t of TIERS) {
      for (const rank of t.ranks) {
        for (const a of byRank.get(rank) || []) if (out.length < 5) out.push({ agent: a, info: rankInfo(rank) });
      }
    }
    return out;
  }, [byRank]);

  const tiers = TIERS.filter((t) => tierFilter === "all" || t.key === tierFilter)
    .map((t) => ({
      ...t,
      count: tierTotal(t),
      levels: t.ranks
        .map((rank, i) => ({ rank, level: t.ranks.length - i, agents: (byRank.get(rank) || []).filter(match) }))
        .filter((l) => l.agents.length || (showVacant && !term)),
    }))
    .filter((t) => t.levels.length);
  const othersShown = tierFilter === "all" ? others.filter(match) : [];
  const me = rankInfo(profile.qualifica);

  return (
    <div className="gx">
      <div className="gx-top">
        {/* ---------- organico ---------- */}
        <section className="gx-hero" aria-label="Organico">
          <div className="gx-hero-head">
            <span className="hv4-brand">
              <img src={`${BASE}/assets/stemma-polizia.png`} alt="" width={28} height={45} />
              <span>
                <strong>Organico</strong>
                <small>Polizia di Stato · IPRP XI</small>
              </span>
            </span>
            <span className="gx-live">
              <i /> {online} online ora
            </span>
          </div>
          <div className="gx-hero-total">
            <strong>{roster ? total : "…"}</strong>
            <small>operatori in servizio</small>
          </div>
          <div className="gx-hero-bar" aria-hidden="true">
            {TIERS.map((t) => {
              const n = tierTotal(t);
              return n ? <span key={t.key} className={`tier-${t.key}`} style={{ flexGrow: n }} /> : null;
            })}
          </div>
          <ul className="gx-hero-legend">
            {TIERS.map((t) => (
              <li key={t.key} className={`tier-${t.key}`}>
                <i className="rank-gem" aria-hidden="true" />
                <span>{t.name}</span>
                <b>{tierTotal(t)}</b>
              </li>
            ))}
          </ul>
          {me ? (
            <p className="gx-hero-me">
              Tu: <b>{me.rank}</b> · {me.pos}° grado su {me.total}
            </p>
          ) : null}
        </section>

        {/* ---------- vertice ---------- */}
        <section className="hv4-panel gx-summit">
          <header className="gx-panel-head">
            <div>
              <small>Catena di comando</small>
              <strong>Vertice</strong>
            </div>
            <span className="gx-head-icon" aria-hidden="true">
              <UsersRound size={18} strokeWidth={2} />
            </span>
          </header>
          {roster === null ? (
            <p className="tb-empty">Caricamento…</p>
          ) : (
            <ul className="gx-top-list">
              {top.map(({ agent, info }) => (
                <TopRow key={agent.id} agent={agent} info={info} online={onlineIds.has(agent.id)} self={agent.id === profile.discordId} onOpen={open(agent)} />
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* ---------- filtri ---------- */}
      <div className="gx-tools">
        <div className="hv4-seg gx-seg" role="tablist" aria-label="Fascia">
          <button type="button" role="tab" aria-selected={tierFilter === "all"} className={tierFilter === "all" ? "is-on" : undefined} onClick={() => setTierFilter("all")}>
            Tutti
          </button>
          {TIERS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tierFilter === t.key}
              className={tierFilter === t.key ? "is-on" : undefined}
              onClick={() => setTierFilter((f) => (f === t.key ? "all" : t.key))}
            >
              {t.name}
            </button>
          ))}
        </div>
        <label className="gx-search">
          <Search size={16} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca per nome o matricola" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label className="hx-toggle gx-toggle">
          <input type="checkbox" checked={showVacant} onChange={(e) => setShowVacant(e.target.checked)} />
          <span aria-hidden="true" />
          Gradi vacanti
        </label>
      </div>

      {/* ---------- fasce e gradi ---------- */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div className="gx-tiers" key={`${tierFilter}-${showVacant}`} {...fade}>
          {tiers.map((tier) => (
            <section key={tier.key} className={`hv4-panel gx-tier tier-${tier.key}`}>
              <header className="gx-tier-head">
                <span className="gx-tier-badge" aria-hidden="true">
                  <i className="rank-gem" />
                </span>
                <div>
                  <strong>{tier.name}</strong>
                  <small>
                    {plural(tier.count, "operatore", "operatori")} · {tierOnline(tier)} online
                  </small>
                </div>
                <span className="gx-tier-share">{total ? Math.round((100 * tier.count) / total) : 0}%</span>
              </header>
              <div className="gx-levels">
                {tier.levels.map(({ rank, level, agents }) => (
                  <div key={rank} className={`gx-level${agents.length ? "" : " is-vacant"}`}>
                    <div className="gx-level-head">
                      {galloneOf(rank) ? (
                        <img className="gx-gallone" src={galloneOf(rank)} alt="" width={64} height={5} />
                      ) : (
                        <span className="gx-roman">{ROMAN[level - 1]}</span>
                      )}
                      <h4>{rank}</h4>
                      <b>{agents.length}</b>
                    </div>
                    {agents.length ? (
                      <ul className="gx-chips">
                        {agents.map((a, i) => (
                          <AgentChip key={a.id} agent={a} tier={tier.key} index={i} online={onlineIds.has(a.id)} self={a.id === profile.discordId} onOpen={open(a)} />
                        ))}
                      </ul>
                    ) : (
                      <p className="gx-vacant">Grado vacante</p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}

          {othersShown.length ? (
            <section className="hv4-panel gx-tier">
              <header className="gx-tier-head">
                <div>
                  <strong>Altre qualifiche</strong>
                  <small>{plural(othersShown.length, "operatore", "operatori")}</small>
                </div>
              </header>
              <ul className="gx-chips">
                {othersShown.map((a, i) => (
                  <AgentChip key={a.id} agent={a} tier="age" index={i} online={onlineIds.has(a.id)} self={a.id === profile.discordId} onOpen={open(a)} />
                ))}
              </ul>
            </section>
          ) : null}

          {roster === null ? <p className="tb-empty">Caricamento organico…</p> : null}
          {roster && !tiers.length && !othersShown.length ? (
            <p className="tb-empty">{term ? `Nessun agente trovato per “${q}”.` : "Nessun agente in questa fascia."}</p>
          ) : null}
        </motion.div>
      </AnimatePresence>

      {manager ? (
        <p className="gx-foot">
          <ArrowUpRight size={13} strokeWidth={2} /> Tocca un operatore per aprirne il fascicolo.
        </p>
      ) : null}
    </div>
  );
}

export default function HierarchyView(props) {
  return NEW_HOME ? <HierarchyV2 {...props} /> : <HierarchyLegacy {...props} />;
}

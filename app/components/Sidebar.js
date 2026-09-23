import { Star } from "lucide-react";
import { agent } from "../data";

function initials(name) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img className="sidebar-crest" src="/assets/crest.svg" alt="" width={28} height={30} />
        <div>
          <div className="sidebar-brand-name">IPRP</div>
          <div className="sidebar-brand-sub">Portale federale</div>
        </div>
      </div>

      <div className="sidebar-clearance">
        <Star size={13} strokeWidth={2.2} />
        Livello autorizzazione: {agent.livello}
      </div>

      <div className="sidebar-profile">
        <div className="sidebar-avatar" aria-hidden="true">
          {initials(agent.name)}
        </div>
        <div className="sidebar-name">{agent.name}</div>
        <div className="sidebar-grado">{agent.grado}</div>

        <dl className="sidebar-meta">
          <div>
            <dt>Matricola</dt>
            <dd>{agent.matricola}</dd>
          </div>
          <div>
            <dt>Livello</dt>
            <dd>{agent.livello}</dd>
          </div>
          <div>
            <dt>ID Discord</dt>
            <dd className="mono">{agent.discordId}</dd>
          </div>
        </dl>
      </div>

      <div className="sidebar-roles">
        <div className="sidebar-roles-label">
          Ruoli Discord
          <span>{agent.ruoli.length}</span>
        </div>
        <ul>
          {agent.ruoli.map((ruolo) => (
            <li key={ruolo}>{ruolo}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}

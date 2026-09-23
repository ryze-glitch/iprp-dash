"use client";

import { LogOut, Shield } from "lucide-react";

function initials(name) {
  return name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default function Sidebar({ profile, onLogout }) {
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
        <Shield size={13} strokeWidth={2.2} />
        {profile.qualifica}
      </div>

      <div className="sidebar-profile">
        {profile.avatar ? (
          <img className="sidebar-avatar-img" src={profile.avatar} alt="" width={54} height={54} />
        ) : (
          <div className="sidebar-avatar" aria-hidden="true">
            {initials(profile.nome)}
          </div>
        )}
        <div className="sidebar-name">{profile.nome}</div>
        <div className="sidebar-grado">@{profile.username}</div>

        <dl className="sidebar-meta">
          <div>
            <dt>Matricola</dt>
            <dd>{profile.matricola}</dd>
          </div>
          <div>
            <dt>Qualifica</dt>
            <dd>{profile.qualifica}</dd>
          </div>
          <div>
            <dt>ID Discord</dt>
            <dd className="mono">{profile.discordId}</dd>
          </div>
        </dl>
      </div>

      {profile.ruoli && profile.ruoli.length > 0 ? (
        <div className="sidebar-roles">
          <div className="sidebar-roles-label">
            Ruoli Discord
            <span>{profile.ruoli.length}</span>
          </div>
          <ul>
            {profile.ruoli.map((ruolo) => (
              <li key={ruolo}>{ruolo}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <button className="sidebar-logout" onClick={onLogout}>
        <LogOut size={14} strokeWidth={2} />
        Esci
      </button>
    </aside>
  );
}

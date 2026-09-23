"use client";

import { Camera, LogOut, Shield } from "lucide-react";
import { resolveRoles } from "@/lib/discordRoles";
import { canManagePhotos } from "@/lib/ranks";
import { initials } from "@/lib/initials";
import { useAgentPhoto, useRoleMeta } from "./useLiveDoc";

function RoleChip({ role }) {
  return (
    <li
      className={`role-chip${role.known ? "" : " is-unknown"}`}
      style={role.color ? { "--role": role.color } : undefined}
      title={role.known ? role.name : `Ruolo non ancora sincronizzato (${role.id})`}
    >
      <span className="role-chip-dot" aria-hidden="true" />
      {role.icon ? <img className="role-chip-icon" src={role.icon} alt="" width={14} height={14} /> : null}
      {role.emoji ? <span className="role-chip-emoji" aria-hidden="true">{role.emoji}</span> : null}
      <span className="role-chip-name">{role.name}</span>
    </li>
  );
}

export default function Sidebar({ profile, onLogout, onManagePhotos }) {
  const photo = useAgentPhoto(profile.discordId);
  const roleMeta = useRoleMeta();
  const roles = resolveRoles(profile.roleIds ?? profile.ruoli ?? [], roleMeta);
  const canEdit = canManagePhotos(profile.qualifica);
  const portrait = photo || profile.avatar;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img className="sidebar-crest" src="/assets/crest.svg" alt="" width={28} height={30} />
        <div>
          <div className="sidebar-brand-name">IPRP</div>
          <div className="sidebar-brand-sub">Portale federale</div>
        </div>
      </div>

      <div className="sidebar-profile">
        <div className="agent-portrait">
          {portrait ? (
            <img src={portrait} alt={`Foto di ${profile.nome}`} />
          ) : (
            <span aria-hidden="true">{initials(profile.nome)}</span>
          )}
          {canEdit ? (
            <button
              className="agent-portrait-edit"
              onClick={() => onManagePhotos(profile.discordId)}
              aria-label="Cambia foto in-game"
              title="Cambia foto in-game"
            >
              <Camera size={13} strokeWidth={2} />
            </button>
          ) : null}
        </div>
        <div className="sidebar-name">{profile.nome}</div>
        <div className="sidebar-grado">
          @{profile.username} <span aria-hidden="true">|</span> {profile.matricola}
        </div>
        <div className="sidebar-clearance">
          <Shield size={12} strokeWidth={2.2} />
          {profile.qualifica}
        </div>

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

      {roles.length > 0 ? (
        <div className="sidebar-roles">
          <div className="sidebar-roles-label">
            Ruoli Discord
            <span>{roles.length}</span>
          </div>
          <ul>
            {roles.map((role) => (
              <RoleChip key={role.id} role={role} />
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

"use client";

import { Briefcase, Camera, LayoutDashboard, Lock, LogOut, Mail, Network } from "lucide-react";
import { resolveRoles } from "@/lib/discordRoles";
import { canManagePhotos, rankLabel } from "@/lib/ranks";
import { initials } from "@/lib/initials";
import { useAgentPhoto, useRoleMeta } from "./useLiveDoc";
import { RankLine } from "./Rank";
import { useHrAccess } from "./hr/useHr";
import { openView, useView } from "./useView";

function SideNav({ discordId }) {
  const view = useView();
  const { allowed: hrAllowed } = useHrAccess(discordId);
  const items = [
    { key: "home", label: "Dashboard", Icon: LayoutDashboard },
    { key: "gerarchia", label: "Gerarchia", Icon: Network },
    { key: "hr", label: "Risorse Umane", Icon: Briefcase, locked: !hrAllowed },
    { key: "posta", label: "Posta Interna", Icon: Mail, soon: true },
  ];

  return (
    <nav className="side-nav" aria-label="Sezioni">
      {items.map(({ key, label, Icon, locked, soon }) => {
        const disabled = locked || soon;
        return (
          <button
            key={key}
            type="button"
            className={`side-nav-item${view === key ? " is-active" : ""}`}
            aria-current={view === key ? "page" : undefined}
            disabled={disabled}
            onClick={() => openView(key)}
          >
            <Icon size={16} strokeWidth={1.9} />
            <span>{label}</span>
            {soon ? <em>Presto</em> : locked ? <Lock size={12} strokeWidth={2} className="side-nav-lock" /> : null}
          </button>
        );
      })}
    </nav>
  );
}

function RoleChip({ role, index }) {
  const style = { "--i": index, ...(role.color ? { "--role": role.color } : {}) };
  if (role.separator) {
    return (
      <li className="role-sep" style={style}>
        <span>{role.separator}</span>
      </li>
    );
  }
  const cls = role.known ? "role-chip" : "role-chip is-unknown";
  return (
    <li
      className={cls}
      style={style}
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
        <img
          className="sidebar-crest"
          src="/assets/stemma-polizia.png"
          alt="Stemma della Polizia di Stato"
          width={34}
          height={54}
        />
        <div>
          <div className="sidebar-brand-name">Polizia di Stato</div>
          <div className="sidebar-brand-sub">Dashboard operativa</div>
        </div>
      </div>

      <SideNav discordId={profile.discordId} />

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
        <RankLine qualifica={profile.qualifica} className="sidebar-rank" />

        <dl className="sidebar-meta">
          <div>
            <dt>Matricola</dt>
            <dd>{profile.matricola}</dd>
          </div>
          <div>
            <dt>Qualifica</dt>
            <dd>{rankLabel(profile.qualifica)}</dd>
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
            <span>{roles.filter((r) => !r.separator).length}</span>
          </div>
          <ul>
            {roles.map((role, i) => (
              <RoleChip key={role.id} role={role} index={i} />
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

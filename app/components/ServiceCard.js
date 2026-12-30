import { ICONS } from "./icons";
import { ChevronRight, Hourglass, Lock } from "lucide-react";

// Scheda di una sezione: si preme tutta. Il titolo dice cosa si fa entrando.
export default function ServiceCard({ icon, title, desc, locked, soon, beta, index = 0, onOpen }) {
  const Icon = ICONS[icon];
  const clickable = Boolean(onOpen) && !locked && !soon;
  const Tag = clickable ? "button" : "div";
  return (
    <Tag
      className={`service-card${locked || soon ? " is-locked" : ""}${clickable ? " is-clickable" : ""}`}
      style={{ "--i": index }}
      {...(clickable ? { type: "button", onClick: onOpen } : {})}
    >
      <span className="service-card-top">
        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
        {soon ? (
          <span className="service-card-lock">
            <Hourglass size={13} strokeWidth={2} aria-hidden="true" />
            In arrivo
          </span>
        ) : locked ? (
          <span className="service-card-lock">
            <Lock size={13} strokeWidth={2} aria-hidden="true" />
            Accesso riservato
          </span>
        ) : beta ? (
          <span className="beta-badge service-card-beta">Beta</span>
        ) : null}
      </span>
      <span className="service-card-text">
        <h3 className="service-card-title">{title}</h3>
        <span className="service-card-desc">{desc}</span>
      </span>
      {clickable ? <ChevronRight className="service-card-go" size={18} strokeWidth={2} aria-hidden="true" /> : null}
    </Tag>
  );
}

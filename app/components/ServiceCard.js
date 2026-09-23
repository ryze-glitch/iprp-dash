import { ICONS } from "./icons";
import { Lock, ArrowRight } from "lucide-react";

export default function ServiceCard({ icon, title, desc, locked, index = 0, onOpen }) {
  const Icon = ICONS[icon];
  const clickable = Boolean(onOpen) && !locked;
  const Tag = clickable ? "button" : "div";
  return (
    <Tag
      className={`service-card${locked ? " is-locked" : ""}${clickable ? " is-clickable" : ""}`}
      style={{ "--i": index }}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
      {...(clickable ? { type: "button", onClick: onOpen } : {})}
    >
      <div className="service-card-icon">
        <Icon size={18} strokeWidth={1.8} />
      </div>
      <h3 className="service-card-title">{title}</h3>
      <p className="service-card-desc">{desc}</p>
      {locked ? (
        <span className="service-card-lock">
          <Lock size={12} strokeWidth={2} />
          Accesso riservato
        </span>
      ) : (
        <span className="service-card-link">
          Accedi
          <ArrowRight size={13} strokeWidth={2} />
        </span>
      )}
    </Tag>
  );
}

import { ICONS } from "./icons";
import { Lock, ArrowRight, Hourglass } from "lucide-react";

// Un solo aggiornamento per frame, qualunque sia la frequenza del mouse.
function trackPointer(e) {
  const el = e.currentTarget;
  const x = e.clientX;
  const y = e.clientY;
  if (el._raf) return;
  el._raf = requestAnimationFrame(() => {
    el._raf = 0;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${x - r.left}px`);
    el.style.setProperty("--my", `${y - r.top}px`);
  });
}

export default function ServiceCard({ icon, title, desc, locked, soon, beta, index = 0, onOpen }) {
  const Icon = ICONS[icon];
  const clickable = Boolean(onOpen) && !locked && !soon;
  const Tag = clickable ? "button" : "div";
  return (
    <Tag
      className={`service-card${locked || soon ? " is-locked" : ""}${clickable ? " is-clickable" : ""}`}
      style={{ "--i": index }}
      onMouseMove={locked || soon ? undefined : trackPointer}
      {...(clickable ? { type: "button", onClick: onOpen } : {})}
    >
      <div className="service-card-icon">
        <Icon size={18} strokeWidth={1.8} />
      </div>
      {beta ? <span className="beta-badge service-card-beta">BETA</span> : null}
      <h3 className="service-card-title">{title}</h3>
      <p className="service-card-desc">{desc}</p>
      {soon ? (
        <span className="service-card-lock">
          <Hourglass size={12} strokeWidth={2} />
          In arrivo
        </span>
      ) : locked ? (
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

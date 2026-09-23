import { ICONS } from "./icons";
import { Lock, ArrowRight } from "lucide-react";

export default function ServiceCard({ icon, title, desc, locked, index = 0 }) {
  const Icon = ICONS[icon];
  return (
    <div className={`service-card${locked ? " is-locked" : ""}`} style={{ "--i": index }}>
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
    </div>
  );
}

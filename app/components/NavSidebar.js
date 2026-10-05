"use client";

import {
  BarChart3,
  BookOpenCheck,
  Briefcase,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FolderOpen,
  GraduationCap,
  Home,
  LifeBuoy,
  Mail,
  Network,
  Search,
  TrendingUp,
} from "lucide-react";
import { openView } from "./useView";

const MAIN = [
  { view: "home", label: "Home", Icon: Home },
  { view: "posta", label: "Posta Interna", Icon: Mail, count: "mail" },
  { view: "turni", label: "Turni di Servizio", Icon: CalendarDays },
  { view: "rapporti", label: "Revisione Rapporti", Icon: ClipboardCheck },
  { view: "permessi", label: "Richieste Permesso", Icon: ClipboardList },
  { view: "udienze", label: "Udienze", Icon: CalendarClock },
  { view: "formazione", label: "Formazione", Icon: GraduationCap },
  { view: "fascicolo", label: "Fascicolo Operatore", Icon: FolderOpen },
  { view: "regolamento", label: "Regolamento", Icon: BookOpenCheck },
  { view: "gerarchia", label: "Gerarchia", Icon: Network },
];

const RESERVED = [
  { view: "hr", label: "Risorse Umane", Icon: Briefcase },
  { view: "investigativa", label: "Investigativa", Icon: Search },
  { view: "promozioni", label: "Promozioni", Icon: TrendingUp },
  { view: "statistiche", label: "Statistiche", Icon: BarChart3 },
];

// Barra laterale della nuova interfaccia: marchio e sezioni. Le sezioni
// riservate compaiono solo a chi può entrarci.
export default function NavSidebar({ view, restricted, unreadMail = 0, onlineCount }) {
  const reserved = RESERVED.filter((r) => restricted[r.view] === true);

  const item = ({ view: key, label, Icon, count }) => (
    <li key={key}>
      <button
        type="button"
        className={view === key ? "is-active" : undefined}
        aria-current={view === key ? "page" : undefined}
        onClick={() => openView(key)}
      >
        <Icon size={18} strokeWidth={1.9} />
        {label}
        {count === "mail" && unreadMail ? <span className="nav-count">{unreadMail > 9 ? "9+" : unreadMail}</span> : null}
      </button>
    </li>
  );

  return (
    <aside className="nav-side">
      <div className="nav-brand">
        <img src="/assets/stemma-polizia.png" alt="Stemma della Polizia di Stato" width={30} height={48} />
        <div>
          <strong>Polizia di Stato</strong>
          <small>IPRP XI · Dashboard</small>
        </div>
      </div>
      <ul className="nav-list">
        {MAIN.map(item)}
        {reserved.length ? (
          <li className="nav-sep">
            <p>Riservate</p>
          </li>
        ) : null}
        {reserved.map(item)}
      </ul>
      <div className="nav-foot">
        <button type="button" className={view === "guida" ? "is-active" : undefined} onClick={() => openView("guida")}>
          <LifeBuoy size={16} strokeWidth={1.9} />
          Guida
        </button>
        <span className="nav-online" title="Agenti sulla dashboard in questo momento">
          <i aria-hidden="true" />
          {onlineCount} online
        </span>
      </div>
    </aside>
  );
}

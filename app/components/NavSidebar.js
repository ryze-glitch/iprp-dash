"use client";

import { BASE } from "@/lib/base";
import {
  BarChart3,
  BookOpenCheck,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Eye,
  FolderOpen,
  Gavel,
  GraduationCap,
  Home,
  Inbox,
  LifeBuoy,
  Lock,
  Mail,
  Network,
  Search,
  TrendingUp,
  PenLine,
  Download,
  Sparkles,
} from "lucide-react";
import { openView } from "./useView";
import { isComingSoon } from "@/lib/features";

const MAIN = [
  { view: "home", label: "Home", Icon: Home },
  { view: "posta", label: "Posta Interna", Icon: Mail, count: "mail" },
  { view: "turni", label: "Turni di Servizio", Icon: CalendarDays },
  { view: "rapporti", label: "Rapporto di Servizio", Icon: ClipboardCheck, beta: true },
  { view: "assistente", label: "Assistente Rapporti", Icon: PenLine, beta: true },
  { view: "pratiche", label: "Pratiche Sportello", Icon: Inbox },
  { view: "permessi", label: "Richieste Permesso", Icon: ClipboardList },
  { view: "udienze", label: "Udienze", Icon: CalendarClock },
  { view: "formazione", label: "Formazione", Icon: GraduationCap },
  { view: "scuola", label: "Scuola Allievi", Icon: GraduationCap, beta: true },
  { view: "fascicolo", label: "Fascicolo Operatore", Icon: FolderOpen },
  { view: "regolamento", label: "Regolamento", Icon: BookOpenCheck },
  { view: "gerarchia", label: "Gerarchia", Icon: Network },
  { view: "app", label: "Installa l'app", Icon: Download },
];

const RESERVED = [
  { view: "hr", label: "Risorse Umane", Icon: Briefcase, beta: true },
  { view: "richieste", label: "Richieste Gerarchia", Icon: ClipboardList, beta: true },
  { view: "prenotazioni", label: "Prenotazioni Questura", Icon: CalendarCheck, beta: true },
  { view: "arresti", label: "Verbali d'Arresto", Icon: Gavel, beta: true },
  { view: "investigativa", label: "Investigativa", Icon: Search },
  { view: "promozioni", label: "Promozioni", Icon: TrendingUp },
  { view: "statistiche", label: "Statistiche", Icon: BarChart3 },
];

// Barra laterale della nuova interfaccia: marchio e sezioni. Le sezioni
// riservate si vedono sempre, ma oscurate e con il lucchetto per chi non
// può entrarci.
export default function NavSidebar({ view, restricted, unreadMail = 0, onlineCount, onPreview = null }) {
  const item = ({ view: key, label, Icon, count, beta }, restrictedLock = false) => {
    const soon = isComingSoon(key);
    const locked = restrictedLock || soon;
    return (
    <li key={key}>
      <button
        type="button"
        className={locked ? "is-locked" : view === key ? "is-active" : undefined}
        aria-current={view === key ? "page" : undefined}
        aria-disabled={locked || undefined}
        title={soon ? "In arrivo" : locked ? "Accesso riservato" : undefined}
        onClick={() => {
          if (!locked) openView(key);
        }}
      >
        <Icon size={18} strokeWidth={1.9} />
        {label}
        {beta ? <span className="beta-badge beta-badge--nav">BETA</span> : null}
        {soon ? <span className="nav-soon">In arrivo</span> : locked ? <Lock size={13} strokeWidth={2.2} className="nav-lock" aria-label="Accesso riservato" /> : null}
        {!locked && count === "mail" && unreadMail ? <span className="nav-count">{unreadMail > 9 ? "9+" : unreadMail}</span> : null}
      </button>
    </li>
    );
  };

  return (
    <aside className="nav-side">
      <div className="nav-brand">
        <img src={`${BASE}/assets/stemma-polizia.png`} alt="Stemma della Polizia di Stato" width={30} height={48} />
        <div>
          <strong>Polizia di Stato</strong>
          <small>IPRP XI · Dashboard</small>
        </div>
      </div>
      <ul className="nav-list">
        {MAIN.filter((m) => !isComingSoon(m.view)).map((m) => item(m))}
        <li className="nav-sep">
          <p>Riservate</p>
        </li>
        {RESERVED.filter((r) => !isComingSoon(r.view)).map((r) => item(r, restricted[r.view] !== true))}
        {onPreview ? (
          <li>
            <button type="button" onClick={onPreview}>
              <Eye size={18} strokeWidth={1.9} />
              Account di prova
            </button>
          </li>
        ) : null}
      </ul>
      <div className="nav-foot">
        {isComingSoon("guida") ? null : (
          <button type="button" className={view === "guida" ? "is-active" : undefined} onClick={() => openView("guida")}>
            <LifeBuoy size={16} strokeWidth={1.9} />
            Guida
          </button>
        )}
        <span className="nav-online" title="Agenti sulla dashboard in questo momento">
          <i aria-hidden="true" />
          {onlineCount} online
        </span>
      </div>
    </aside>
  );
}

"use client";

import { BASE } from "@/lib/base";
import InstallApp from "./InstallApp";
import RememberCheck from "./RememberCheck";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  Lock,
  Mail,
  Network,
  ShieldCheck,
} from "lucide-react";
import { NEW_HOME } from "@/lib/features";
import { pageSwap } from "@/lib/motion";
import { authorizeUrl } from "@/lib/discordAuth";
import { DiscordIcon } from "./icons";
import LoginG from "./LoginG";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Il tuo account Discord non è collegato a nessuna matricola.",
  error: "Errore durante l'accesso con Discord. Riprova.",
};

const MODULES = [
  { Icon: Mail, label: "Posta Interna" },
  { Icon: CalendarDays, label: "Turni" },
  { Icon: ClipboardCheck, label: "Rapporti" },
  { Icon: ClipboardList, label: "Permessi" },
  { Icon: CalendarClock, label: "Udienze" },
  { Icon: GraduationCap, label: "Formazione" },
  { Icon: BookOpenCheck, label: "Regolamento" },
  { Icon: Network, label: "Gerarchia" },
];

const STEPS = [
  { Icon: DiscordIcon, title: "Autorizza su Discord", text: "Con l'account del server IPRP XI" },
  { Icon: BadgeCheck, title: "Verifica della matricola", text: "Controllo nel roster del personale" },
  { Icon: LayoutDashboard, title: "Apertura della dashboard", text: "Sezioni in base a grado e ruoli" },
];

function Steps({ active = -1 }) {
  return (
    <ol className="lg2-steps">
      {STEPS.map(({ Icon, title, text }, i) => (
        <li key={title} className={i < active ? "is-done" : i === active ? "is-active" : undefined}>
          <span className="lg2-step-icon">
            <Icon size={18} strokeWidth={1.9} />
          </span>
          <span className="lg2-step-text">
            <strong>{title}</strong>
            <small>{text}</small>
          </span>
          <b className="lg2-step-n">{i + 1}</b>
        </li>
      ))}
    </ol>
  );
}

// Accesso della nuova interfaccia: tessera blu come in home e pannello
// scuro con il pulsante Discord. Da telefono tutto in colonna.
function LoginV2({ reason, signingIn }) {
  const message = reason && REASONS[reason];

  return (
    <div className="lg2">
      <div className="lg2-bg" aria-hidden="true" />

      <section className="lg2-card" aria-label="Polizia di Stato · IPRP XI">
        <div className="lg2-card-top">
          <span className="lg2-brand">
            <img src={`${BASE}/assets/stemma-polizia.png`} alt="Stemma della Polizia di Stato" width={40} height={64} />
            <span>
              <strong>Polizia di Stato</strong>
              <small>IPRP XI · Questura</small>
            </span>
          </span>
          <span className="lg2-chip">
            <ShieldCheck size={13} strokeWidth={2.2} />
            Area riservata
          </span>
        </div>

        <div className="lg2-card-mid">
          <h1>
            Dashboard
            <br />
            Operativa
          </h1>
          <p>Turni, rapporti, posta interna, udienze, formazione e regolamenti in un unico posto.</p>
        </div>

        <ul className="lg2-modules">
          {MODULES.map(({ Icon, label }, i) => (
            <li key={label} style={{ "--i": i }}>
              <Icon size={14} strokeWidth={2} />
              {label}
            </li>
          ))}
        </ul>

        <div className="lg2-card-bottom">
          <span>
            <small>Server di gioco di ruolo</small>
            <strong>Non affiliato alla Polizia di Stato reale</strong>
          </span>
          <span className="lg2-mask" aria-hidden="true">
            PDS-••••
          </span>
        </div>
      </section>

      <section className="lg2-panel">
        <AnimatePresence mode="wait" initial={false}>
          {signingIn ? (
            <motion.div key="verify" className="lg2-form" role="status" aria-live="polite" {...pageSwap}>
              <span className="lg2-spinner" aria-hidden="true" />
              <h2>Verifica in corso…</h2>
              <p className="lg2-text">Controllo della tua matricola nel roster del personale.</p>
              <Steps active={1} />
            </motion.div>
          ) : (
            <motion.div key="form" className="lg2-form" {...pageSwap}>
              <span className="lg2-kicker">
                <Lock size={12} strokeWidth={2.4} />
                Accesso riservato
              </span>
              <h2>Accedi alla dashboard</h2>
              <p className="lg2-text">Per il personale in servizio della Polizia di Stato di IPRP XI con matricola attiva.</p>
              {message ? <p className="auth-error">{message}</p> : null}
              <RememberCheck />
              <a className="lg2-discord" href={authorizeUrl()}>
                <span className="lg2-discord-icon">
                  <DiscordIcon size={20} />
                </span>
                Accedi con Discord
                <ArrowRight size={18} strokeWidth={2.2} className="lg2-discord-arrow" />
              </a>
              <Steps />
            </motion.div>
          )}
        </AnimatePresence>
        <InstallApp className="install-app-login" />
        <p className="lg2-foot">Problemi di accesso? Contatta un superiore sul server Discord di IPRP XI.</p>
        <p className="lg2-foot">
          Dashboard di una community di gioco di ruolo, non affiliata alla Polizia di Stato né al Ministero dell&apos;Interno.
          Accesso solo con Discord: nessuna password richiesta.
        </p>
      </section>
    </div>
  );
}

export default function LoginScreen(props) {
  return NEW_HOME ? <LoginV2 {...props} /> : <LoginG {...props} />;
}

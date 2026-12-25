"use client";

// Accesso della vecchia interfaccia (NEW_HOME = false in lib/features.js).

import { BASE } from "@/lib/base";
import InstallApp from "./InstallApp";
import RememberCheck from "./RememberCheck";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  GraduationCap,
  Lock,
  Mail,
  Network,
  ShieldCheck,
} from "lucide-react";
import { pageSwap } from "@/lib/motion";
import { DiscordIcon } from "./icons";
import { authorizeUrl } from "@/lib/discordAuth";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Il tuo account Discord non è collegato a nessuna matricola.",
  error: "Errore durante l'accesso con Discord. Riprova.",
};

const MODULES = [
  { Icon: Mail, label: "Posta Interna" },
  { Icon: CalendarDays, label: "Turni di Servizio" },
  { Icon: ClipboardList, label: "Richieste Permesso" },
  { Icon: ClipboardCheck, label: "Rapporto di Servizio" },
  { Icon: CalendarClock, label: "Udienze" },
  { Icon: GraduationCap, label: "Formazione" },
  { Icon: BookOpenCheck, label: "Regolamento" },
  { Icon: Network, label: "Gerarchia" },
];

const STEPS = ["Autorizza l'accesso su Discord", "Verifica della matricola", "Apertura della dashboard"];

export default function LoginLegacy({ reason, signingIn }) {
  const message = reason && REASONS[reason];

  return (
    <div className="login">
      <div className="login-glow" aria-hidden="true" />
      <div className="login-scan" aria-hidden="true" />

      <section className="login-hero">
        <div className="login-crest">
          <span className="login-crest-ring" aria-hidden="true" />
          <span className="login-crest-ring is-delayed" aria-hidden="true" />
          <img src={`${BASE}/assets/iprp-logo.svg`} alt="IPRP XI" width={56} height={70} />
        </div>
        <div className="login-ministry">
          <strong>Server di gioco di ruolo</strong>
          <span>Community di gioco, non un ente reale</span>
        </div>
        <p className="auth-kicker">IPRP XI · Gioco di ruolo</p>
        <h1 className="login-title">
          Dashboard <span>Operativa</span>
        </h1>
        <p className="login-lead">
          Il centro di lavoro di IPRP XI: turni, rapporti, posta interna, udienze,
          formazione e regolamenti in un unico posto. Le funzioni si sbloccano in base al grado.
        </p>
        <ul className="login-modules">
          {MODULES.map(({ Icon, label }, i) => (
            <li key={label} style={{ "--i": i }}>
              <Icon size={15} strokeWidth={1.9} />
              {label}
            </li>
          ))}
        </ul>
        <InstallApp className="install-app-login" />
        <p className="login-trust">
          <ShieldCheck size={14} strokeWidth={2} />
          Accesso con Discord e verifica della matricola nel roster del personale.
        </p>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <AnimatePresence mode="wait" initial={false}>
          {signingIn ? (
            <motion.div key="verify" className="login-verify" role="status" aria-live="polite" {...pageSwap}>
              <span className="login-spinner" aria-hidden="true" />
              <h2>Verifica in corso…</h2>
              <ol className="login-steps">
                {STEPS.map((s, i) => (
                  <li key={s} className={i === 0 ? "is-done" : i === 1 ? "is-active" : ""}>
                    <span>{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </motion.div>
          ) : (
            <motion.div key="form" className="login-form" {...pageSwap}>
              <p className="login-card-kicker">
                <Lock size={12} strokeWidth={2.2} />
                Accesso riservato
              </p>
              <h2>Accedi alla dashboard</h2>
              <p className="login-card-text">
                Riservato al personale in servizio di IPRP XI con matricola attiva.
              </p>
              {message ? <p className="auth-error">{message}</p> : null}
              <RememberCheck />
              <a className="login-discord" href={authorizeUrl()}>
                <DiscordIcon size={20} />
                Accedi con Discord
                <ArrowRight size={16} strokeWidth={2} className="login-discord-arrow" />
              </a>
              <ol className="login-steps">
                {STEPS.map((s, i) => (
                  <li key={s}>
                    <span>{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
        <p className="login-foot">
          Problemi di accesso? Contatta un superiore sul server Discord di IPRP XI.
        </p>
        <p className="login-foot login-disclaimer">
          Dashboard di una community di gioco di ruolo (IPRP). Non è un sito ufficiale e non è affiliata alla Polizia di
          Stato né al Ministero dell&apos;Interno. L&apos;accesso avviene solo con Discord: non ti verrà mai chiesta
          nessuna password.
        </p>
      </section>
    </div>
  );
}

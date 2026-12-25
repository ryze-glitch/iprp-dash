"use client";

import { BASE } from "@/lib/base";
import { useEffect, useRef } from "react";
import InstallApp from "./InstallApp";
import RememberCheck from "./RememberCheck";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CalendarDays, ClipboardCheck, Lock, Mail, ShieldCheck } from "lucide-react";
import { pageSwap } from "@/lib/motion";
import { APP_VERSION } from "@/lib/features";
import { DiscordIcon } from "./icons";
import { authorizeUrl } from "@/lib/discordAuth";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Il tuo account Discord non è collegato a nessuna matricola.",
  error: "Errore durante l'accesso con Discord. Riprova.",
};

const STEPS = ["Autorizza su Discord", "Verifica della matricola", "Apertura della dashboard"];
const FEATURES = [
  { Icon: CalendarDays, title: "Turni di Servizio", text: "Calendario settimanale e prenotazione del tuo posto." },
  { Icon: ClipboardCheck, title: "Rapporti", text: "Compilazione guidata con assistente automatico e revisione." },
  { Icon: Mail, title: "Posta Interna", text: "Messaggi tra il personale e circolari della dirigenza." },
];

// Accesso in stile Next.js: nero profondo, griglia sfumata, bordo a gradiente e
// un faro che segue il mouse.
export default function LoginN({ reason, signingIn }) {
  const root = useRef(null);
  const message = reason && REASONS[reason];

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    let raf = 0;
    const move = (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        el.style.setProperty("--mx", `${e.clientX}px`);
        el.style.setProperty("--my", `${e.clientY}px`);
      });
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="lgn" ref={root}>
      <div className="lgn-grid" aria-hidden="true" />
      <div className="lgn-spot" aria-hidden="true" />
      <div className="lgn-aurora" aria-hidden="true" />

      <header className="lgn-nav">
        <span className="lgn-nav-brand">
          <img src={`${BASE}/assets/stemma-polizia.png`} alt="" width={20} height={32} />
          IPRP XI
        </span>
        <span className="lgn-nav-ver">{APP_VERSION}</span>
      </header>

      <main className="lgn-main">
        <div className="lgn-crest">
          <span className="lgn-crest-ring" aria-hidden="true" />
          <img src={`${BASE}/assets/stemma-polizia.png`} alt="Stemma della Polizia di Stato" width={64} height={102} />
        </div>

        <span className="lgn-pill">
          <i aria-hidden="true" />
          Dashboard operativa · community di gioco di ruolo
        </span>
        <h1 className="lgn-title">
          Il servizio,
          <br />
          <span>a portata di accesso.</span>
        </h1>
        <p className="lgn-lead">Turni, rapporti, posta interna, udienze e regolamenti in un unico posto. Le funzioni si sbloccano in base al grado.</p>

        <div className="lgn-card">
          <AnimatePresence mode="wait" initial={false}>
            {signingIn ? (
              <motion.div key="verify" className="lgn-verify" role="status" aria-live="polite" {...pageSwap}>
                <span className="login-spinner" aria-hidden="true" />
                <strong>Verifica in corso…</strong>
                <small>Controllo della tua matricola nel roster del personale.</small>
              </motion.div>
            ) : (
              <motion.div key="form" className="lgn-form" {...pageSwap}>
                <span className="lgn-kicker">
                  <Lock size={12} strokeWidth={2.4} />
                  Accesso riservato
                </span>
                {message ? <p className="auth-error">{message}</p> : null}
                <RememberCheck />
                <a className="lgn-btn" href={authorizeUrl()}>
                  <DiscordIcon size={20} />
                  Continua con Discord
                  <ArrowRight size={16} strokeWidth={2.2} />
                </a>
                <ol className="lgn-steps">
                  {STEPS.map((s, i) => (
                    <li key={s}>
                      <b>{i + 1}</b>
                      {s}
                    </li>
                  ))}
                </ol>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <InstallApp className="install-app-login" />

        <ul className="lgn-features">
          {FEATURES.map(({ Icon, title, text }) => (
            <li key={title}>
              <span>
                <Icon size={16} strokeWidth={1.9} />
              </span>
              <strong>{title}</strong>
              <small>{text}</small>
            </li>
          ))}
        </ul>
      </main>

      <footer className="lgn-foot">
        <p>
          <ShieldCheck size={13} strokeWidth={2} /> Accesso con Discord e verifica della matricola nel roster del personale.
        </p>
        <p>Problemi di accesso? Contatta un superiore sul server Discord di IPRP XI.</p>
        <p>
          Dashboard di una community di gioco di ruolo (IPRP). Non è un sito ufficiale e non è affiliata alla Polizia di Stato né al
          Ministero dell&apos;Interno. L&apos;accesso avviene solo con Discord: non ti verrà mai chiesta nessuna password.
        </p>
      </footer>
    </div>
  );
}

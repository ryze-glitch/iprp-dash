"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Lock, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { pageSwap } from "@/lib/motion";
import { DiscordIcon } from "./icons";
import { authorizeUrl } from "@/lib/discordAuth";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Il tuo account Discord non è collegato a nessuna matricola.",
  error: "Errore durante l'accesso con Discord. Riprova.",
};

const FEATURES = [
  {
    Icon: ShieldCheck,
    title: "Accesso verificato",
    text: "Entri con Discord, noi controlliamo la tua matricola.",
  },
  {
    Icon: RefreshCw,
    title: "Sempre aggiornato",
    text: "Grado, ruoli e foto si aggiornano in tempo reale.",
  },
  {
    Icon: Users,
    title: "Chi è in servizio",
    text: "Vedi subito quali agenti sono sulla dashboard.",
  },
];

const STEPS = ["Autorizza l'accesso su Discord", "Verifica della matricola", "Apertura del fascicolo"];

export default function LoginScreen({ reason, signingIn }) {
  const message = reason && REASONS[reason];

  return (
    <div className="login">
      <div className="login-glow" aria-hidden="true" />
      <div className="login-scan" aria-hidden="true" />

      <section className="login-hero">
        <div className="login-crest">
          <span className="login-crest-ring" aria-hidden="true" />
          <span className="login-crest-ring is-delayed" aria-hidden="true" />
          <img src="/assets/stemma-polizia.png" alt="Stemma della Polizia di Stato" width={48} height={76} />
        </div>
        <p className="auth-kicker">IPRP — Portale federale</p>
        <h1 className="login-title">
          Fascicolo <span>Agente</span>
        </h1>
        <p className="login-lead">
          Il portale interno della Polizia di Stato: registri, servizi di reparto e il
          tuo fascicolo personale, con le funzioni sbloccate in base al grado.
        </p>
        <ul className="login-features">
          {FEATURES.map(({ Icon, title, text }, i) => (
            <li key={title} style={{ "--i": i }}>
              <span className="login-feature-icon">
                <Icon size={16} strokeWidth={1.9} />
              </span>
              <div>
                <strong>{title}</strong>
                <span>{text}</span>
              </div>
            </li>
          ))}
        </ul>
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
              <h2>Accedi al portale</h2>
              <p className="login-card-text">
                Solo per agenti in servizio con matricola attiva nel roster IPRP.
              </p>
              {message ? <p className="auth-error">{message}</p> : null}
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
          Problemi di accesso? Contatta un superiore sul server Discord IPRP.
        </p>
      </section>
    </div>
  );
}

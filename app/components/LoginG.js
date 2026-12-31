"use client";

import { BASE } from "@/lib/base";
import InstallApp from "./InstallApp";
import RememberCheck from "./RememberCheck";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpenCheck, ClipboardCheck, FilePen, Lock, Network } from "lucide-react";
import { pageSwap } from "@/lib/motion";
import { DiscordIcon } from "./icons";
import { authorizeUrl } from "@/lib/discordAuth";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Il tuo account Discord non è collegato a nessuna matricola.",
  error: "Errore durante l'accesso con Discord. Riprova.",
};

const STEPS = ["Autorizza l'accesso su Discord", "Verifica della matricola", "Apertura della dashboard"];
const MENU = ["Home", "Posta Interna", "Turni di Servizio", "Rapporto di Servizio", "Udienze", "Formazione", "Regolamento"];
const CARDS = [
  [ClipboardCheck, "Consulta i rapporti", "Inviati, in revisione ed esiti"],
  [FilePen, "Scrivi un rapporto", "Passo passo"],
  [Network, "Consulta la gerarchia", "Organico per grado"],
  [BookOpenCheck, "Leggi il regolamento", "Articolo per articolo"],
];

// Anteprima decorativa della dashboard (non interattiva).
function Anteprima() {
  return (
    <div className="lgg-prev" aria-hidden="true">
      <div className="lgg-prev-bar">
        <i />
        <i />
        <i />
        <span>{BASE ? `polizia-iprp.com${BASE}` : "dash.polizia-iprp.com"}</span>
      </div>
      <div className="lgg-prev-body">
        <div className="lgg-prev-side">
          <b>IPRP XI</b>
          {MENU.map((m, i) => (
            <u key={m} className={i === 0 ? "is-on" : undefined}>
              {m}
            </u>
          ))}
        </div>
        <div className="lgg-prev-main">
          <div className="lgg-prev-title">
            Panoramica
          </div>
          <div className="lgg-prev-kpi">
            {[["67", "Agenti in organico"], ["12", "Online ora"]].map(([n, l]) => (
              <div key={l}>
                <b>{n}</b>
                <small>{l}</small>
              </div>
            ))}
          </div>
          <div className="lgg-prev-grid">
            {CARDS.map(([Icona, t, d]) => (
              <div key={t}>
                <i>
                  <Icona size={14} strokeWidth={2} />
                </i>
                <b>{t}</b>
                <small>{d}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginG({ reason, signingIn }) {
  const message = reason && REASONS[reason];

  return (
    <div className="lgg">
      <div className="lgg-glow" aria-hidden="true" />
      <div className="lgg-wrap">
        <section className="lgg-left">
          <div className="lgg-brand">
            <img src={`${BASE}/assets/stemma-polizia.png`} alt="Stemma della Polizia di Stato" width={44} height={70} />
            <div>
              <strong>Polizia di Stato · IPRP XI</strong>
              <small>Community di gioco di ruolo · non un ente reale</small>
            </div>
          </div>

          <div className="lgg-card">
            <AnimatePresence mode="wait" initial={false}>
              {signingIn ? (
                <motion.div key="verify" className="lgg-verify" role="status" aria-live="polite" {...pageSwap}>
                  <span className="login-spinner" aria-hidden="true" />
                  <h2>Verifica in corso…</h2>
                  <p className="lgg-text">Controllo della tua matricola nel roster del personale.</p>
                </motion.div>
              ) : (
                <motion.div key="form" {...pageSwap}>
                  <span className="lgg-tag">
                    <Lock size={12} strokeWidth={2.4} />
                    Accesso riservato
                  </span>
                  <h1>Accedi alla dashboard</h1>
                  <p className="lgg-text">Riservato al personale in servizio di IPRP XI con matricola attiva.</p>
                  {message ? <p className="auth-error">{message}</p> : null}
                  <RememberCheck />
                  <a className="lgg-discord" href={authorizeUrl()}>
                    <DiscordIcon size={22} />
                    Accedi con Discord
                    <ArrowRight size={17} strokeWidth={2.2} />
                  </a>
                  <ol className="lgg-steps">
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
          <p className="lgg-foot">Problemi di accesso? Contatta un superiore sul server Discord di IPRP XI.</p>
          <p className="lgg-foot">
            Dashboard di una community di gioco di ruolo (IPRP). Non è un sito ufficiale e non è affiliata alla Polizia di Stato né al
            Ministero dell&apos;Interno. L&apos;accesso avviene solo con Discord: non ti verrà mai chiesta nessuna password.
          </p>
        </section>

        <div className="lgg-right">
          <Anteprima />
        </div>
      </div>
    </div>
  );
}

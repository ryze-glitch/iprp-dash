"use client";

import { isComingSoon } from "@/lib/features";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, X } from "lucide-react";
import { Dialog } from "../../ui/Kit";
import { openView } from "../../useView";
import { stepSwap } from "@/lib/motion";
import { TOUR_STEPS } from "./guideContent";
import { GuideIcon } from "./guideIcons";

export const OPEN_TOUR = "iprp:tour";
const seenKey = (id) => `iprp_tour_seen_${id}`;

// Tour di benvenuto: si apre da solo al primo accesso (per agente, nel
// browser) e si riapre dalla Guida o dal menu dell'avatar.
export default function WelcomeTour({ profile }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let seen = true;
    try {
      seen = localStorage.getItem(seenKey(profile.discordId)) === "1";
    } catch {
      /* archiviazione non disponibile: niente tour automatico */
    }
    let t;
    if (!seen && !profile.ospite) t = setTimeout(() => setOpen(true), 900);
    const onOpen = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_TOUR, onOpen);
    return () => {
      clearTimeout(t);
      window.removeEventListener(OPEN_TOUR, onOpen);
    };
  }, [profile.discordId, profile.ospite]);

  function close() {
    setOpen(false);
    try {
      localStorage.setItem(seenKey(profile.discordId), "1");
    } catch {
      /* ignora */
    }
  }

  const s = TOUR_STEPS[step];
  const last = step === TOUR_STEPS.length - 1;

  return (
    <AnimatePresence>
      {open ? (
        <Dialog title="Guida introduttiva" kicker={`Passo ${step + 1} di ${TOUR_STEPS.length}`} onClose={close}>
          <div className="tour">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} className="tour-step" {...stepSwap}>
                <span className="tour-icon">
                  <GuideIcon name={s.icon} size={26} strokeWidth={1.7} />
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </motion.div>
            </AnimatePresence>
            <div className="tour-dots" aria-hidden="true">
              {TOUR_STEPS.map((_, i) => (
                <button key={i} type="button" tabIndex={-1} className={i === step ? "is-active" : ""} onClick={() => setStep(i)} />
              ))}
            </div>
            <div className="tour-actions">
              {step > 0 ? (
                <button type="button" className="btn-ghost" onClick={() => setStep(step - 1)}>
                  <ArrowLeft size={14} strokeWidth={2} />
                  Indietro
                </button>
              ) : (
                <button type="button" className="btn-ghost" onClick={close}>
                  <X size={14} strokeWidth={2} />
                  Salta
                </button>
              )}
              {last ? (
                <>
                  {isComingSoon("guida") ? null : (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        close();
                        openView("guida");
                      }}
                    >
                      <BookOpen size={14} strokeWidth={2} />
                      Guida completa
                    </button>
                  )}
                  <button type="button" className="btn-accent" onClick={close}>
                    Inizia
                  </button>
                </>
              ) : (
                <button type="button" className="btn-accent" onClick={() => setStep(step + 1)}>
                  Avanti
                  <ArrowRight size={14} strokeWidth={2} />
                </button>
              )}
            </div>
          </div>
        </Dialog>
      ) : null}
    </AnimatePresence>
  );
}

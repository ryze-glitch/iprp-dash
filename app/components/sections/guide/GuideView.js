"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, Lock, PlayCircle } from "lucide-react";
import { HR_OWNER_ID } from "@/lib/hr";
import { isManager } from "@/lib/perm";
import { openView } from "../../useView";
import { useAccess } from "../../hr/useHr";
import { GUIDE_FAQ, GUIDE_SECTIONS, GUIDE_TIPS } from "./guideContent";
import { OPEN_TOUR } from "./WelcomeTour";
import { GuideIcon } from "./guideIcons";

const Icon = GuideIcon;

const WHO_LABEL = { manager: "Dirigenza", owner: "Responsabile", access: "Su abilitazione" };

export default function GuideView({ profile }) {
  const manager = isManager(profile);
  const owner = profile.discordId === HR_OWNER_ID;
  const { allowed: hrAllowed } = useAccess("hrAccess", profile.discordId);
  const { allowed: invAllowed } = useAccess("invAccess", profile.discordId);
  const [open, setOpen] = useState(null);
  const [faq, setFaq] = useState(null);

  const canOpen = (s) =>
    s.who === "all" ||
    (s.who === "manager" && manager) ||
    (s.who === "owner" && owner) ||
    (s.who === "access" && (s.view === "hr" ? hrAllowed : invAllowed));

  return (
    <div className="section guide">
      <div className="guide-hero">
        <div>
          <h2>Come funziona la dashboard</h2>
          <p>
            Ogni sezione in breve: cosa puoi fare tu e cosa può fare in più la dirigenza. Le sezioni riservate sono segnate con il
            lucchetto.
          </p>
        </div>
        <button type="button" className="btn-accent" onClick={() => window.dispatchEvent(new Event(OPEN_TOUR))}>
          <PlayCircle size={15} strokeWidth={2} />
          Rivedi il tour
        </button>
      </div>

      <div className="guide-tips">
        {GUIDE_TIPS.map((t) => (
          <div key={t.title} className="guide-tip">
            <span className="guide-tip-icon">
              <Icon name={t.icon} size={16} strokeWidth={1.9} />
            </span>
            <div>
              <strong>{t.title}</strong>
              <p>{t.text}</p>
            </div>
          </div>
        ))}
      </div>

      <h3 className="list-title">Le sezioni</h3>
      <ul className="guide-list">
        {GUIDE_SECTIONS.map((s) => {
          const allowed = canOpen(s);
          const isOpen = open === s.view;
          return (
            <li key={s.view} className={`guide-item${isOpen ? " is-open" : ""}`}>
              <button type="button" className="guide-item-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.view)}>
                <span className="guide-item-icon">
                  <Icon name={s.icon} size={17} strokeWidth={1.8} />
                </span>
                <span className="guide-item-title">
                  <strong>{s.title}</strong>
                  <small>{s.intro}</small>
                </span>
                {s.who !== "all" ? (
                  <span className={`badge ${allowed ? "is-ok" : "is-muted"}`}>
                    {allowed ? null : <Lock size={10} strokeWidth={2.4} />}
                    {WHO_LABEL[s.who]}
                  </span>
                ) : null}
                <ChevronDown size={16} strokeWidth={2} className="guide-chevron" />
              </button>
              <AnimatePresence initial={false}>
                {isOpen ? (
                  <motion.div
                    className="guide-item-body"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  >
                    <div className="guide-cols">
                      <div>
                        <p className="guide-col-title">{s.who === "all" ? "Tutti possono" : "Cosa si fa"}</p>
                        <ul>
                          {s.all.map((x) => (
                            <li key={x}>{x}</li>
                          ))}
                        </ul>
                      </div>
                      {s.manager.length ? (
                        <div>
                          <p className="guide-col-title is-manager">In più la dirigenza</p>
                          <ul>
                            {s.manager.map((x) => (
                              <li key={x}>{x}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                    </div>
                    {allowed ? (
                      <button type="button" className="link-btn" onClick={() => openView(s.view)}>
                        Apri {s.title}
                        <ArrowRight size={13} strokeWidth={2} />
                      </button>
                    ) : (
                      <p className="hr-hint">
                        <Lock size={12} strokeWidth={2} /> Non hai accesso a questa sezione.
                      </p>
                    )}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>

      <h3 className="list-title">Domande frequenti</h3>
      <ul className="guide-list">
        {GUIDE_FAQ.map((f, i) => {
          const isOpen = faq === i;
          return (
            <li key={f.q} className={`guide-item${isOpen ? " is-open" : ""}`}>
              <button type="button" className="guide-item-head is-faq" aria-expanded={isOpen} onClick={() => setFaq(isOpen ? null : i)}>
                <span className="guide-item-title">
                  <strong>{f.q}</strong>
                </span>
                <ChevronDown size={16} strokeWidth={2} className="guide-chevron" />
              </button>
              <AnimatePresence initial={false}>
                {isOpen ? (
                  <motion.div
                    className="guide-item-body"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
                  >
                    <p className="guide-answer">{f.a}</p>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

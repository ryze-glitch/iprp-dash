"use client";

import { motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { fade, popUp } from "@/lib/motion";

export function Badge({ tone = "info", children }) {
  return <span className={`badge is-${tone}`}>{children}</span>;
}

export function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="empty-state">
      {Icon ? <Icon size={26} strokeWidth={1.6} /> : null}
      <strong>{title}</strong>
      {text ? <p>{text}</p> : null}
      {children}
    </div>
  );
}

// Finestra modale animata: da montare dentro <AnimatePresence>.
export function Dialog({ title, kicker, onClose, children, wide = false, xwide = false }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.classList.add("has-modal");
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.classList.remove("has-modal");
    };
  }, [onClose]);

  // portale su <body>: nessun contenitore animato può spostare la finestra
  return createPortal(
    <motion.div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()} {...fade}>
      <motion.div className={`modal${wide ? " is-wide" : ""}${xwide ? " is-xwide" : ""}${xwide === "m" ? " is-xwide-m" : ""}`} role="dialog" aria-modal="true" aria-label={title} {...popUp}>
        <div className="modal-head">
          <div>
            {kicker ? <p className="topbar-kicker">{kicker}</p> : null}
            <h2>{title}</h2>
          </div>
          <button type="button" className="tb-btn" onClick={onClose} aria-label="Chiudi">
            <X size={16} strokeWidth={1.9} />
          </button>
        </div>
        {children}
      </motion.div>
    </motion.div>,
    document.body
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small className="hr-hint">{hint}</small> : null}
    </label>
  );
}

export function Status({ status }) {
  if (!status) return null;
  return <p className={`hr-status is-${status.kind}`}>{status.text}</p>;
}

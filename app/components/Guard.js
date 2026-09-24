"use client";

import { useEffect } from "react";

// Deterrenti contro la copia "facile" della dashboard: niente menu del tasto
// destro, niente scorciatoie per strumenti sviluppatore / sorgente /
// salvataggio pagina, niente trascinamento delle immagini. Non fermano chi
// sa cosa fa (il browser deve comunque scaricare il codice per eseguirlo):
// la protezione vera dei dati resta nelle regole di Firestore.
const EDITABLE = "input, textarea, select, [contenteditable='true']";

function blockedCombo(e) {
  const k = e.key?.toLowerCase();
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === "F12") return true;
  if (mod && (e.shiftKey || e.altKey) && ["i", "j", "c", "k"].includes(k)) return true;
  if (mod && (k === "u" || k === "s")) return true;
  if (e.metaKey && e.altKey && k === "u") return true;
  return false;
}

export default function Guard() {
  useEffect(() => {
    const onKey = (e) => {
      if (blockedCombo(e)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const onMenu = (e) => {
      if (!e.target.closest?.(EDITABLE)) e.preventDefault();
    };
    const onDrag = (e) => {
      if (e.target.tagName === "IMG") e.preventDefault();
    };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("contextmenu", onMenu);
    document.addEventListener("dragstart", onDrag);

    // Avviso per chi apre comunque la console (e contro chi chiede di
    // incollarci codice "per avere privilegi").
    console.log("%cFermati!", "color:#e0625c;font-size:42px;font-weight:800;font-family:sans-serif");
    console.log(
      "%cQuesta console è riservata agli sviluppatori della dashboard IPRP. Se qualcuno ti ha chiesto di incollare qui del codice, è un tentativo di rubare il tuo accesso. Ogni accesso ai dati è registrato.",
      "font-size:14px;font-family:sans-serif"
    );

    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.removeEventListener("contextmenu", onMenu);
      document.removeEventListener("dragstart", onDrag);
    };
  }, []);

  return null;
}

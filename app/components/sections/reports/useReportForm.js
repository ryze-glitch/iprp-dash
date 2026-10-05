"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";

// Collegamento al MODULO RAPPORTO DI SERVIZIO: app web dello script del
// modulo (apps-script/ModuloRapporti.gs), separata dal foglio del personale.
export function useReportForm() {
  const [config, setConfig] = useState(null);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "reportConfig", "main"),
        (snap) => setConfig(snap.exists() ? snap.data() : {}),
        () => setConfig({})
      ),
    []
  );
  return config;
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { callSheet } from "../promotions/useSheet";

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

// Risposte del modulo (la dirigenza le riceve tutte, gli altri le proprie).
// Una sola lettura condivisa tra le viste, rinfrescata ogni minuto.
const cache = { key: "", at: 0, data: null, pending: null };

export function useFormReports(profile) {
  const config = useReportForm();
  const url = config?.webAppUrl || "";
  const [state, setState] = useState({ rows: null, total: 0, error: null, loading: false });

  const load = useCallback(
    async (force = false) => {
      if (!url || !profile.accessToken) return;
      const key = `${url}|${profile.discordId}`;
      if (!force && cache.key === key && cache.data && Date.now() - cache.at < 60000) {
        setState({ ...cache.data, error: null, loading: false });
        return;
      }
      setState((s) => ({ ...s, loading: true }));
      if (force || cache.key !== key || !cache.pending) {
        cache.key = key;
        cache.pending = callSheet(url, profile.accessToken, { action: "risposteRapporti" });
      }
      const res = await cache.pending;
      cache.pending = null;
      if (res.ok) {
        cache.data = { rows: res.rows, total: res.total };
        cache.at = Date.now();
        setState({ rows: res.rows, total: res.total, error: null, loading: false });
      } else {
        setState((s) => ({ ...s, error: res.error || "network", loading: false }));
      }
    },
    [url, profile.accessToken, profile.discordId]
  );

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, configured: config === null ? null : Boolean(url), url, reload: () => load(true) };
}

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

// Tutte le risposte del modulo: la dirigenza le riceve tutte, gli altri le
// proprie. L'ultima copia resta nel browser e si mostra subito, mentre in
// background arriva quella aggiornata (lo script le tiene già pronte).
const cache = { key: "", at: 0, data: null, pending: null };
// Versione attesa di apps-script/ModuloRapporti.gs (DR_VERSIONE).
export const FORM_SCRIPT_VERSION = "2026-10-05.12";
const LS = "iprp_form_reports";

function readSaved(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(LS) || "null");
    return saved && saved.key === key ? saved.data : null;
  } catch {
    return null;
  }
}

function save(key, data) {
  try {
    const text = JSON.stringify({ key, data });
    if (text.length < 2500000) localStorage.setItem(LS, text);
    else localStorage.removeItem(LS);
  } catch {
    // spazio esaurito o archivio bloccato: si rilegge la prossima volta
  }
}

export function useFormReports(profile) {
  const config = useReportForm();
  const url = config?.webAppUrl || "";
  const key = `${url}|${profile.discordId}`;
  const [state, setState] = useState({ rows: null, total: 0, error: null, loading: false, stale: false });

  const load = useCallback(
    async (force = false) => {
      if (!url || !profile.accessToken) return;
      if (!force && cache.key === key && cache.data && Date.now() - cache.at < 60000) {
        setState({ ...cache.data, error: null, loading: false, stale: false });
        return;
      }
      const saved = cache.key === key && cache.data ? cache.data : readSaved(key);
      setState((s) => (s.rows || !saved ? { ...s, loading: true } : { ...saved, error: null, loading: true, stale: true }));
      if (force || cache.key !== key || !cache.pending) {
        cache.key = key;
        cache.pending = callSheet(url, profile.accessToken, { action: "risposteRapporti", days: 0 });
      }
      const res = await cache.pending;
      cache.pending = null;
      if (res.ok) {
        cache.data = { rows: res.rows, total: res.total, version: res.versione || "" };
        cache.at = Date.now();
        save(key, cache.data);
        setState({ rows: res.rows, total: res.total, version: res.versione || "", error: null, loading: false, stale: false });
      } else {
        setState((s) => ({ ...s, error: res.error || "network", loading: false }));
      }
    },
    [url, key, profile.accessToken]
  );

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, configured: config === null ? null : Boolean(url), url, reload: () => load(true) };
}

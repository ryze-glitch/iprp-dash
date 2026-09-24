"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";

// Collegamento al foglio "PDS - GESTIONE PERSONALE" tramite l'app web Apps
// Script (apps-script/Dashboard.gs). Ogni chiamata porta il token Discord:
// è lo script a decidere cosa può vedere / modificare chi chiede.
export const WEBAPP_RE = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

export const SHEET_ERRORS = {
  unauthorized: "Il foglio non ti riconosce: rifai l'accesso con Discord o verifica di essere in Gestione Personale PDS.",
  forbidden: "Operazione riservata alla dirigenza.",
  row_moved: "Il foglio è stato riordinato nel frattempo: ricarico i dati, riprova.",
  funzione_off: "“Attiva Funzione” è spenta (si spegne da sola dopo 5 minuti senza attività): riattivala per modificare.",
  network: "Foglio non raggiungibile. Riprova tra poco.",
};

export function usePromoConfig() {
  const [config, setConfig] = useState(null);
  useEffect(
    () =>
      onSnapshot(
        doc(db, "promoConfig", "main"),
        (snap) => setConfig(snap.exists() ? snap.data() : {}),
        () => setConfig({})
      ),
    []
  );
  return config;
}

export async function callSheet(url, token, body) {
  try {
    const res = await fetch(url, {
      method: "POST",
      // text/plain: nessuna richiesta preliminare CORS verso Google
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, token }),
    });
    return await res.json();
  } catch {
    return { ok: false, error: "network" };
  }
}

// Una sola lettura condivisa tra le viste aperte, rinfrescata ogni minuto.
const cache = { key: "", at: 0, data: null, pending: null };
const TTL = 60000;

export function useSheetBoard(profile, { action = "list", enabled = true } = {}) {
  const config = usePromoConfig();
  const url = config?.webAppUrl || "";
  const [state, setState] = useState({ data: null, error: null, loading: false });
  const alive = useRef(true);

  const load = useCallback(
    async (force = false) => {
      if (!url || !profile.accessToken) return;
      const key = `${url}|${action}|${profile.discordId}`;
      if (!force && cache.key === key && Date.now() - cache.at < TTL && cache.data) {
        setState({ data: cache.data, error: null, loading: false });
        return;
      }
      setState((s) => ({ ...s, loading: true }));
      if (!cache.pending || cache.key !== key || force) {
        cache.key = key;
        cache.pending = callSheet(url, profile.accessToken, { action });
      }
      const res = await cache.pending;
      cache.pending = null;
      if (!alive.current) return;
      if (res.ok) {
        cache.data = res;
        cache.at = Date.now();
        setState({ data: res, error: null, loading: false });
      } else {
        setState((s) => ({ data: s.data, error: res.error || "network", loading: false }));
      }
    },
    [url, action, profile.accessToken, profile.discordId]
  );

  useEffect(() => {
    alive.current = true;
    if (!enabled) return undefined;
    load();
    const t = setInterval(() => load(true), TTL);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      alive.current = false;
      clearInterval(t);
      window.removeEventListener("focus", onFocus);
    };
  }, [load, enabled]);

  const patch = (fn) =>
    setState((s) => {
      if (!s.data) return s;
      const data = fn(s.data);
      cache.data = data;
      return { ...s, data };
    });

  return { configured: Boolean(url), configLoading: config === null, url, ...state, reload: () => load(true), patch };
}

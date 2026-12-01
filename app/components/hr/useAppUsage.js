"use client";

import { useEffect } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { detectPlatform, isStandalone } from "@/lib/appUsage";

const HEARTBEAT_MS = 3 * 60 * 1000;

// Segna in appUsage/<ID Discord> quando una persona apre la dashboard e se la sta
// usando come app installata: ultima visita, ultimo uso come app, installazione.
// Mai bloccante: se la scrittura fallisce non cambia nulla per l'utente.
export function useAppUsageReporter(profile) {
  const id = profile?.discordId;
  const nome = profile?.nome || "";
  const matricola = profile?.matricola || "";
  const preview = Boolean(profile?.preview);

  useEffect(() => {
    if (!id || preview) return undefined;
    const ref = doc(db, "appUsage", id);
    const standalone = isStandalone();
    const base = { nome, matricola, platform: detectPlatform(), standalone };
    const write = (extra = {}) =>
      setDoc(
        ref,
        { ...base, lastSeenAt: serverTimestamp(), ...(standalone ? { lastStandaloneAt: serverTimestamp() } : {}), ...extra },
        { merge: true }
      ).catch(() => {});

    write();
    // prima volta che si vede aperta come app: segna anche la data
    if (standalone) {
      getDoc(ref)
        .then((snap) => {
          if (!snap.exists() || !snap.data().installedAt) write({ installedAt: serverTimestamp() });
        })
        .catch(() => {});
    }
    const onInstalled = () => write({ installedAt: serverTimestamp() });
    window.addEventListener("appinstalled", onInstalled);
    // finché è aperta come app si fa vedere "online"
    const timer = setInterval(() => {
      if (standalone && document.visibilityState === "visible") write();
    }, HEARTBEAT_MS);
    return () => {
      window.removeEventListener("appinstalled", onInstalled);
      clearInterval(timer);
    };
  }, [id, nome, matricola, preview]);
}

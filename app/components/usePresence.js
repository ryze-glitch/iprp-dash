"use client";

import { useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebaseClient";

const HEARTBEAT_MS = 25000;
const ONLINE_WINDOW_MS = 60000;

export function usePresence(profile) {
  const [onlineCount, setOnlineCount] = useState(1);

  useEffect(() => {
    if (!profile) return undefined;

    const ref = doc(db, "presence", profile.discordId);
    const beat = () =>
      setDoc(ref, {
        nome: profile.nome,
        qualifica: profile.qualifica,
        lastSeen: serverTimestamp(),
      }).catch(() => {});

    beat();
    const interval = setInterval(beat, HEARTBEAT_MS);

    const unsub = onSnapshot(collection(db, "presence"), (snap) => {
      const now = Date.now();
      let count = 0;
      snap.forEach((d) => {
        const ts = d.data().lastSeen?.toMillis?.();
        if (ts && now - ts < ONLINE_WINDOW_MS) count += 1;
      });
      setOnlineCount(Math.max(count, 1));
    });

    return () => {
      clearInterval(interval);
      unsub();
    };
  }, [profile]);

  return onlineCount;
}

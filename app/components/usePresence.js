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
  const [online, setOnline] = useState({ count: 1, people: [] });
  const { discordId, nome, qualifica } = profile;

  useEffect(() => {
    const ref = doc(db, "presence", discordId);
    const beat = () =>
      setDoc(ref, {
        nome,
        qualifica,
        lastSeen: serverTimestamp(),
      }).catch(() => {});

    beat();
    const interval = setInterval(beat, HEARTBEAT_MS);

    const unsub = onSnapshot(collection(db, "presence"), (snap) => {
      const now = Date.now();
      const people = [];
      snap.forEach((d) => {
        const data = d.data();
        const ts = data.lastSeen?.toMillis?.();
        if (ts && now - ts < ONLINE_WINDOW_MS) {
          people.push({ id: d.id, nome: data.nome, qualifica: data.qualifica });
        }
      });
      people.sort((a, b) => a.nome.localeCompare(b.nome));
      setOnline({ count: Math.max(people.length, 1), people });
    });

    return () => {
      clearInterval(interval);
      unsub();
    };
  }, [discordId, nome, qualifica]);

  return online;
}

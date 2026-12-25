"use client";

import { BASE } from "@/lib/base";
import { useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "@/lib/db";
import { db } from "@/lib/firebaseClient";
import { rankInfo } from "@/lib/ranks";

const HEARTBEAT_MS = 20000;
const ONLINE_WINDOW_MS = 45000;
const TICK_MS = 5000;

// The SDK write started in "pagehide" dies with the tab; a keepalive request
// is allowed to outlive the page, so others see us leave immediately.
function sendOffline(discordId, nome, qualifica) {
  try {
    fetch(`${BASE}/api/write`, {
      method: "POST",
      keepalive: true,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ops: [{ op: "set", col: "presence", id: discordId, merge: false, data: { nome, qualifica, online: false, lastSeen: { __op: "serverTimestamp" } } }],
      }),
    }).catch(() => {});
  } catch {
    // keepalive non supportato: resta il timeout di 45s
  }
}

export function usePresence(profile) {
  const [people, setPeople] = useState([]);
  const docsRef = useRef(new Map());
  const { discordId, nome, qualifica } = profile;
  const preview = Boolean(profile.preview);

  useEffect(() => {
    const ref = doc(db, "presence", discordId);
    // account di prova: si guarda chi c'è, senza farsi vedere online
    const write = (online) =>
      preview ? Promise.resolve() : setDoc(ref, { nome, qualifica, online, lastSeen: serverTimestamp() }).catch(() => {});

    // Also rebuilt on a timer: a tab that died without saying goodbye must
    // drop off even when nobody else is writing to the collection.
    const recompute = () => {
      const now = Date.now();
      const list = [];
      for (const [id, d] of docsRef.current) {
        if (id === discordId) continue;
        const ts = d.lastSeen?.toMillis?.();
        if (d.online !== false && ts && now - ts < ONLINE_WINDOW_MS) {
          list.push({ id, nome: d.nome, qualifica: d.qualifica });
        }
      }
      list.push({ id: discordId, nome, qualifica, self: true });
      // dal grado più alto al più basso; a parità di grado, in ordine alfabetico
      const pos = (q) => rankInfo(q)?.pos ?? 999;
      list.sort((a, b) => pos(a.qualifica) - pos(b.qualifica) || a.nome.localeCompare(b.nome));

      setPeople(list);
    };

    write(true);
    const beat = setInterval(() => write(true), HEARTBEAT_MS);
    const tick = setInterval(recompute, TICK_MS);

    const unsub = onSnapshot(collection(db, "presence"), (snap) => {
      const map = new Map();
      snap.forEach((d) => map.set(d.id, d.data()));
      docsRef.current = map;
      recompute();
    });

    const onHide = () => {
      if (!preview) sendOffline(discordId, nome, qualifica);
    };
    const onShow = (e) => {
      if (e.persisted) write(true);
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("pageshow", onShow);

    return () => {
      clearInterval(beat);
      clearInterval(tick);
      unsub();
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
      write(false);
    };
  }, [discordId, nome, qualifica, preview]);

  return { count: people.length || 1, people };
}

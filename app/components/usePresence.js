"use client";

import { useEffect, useRef, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db, firebaseConfig } from "@/lib/firebaseClient";

const HEARTBEAT_MS = 20000;
const ONLINE_WINDOW_MS = 45000;
const TICK_MS = 5000;
const MAX_EVENTS = 30;

// The SDK write started in "pagehide" dies with the tab; a keepalive request
// is allowed to outlive the page, so others see us leave immediately.
function sendOffline(discordId, nome, qualifica) {
  const { projectId, apiKey } = firebaseConfig;
  const url =
    `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)` +
    `/documents/presence/${encodeURIComponent(discordId)}?key=${apiKey}`;
  try {
    fetch(url, {
      method: "PATCH",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fields: {
          nome: { stringValue: nome },
          qualifica: { stringValue: qualifica },
          online: { booleanValue: false },
          lastSeen: { timestampValue: new Date().toISOString() },
        },
      }),
    }).catch(() => {});
  } catch {
    // keepalive non supportato: resta il timeout di 45s
  }
}

export function usePresence(profile) {
  const [people, setPeople] = useState([]);
  const [events, setEvents] = useState([]);
  const docsRef = useRef(new Map());
  const knownRef = useRef(null);
  const { discordId, nome, qualifica } = profile;

  useEffect(() => {
    const ref = doc(db, "presence", discordId);
    const write = (online) =>
      setDoc(ref, { nome, qualifica, online, lastSeen: serverTimestamp() }).catch(() => {});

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
      list.sort((a, b) => a.nome.localeCompare(b.nome));

      const known = knownRef.current;
      if (known) {
        const ids = new Set(list.map((p) => p.id));
        const fresh = [];
        for (const p of list) {
          if (!known.has(p.id)) fresh.push({ type: "join", nome: p.nome, qualifica: p.qualifica });
        }
        for (const [id, p] of known) {
          if (!ids.has(id)) fresh.push({ type: "leave", nome: p.nome, qualifica: p.qualifica });
        }
        if (fresh.length) {
          const at = Date.now();
          setEvents((prev) =>
            [...fresh.map((e, i) => ({ ...e, id: `${at}-${i}`, at })), ...prev].slice(0, MAX_EVENTS)
          );
        }
      }
      knownRef.current = new Map(list.map((p) => [p.id, p]));
      setPeople(list);
    };

    write(true);
    const beat = setInterval(() => write(true), HEARTBEAT_MS);
    const tick = setInterval(recompute, TICK_MS);

    // The first callbacks come from the local cache (often just our own
    // pending write); only the first server-confirmed snapshot is the
    // baseline, otherwise everyone already online looks like a new arrival.
    let baselined = false;
    const unsub = onSnapshot(
      collection(db, "presence"),
      { includeMetadataChanges: true },
      (snap) => {
        const map = new Map();
        snap.forEach((d) => map.set(d.id, d.data()));
        docsRef.current = map;
        if (!baselined) {
          knownRef.current = null;
          if (!snap.metadata.fromCache) baselined = true;
        }
        recompute();
      }
    );

    const onHide = () => sendOffline(discordId, nome, qualifica);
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
  }, [discordId, nome, qualifica]);

  return { count: people.length || 1, people, events };
}

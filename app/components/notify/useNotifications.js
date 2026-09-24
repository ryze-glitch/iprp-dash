"use client";

import { useEffect, useMemo, useState } from "react";
import { Timestamp, doc, onSnapshot, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { HR_OWNER_ID } from "@/lib/hr";
import { isManager } from "@/lib/perm";
import { tsMillis } from "@/lib/dates";
import { useCollection } from "../ui/useCollection";

const WINDOW_DAYS = 30;

export function audienceOf(profile) {
  const a = ["*", profile.discordId];
  if (isManager(profile)) a.push("managers");
  if (profile.discordId === HR_OWNER_ID) a.push("owner");
  return a;
}

// Avvisi degli ultimi 30 giorni rivolti a me (filtrati qui: basta un indice
// a campo singolo su createdAt) + quando ho aperto la campanella l'ultima volta.
export function useNotifications(profile) {
  const me = profile.discordId;
  const [since] = useState(() => Timestamp.fromMillis(Date.now() - WINDOW_DAYS * 86400000));
  const all = useCollection("notifications", [where("createdAt", ">=", since)], [since]);
  const [seenAt, setSeenAt] = useState(null);

  useEffect(
    () =>
      onSnapshot(
        doc(db, "notifState", me),
        (snap) => setSeenAt(snap.exists() ? tsMillis(snap.data().seenAt) : 0),
        () => setSeenAt(0)
      ),
    [me]
  );

  const audience = useMemo(() => new Set(audienceOf(profile)), [profile]);
  const items = useMemo(
    () => (all ? all.filter((n) => n.by !== me && n.to.some((t) => audience.has(t))) : null),
    [all, audience, me]
  );

  const markSeen = () => setDoc(doc(db, "notifState", me), { seenAt: serverTimestamp() }).catch(() => {});

  return { items, seenAt, markSeen };
}

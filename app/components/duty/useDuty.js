"use client";

import { useEffect, useState } from "react";
import { Timestamp, collection, doc, onSnapshot, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { tsMillis, weekStart, isoDay, parseDay } from "@/lib/dates";
import { useCollection } from "../ui/useCollection";

// Un turno dimenticato aperto non deve gonfiare le ore: oltre questo
// limite la sessione conta come MAX_SESSION_H ore.
export const MAX_SESSION_H = 10;
const MAX_MS = MAX_SESSION_H * 3600000;

export const sessionMs = (s) => Math.min(MAX_MS, Math.max(0, tsMillis(s.end) - tsMillis(s.start)));

export function fmtHours(ms) {
  const m = Math.round(ms / 60000);
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${m}m`;
}

export function fmtClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export function useOnDuty() {
  const [list, setList] = useState(null);
  useEffect(
    () =>
      onSnapshot(
        collection(db, "onDuty"),
        (snap) => {
          const l = [];
          snap.forEach((d) => l.push({ id: d.id, ...d.data() }));
          l.sort((a, b) => tsMillis(a.since) - tsMillis(b.since));
          setList(l);
        },
        () => setList([])
      ),
    []
  );
  return list;
}

export function useSessionsOf(id) {
  return useCollection("dutySessions", [where("agentId", "==", id || "-")], [id], { sort: "start", enabled: Boolean(id) });
}

// Sessioni di tutti dagli ultimi `days` giorni (statistiche).
export function useRecentSessions(days, enabled = true) {
  const [since] = useState(() => Timestamp.fromMillis(Date.now() - days * 86400000));
  return useCollection("dutySessions", [where("start", ">=", since)], [since], { sort: "start", enabled });
}

export function startDuty(profile) {
  const batch = writeBatch(db);
  batch.set(doc(db, "onDuty", profile.discordId), {
    nome: profile.nome,
    qualifica: profile.qualifica || "",
    since: serverTimestamp(),
  });
  return batch.commit();
}

// Chiude il servizio di `entry` (il mio o, per la dirigenza, di un altro).
export function endDuty(entry, by) {
  const batch = writeBatch(db);
  const start = entry.since;
  batch.set(doc(db, "dutySessions", `${entry.id}_${start.toMillis()}`), {
    agentId: entry.id,
    nome: entry.nome,
    start,
    end: serverTimestamp(),
    endedBy: by,
  });
  batch.delete(doc(db, "onDuty", entry.id));
  return batch.commit();
}

export function totals(sessions, liveSince = 0) {
  const now = Date.now();
  const week = parseDay(weekStart(isoDay())).getTime();
  const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
  const live = liveSince ? Math.min(MAX_MS, now - liveSince) : 0;
  let w = 0;
  let m = 0;
  let all = 0;
  for (const s of sessions || []) {
    const ms = sessionMs(s);
    const st = tsMillis(s.start);
    all += ms;
    if (st >= week) w += ms;
    if (st >= month) m += ms;
  }
  return { week: w + live, month: m + live, all: all + live, count: (sessions || []).length };
}

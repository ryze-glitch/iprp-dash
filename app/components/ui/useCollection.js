"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot, query } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { tsMillis } from "@/lib/dates";

// Collezione live. Niente orderBy lato server (servirebbero indici
// composti): si ordina qui, di default dal più recente.
export function useCollection(path, constraints = [], deps = [], { sort = "createdAt", enabled = true } = {}) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    setItems(null);
    return onSnapshot(
      query(collection(db, path), ...constraints),
      (snap) => {
        const list = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() }));
        if (sort) list.sort((a, b) => tsMillis(b[sort]) - tsMillis(a[sort]));
        setItems(list);
      },
      () => setItems([])
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, enabled, ...deps]);

  return items;
}

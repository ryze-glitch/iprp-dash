"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { HR_OWNER_ID } from "@/lib/hr";

// undefined = ancora in caricamento
export function useHrAccess(discordId) {
  const isOwner = discordId === HR_OWNER_ID;
  const [allowed, setAllowed] = useState(isOwner ? true : undefined);

  useEffect(() => {
    if (isOwner || !discordId) return undefined;
    return onSnapshot(
      doc(db, "hrAccess", discordId),
      (snap) => setAllowed(snap.exists() && snap.data().active === true),
      () => setAllowed(false)
    );
  }, [discordId, isOwner]);

  return { allowed, isOwner };
}

export function useHrMembers(enabled) {
  const [members, setMembers] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    return onSnapshot(
      collection(db, "hrAccess"),
      (snap) => {
        const list = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.active) list.push({ id: d.id, ...data });
        });
        list.sort((a, b) => a.nome.localeCompare(b.nome));
        setMembers(list);
      },
      () => setMembers([])
    );
  }, [enabled]);

  return members;
}

export function useHrConfig() {
  const [config, setConfig] = useState(null);

  useEffect(
    () =>
      onSnapshot(
        doc(db, "hrConfig", "main"),
        (snap) => setConfig(snap.exists() ? snap.data() : {}),
        () => setConfig({})
      ),
    []
  );

  return config;
}

export function useEquipCounter() {
  const [value, setValue] = useState(null);

  useEffect(
    () =>
      onSnapshot(
        doc(db, "hrConfig", "equipCounter"),
        (snap) => setValue(snap.exists() ? snap.data().value || 0 : 0),
        () => setValue(0)
      ),
    []
  );

  return value;
}

export function useRoster() {
  const [roster, setRoster] = useState(null);

  useEffect(
    () =>
      onSnapshot(
        collection(db, "roster"),
        (snap) => {
          const list = [];
          snap.forEach((d) => {
            const data = d.data();
            if (!data.disabled) list.push({ id: d.id, ...data });
          });
          list.sort((a, b) => a.nome.localeCompare(b.nome));
          setRoster(list);
        },
        () => setRoster([])
      ),
    []
  );

  return roster;
}

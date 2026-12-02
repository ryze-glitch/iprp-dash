"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "@/lib/db";
import { db } from "@/lib/firebaseClient";

function useLiveDoc(path, id, pick, initial = null, cache = false) {
  const [value, setValue] = useState(() => {
    if (cache && id) {
      try {
        const c = localStorage.getItem(`iprp_${path}_${id}`);
        if (c) return c;
      } catch {
        /* storage non disponibile */
      }
    }
    return initial;
  });

  useEffect(() => {
    if (!id) {
      setValue(null);
      return undefined;
    }
    const save = (v) => {
      if (!cache) return;
      try {
        if (v) localStorage.setItem(`iprp_${path}_${id}`, v);
        else localStorage.removeItem(`iprp_${path}_${id}`);
      } catch {
        /* storage non disponibile */
      }
    };
    return onSnapshot(
      doc(db, path, id),
      (snap) => {
        const v = snap.exists() ? pick(snap.data()) : null;
        save(v);
        setValue(v);
      },
      // errore momentaneo: si tiene il valore già mostrato invece di tornare indietro
      () => setValue((cur) => (cur === undefined ? null : cur))
    );
  }, [path, id]);

  return value;
}

const pickImage = (d) => d.image || null;
const pickRoles = (d) => d.roles || null;

export function useAgentPhoto(discordId, ricorda = false) {
  // undefined = ancora in caricamento, null = nessuna foto caricata
  return useLiveDoc("agentPhotos", discordId, pickImage, undefined, ricorda);
}

// Foto caricata per prima; quella dell'account Discord solo se non c'è (e mai mentre la foto si sta ancora caricando).
export function portraitOf(photo, discordAvatar) {
  if (photo === undefined) return null;
  return photo || discordAvatar || null;
}

export function useRoleMeta() {
  return useLiveDoc("meta", "discordRoles", pickRoles);
}

"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "@/lib/db";
import { db } from "@/lib/firebaseClient";

function useLiveDoc(path, id, pick, initial = null) {
  const [value, setValue] = useState(initial);

  useEffect(() => {
    if (!id) {
      setValue(null);
      return undefined;
    }
    return onSnapshot(
      doc(db, path, id),
      (snap) => setValue(snap.exists() ? pick(snap.data()) : null),
      () => setValue(null)
    );
  }, [path, id]);

  return value;
}

const pickImage = (d) => d.image || null;
const pickRoles = (d) => d.roles || null;

export function useAgentPhoto(discordId) {
  // undefined = ancora in caricamento, null = nessuna foto caricata
  return useLiveDoc("agentPhotos", discordId, pickImage, undefined);
}

// Foto caricata per prima; quella dell'account Discord solo se non c'è (e mai mentre la foto si sta ancora caricando).
export function portraitOf(photo, discordAvatar) {
  if (photo === undefined) return null;
  return photo || discordAvatar || null;
}

export function useRoleMeta() {
  return useLiveDoc("meta", "discordRoles", pickRoles);
}

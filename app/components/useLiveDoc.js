"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";

function useLiveDoc(path, id, pick) {
  const [value, setValue] = useState(null);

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
  return useLiveDoc("agentPhotos", discordId, pickImage);
}

export function useRoleMeta() {
  return useLiveDoc("meta", "discordRoles", pickRoles);
}

"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { hasAnyRole } from "@/lib/discordRoles";
import { HR_OWNER_ID, ROLE_ACCESS } from "@/lib/hr";

// Accesso a una sezione riservata (hrAccess, invAccess): il responsabile
// entra sempre, chi ha il ruolo Discord previsto pure; in Risorse Umane
// anche chi è abilitato a mano. undefined = ancora in caricamento.
export function useAccess(col, profile) {
  const discordId = profile?.discordId;
  const rule = ROLE_ACCESS[col];
  const isOwner = discordId === HR_OWNER_ID;
  const byRole = hasAnyRole(profile?.roleIds, rule.roles);
  const fixed = isOwner || byRole ? true : rule.manual ? null : false;
  const [manual, setManual] = useState(undefined);

  useEffect(() => {
    if (fixed !== null || !discordId) return undefined;
    return onSnapshot(
      doc(db, col, discordId),
      (snap) => setManual(snap.exists() && snap.data().active === true),
      () => setManual(false)
    );
  }, [col, discordId, fixed]);

  return { allowed: fixed ?? manual, isOwner, byRole };
}

export const useHrAccess = (profile) => useAccess("hrAccess", profile);

// Le regole del database non vedono i ruoli Discord: all'apertura della
// dashboard si tiene allineato il proprio documento di accesso automatico
// (attivo se si ha il ruolo, spento se lo si è perso). Le abilitazioni
// date a mano dal responsabile non vengono toccate.
export function useRoleAccessSync(profile) {
  const id = profile?.discordId;
  const roles = (profile?.roleIds || []).join(",");

  useEffect(() => {
    if (!id || id === HR_OWNER_ID || profile.preview) return;
    for (const [col, rule] of Object.entries(ROLE_ACCESS)) {
      const byRole = hasAnyRole(profile.roleIds, rule.roles);
      getDoc(doc(db, col, id))
        .then((snap) => {
          const d = snap.exists() ? snap.data() : null;
          const write = (active) =>
            setDoc(doc(db, col, id), {
              nome: profile.nome || "",
              matricola: profile.matricola || "",
              qualifica: profile.qualifica || "",
              active,
              auto: true,
              updatedBy: id,
              updatedAt: serverTimestamp(),
            });
          if (byRole && !(d?.active && (d.auto || rule.manual))) return write(true);
          if (!byRole && d?.auto && d.active) return write(false);
          return null;
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, roles]);
}

export function useAccessMembers(col, enabled) {
  const [members, setMembers] = useState(null);

  useEffect(() => {
    if (!enabled) return undefined;
    return onSnapshot(
      collection(db, col),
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
  }, [col, enabled]);

  return members;
}

export const useHrMembers = (enabled) => useAccessMembers("hrAccess", enabled);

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

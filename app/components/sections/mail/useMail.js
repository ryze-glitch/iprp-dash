"use client";

import { addDoc, collection, serverTimestamp, where } from "@/lib/db";
import { db } from "@/lib/firebaseClient";
import { useCollection } from "../../ui/useCollection";
import { isComingSoon } from "@/lib/features";

// la Posta è ancora chiusa: finché lo è non si interroga nemmeno il server (darebbe 403)
const postaAperta = !isComingSoon("posta");

export const MAIL_LIMITS = { subject: 150, body: 8000, to: 300 };

export function useInbox(me) {
  return useCollection("mail", [where("to", "array-contains", me || "-")], [me], { enabled: Boolean(me) && postaAperta });
}

export function useSent(me) {
  return useCollection("mail", [where("from", "==", me || "-")], [me], { enabled: Boolean(me) && postaAperta });
}

export const isDeleted = (m, me) => (m.deletedBy || []).includes(me);
export const isUnread = (m, me) => !(m.readBy || []).includes(me) && !isDeleted(m, me);

export function useUnreadMail(me) {
  const inbox = useInbox(me);
  return { inbox, unread: inbox ? inbox.filter((m) => isUnread(m, me)) : [] };
}

// Anteprima in una riga, senza segni di formattazione.
export function snippet(text, max = 110) {
  const plain = (text || "")
    .replace(/^>\s?/gm, "")
    .replace(/[*_~`#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? `${plain.slice(0, max - 1)}…` : plain;
}

// Messaggio automatico (esiti, convocazioni...) firmato da chi compie
// l'azione. Non blocca mai l'azione principale se l'invio fallisce.
export function sendMail(profile, to, subject, body) {
  const list = [...new Set(to)].filter((id) => id && id !== profile.discordId);
  if (!list.length) return Promise.resolve();
  return addDoc(collection(db, "mail"), {
    from: profile.discordId,
    fromNome: profile.nome,
    fromQualifica: profile.qualifica || "",
    to: list.slice(0, MAIL_LIMITS.to),
    subject: subject.slice(0, MAIL_LIMITS.subject),
    body: body.slice(0, MAIL_LIMITS.body),
    broadcast: false,
    readBy: [],
    deletedBy: [],
    createdAt: serverTimestamp(),
  }).catch(() => {});
}

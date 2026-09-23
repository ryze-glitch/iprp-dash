"use client";

import { where } from "firebase/firestore";
import { useCollection } from "../../ui/useCollection";

export const MAIL_LIMITS = { subject: 150, body: 8000, to: 300 };

export function useInbox(me) {
  return useCollection("mail", [where("to", "array-contains", me || "-")], [me], { enabled: Boolean(me) });
}

export function useSent(me) {
  return useCollection("mail", [where("from", "==", me || "-")], [me], { enabled: Boolean(me) });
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

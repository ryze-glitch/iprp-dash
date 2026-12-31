"use client";

import { isComingSoon } from "@/lib/features";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { where } from "@/lib/db";
import { BookOpenCheck, CornerDownLeft, FileText, LayoutGrid, Mail, Search, User } from "lucide-react";
import { isOwnerId, isValutatore } from "@/lib/hr";
import { serviziDi } from "@/lib/prenotazioni";
import { fade, popUp } from "@/lib/motion";
import { isManager } from "@/lib/perm";
import { rankLabel } from "@/lib/ranks";
import { useCollection } from "../ui/useCollection";
import { openView } from "../useView";
import { SECTIONS } from "../sections/registry";
import { useInbox, isDeleted, snippet } from "../sections/mail/useMail";
import { reportCode } from "../sections/reports/ReportsView";

export const OPEN_SEARCH = "iprp:search";

const PER_GROUP = 6;
const fold = (s) =>
  (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

// Ricerca globale (Ctrl+K): sezioni, agenti, articoli, rapporti, messaggi.
export default function CommandPalette({ profile, roster, access }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH, onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setQ("");
      setSel(0);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const books = useCollection("regulations", [where("deleted", "==", false)], [], { enabled: open, sort: null });
  const articles = useCollection("regolamento", [where("deleted", "==", false)], [], { enabled: open, sort: null });
  const allReports = useCollection("reports", [], [], { enabled: open && manager, sort: "updatedAt" });
  const myReports = useCollection("reports", [where("by", "==", me)], [me], { enabled: open && !manager, sort: "updatedAt" });
  const inbox = useInbox(open ? me : null);

  const groups = useMemo(() => {
    const t = fold(q.trim());
    const has = (...parts) => !t || fold(parts.join(" ")).includes(t);
    const allowed = (key) => {
      if (key === "hr" || key === "investigativa") return access[key] === true;
      if (key === "promozioni" || key === "statistiche") return manager;
      if (key === "richieste") return isValutatore(me);
      if (key === "prenotazioni") return serviziDi(me, profile.roleIds).length > 0;
      if (key === "arresti") return access.arresti === true;
      if (key === "registro") return isOwnerId(me);
      return true;
    };

    const sections = Object.entries(SECTIONS)
      .filter(([key]) => allowed(key) && !isComingSoon(key))
      .map(([key, s]) => ({ id: `s-${key}`, Icon: LayoutGrid, title: `${s.title[0]} ${s.title[1]}`.trim(), sub: s.sub, go: () => openView(key) }))
      .filter((r) => has(r.title, r.sub));

    const agents = t
      ? (roster || [])
          .filter((a) => has(a.nome, a.matricola, a.qualifica))
          .map((a) => ({
            id: `a-${a.id}`,
            Icon: User,
            title: a.nome,
            sub: `${a.matricola || ""} · ${rankLabel(a.qualifica)} · ${manager ? "apri il fascicolo" : "scrivi un messaggio"}`,
            go: () => (manager ? openView("fascicolo", a.id) : openView("posta", `to:${a.id}`)),
          }))
      : [];

    const bookName = new Map((books || []).map((b) => [b.id, b.title]));
    const arts = t
      ? (articles || [])
          .filter((a) => bookName.has(a.book) && has(`art ${a.num}`, a.title, a.body))
          .sort((x, y) => x.num - y.num)
          .map((a) => ({
            id: `r-${a.id}`,
            Icon: BookOpenCheck,
            title: `Art. ${a.num} · ${a.title}`,
            sub: bookName.get(a.book),
            go: () => openView("regolamento", `${a.book}/${a.num}`),
          }))
      : [];

    const reps = t
      ? ((manager ? allReports : myReports) || [])
          .filter((r) => has(reportCode(r), r.title, r.nome, r.type, r.place))
          .map((r) => ({ id: `p-${r.id}`, Icon: FileText, title: r.title, sub: `${reportCode(r)} · ${r.type} · ${r.nome}`, go: () => openView("rapporti", r.id) }))
      : [];

    const mails = t
      ? (inbox || [])
          .filter((m) => !isDeleted(m, me) && has(m.subject, m.fromNome, m.body))
          .map((m) => ({ id: `m-${m.id}`, Icon: Mail, title: m.subject, sub: `${m.fromNome} · ${snippet(m.body, 60)}`, go: () => openView("posta", m.id) }))
      : [];

    return [
      ["Sezioni", sections],
      ["Agenti", agents],
      ["Regolamento", arts],
      ["Rapporti", reps],
      ["Posta", mails],
    ]
      .map(([label, items]) => [label, items.slice(0, t ? PER_GROUP : 20)])
      .filter(([, items]) => items.length);
  }, [q, roster, books, articles, allReports, myReports, inbox, manager, me, access]);

  const flat = groups.flatMap(([, items]) => items);
  const current = Math.min(sel, Math.max(0, flat.length - 1));

  useEffect(() => {
    listRef.current?.querySelector(".is-selected")?.scrollIntoView({ block: "nearest" });
  }, [current]);

  function run(item) {
    setOpen(false);
    item?.go();
  }

  function onKey(e) {
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(flat.length - 1, s + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(0, s - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(flat[current]);
    }
  }

  let index = -1;
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div className="modal-backdrop palette-backdrop" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)} {...fade}>
          <motion.div className="palette" role="dialog" aria-modal="true" aria-label="Cerca nella dashboard" {...popUp}>
            <label className="palette-input">
              <Search size={17} strokeWidth={1.9} />
              <input
                ref={inputRef}
                autoFocus
                value={q}
                placeholder="Cerca sezioni, agenti, articoli, rapporti, messaggi…"
                onChange={(e) => {
                  setQ(e.target.value);
                  setSel(0);
                }}
                onKeyDown={onKey}
              />
              <kbd>Esc</kbd>
            </label>
            <div className="palette-list" ref={listRef}>
              {flat.length === 0 ? (
                <p className="palette-empty">Nessun risultato per “{q}”.</p>
              ) : (
                groups.map(([label, items]) => (
                  <div key={label}>
                    <p className="palette-group">{label}</p>
                    {items.map((it) => {
                      index += 1;
                      const i = index;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          className={`palette-item${i === current ? " is-selected" : ""}`}
                          onMouseMove={() => setSel(i)}
                          onClick={() => run(it)}
                        >
                          <it.Icon size={15} strokeWidth={1.9} />
                          <span>
                            <strong>{it.title}</strong>
                            {it.sub ? <small>{it.sub}</small> : null}
                          </span>
                          {i === current ? <CornerDownLeft size={13} strokeWidth={2} /> : null}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
            <div className="palette-foot">
              <span>
                <kbd>↑</kbd>
                <kbd>↓</kbd> per scegliere
              </span>
              <span>
                <kbd>Invio</kbd> per aprire
              </span>
              <span>
                <kbd>Ctrl</kbd>
                <kbd>K</kbd> per aprire la ricerca
              </span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}

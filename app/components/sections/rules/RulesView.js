"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, onSnapshot, runTransaction, serverTimestamp, setDoc, updateDoc, where } from "@/lib/db";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  BookOpenCheck,
  BookPlus,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FolderPlus,
  ImageUp,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
} from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { fmtTimestamp } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { esc, md, printHtml } from "@/lib/print";
import { fade, stepSwap } from "@/lib/motion";
import { Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import RichText from "../../ui/RichText";
import { useCollection } from "../../ui/useCollection";
import Emblem from "../../ui/Emblem";

// I tre regolamenti di base: creati (una volta sola, con queste sezioni
// iniziali) la prima volta che la dirigenza apre la pagina. Poi si
// modificano liberamente dalla dashboard.
const DEFAULT_BOOKS = [
  {
    id: "generale",
    title: "Regolamento Generale Polizia di Stato",
    desc: "Norme valide per tutto il personale della Polizia di Stato.",
    sections: [
      "Disposizioni generali",
      "Gerarchia e disciplina",
      "Condotta in servizio",
      "Uso della forza e delle armi",
      "Comunicazioni radio",
      "Sanzioni disciplinari",
    ],
  },
  {
    id: "addetti",
    title: "Regolamento Corpo Addetti",
    desc: "Norme specifiche per il personale del Corpo Addetti.",
    sections: ["Disposizioni generali", "Doveri dell'Addetto", "Servizio di pattuglia", "Procedure operative", "Sanzioni"],
  },
  {
    id: "funzionari",
    title: "Regolamento Corpo Funzionari",
    desc: "Norme specifiche per il personale del Corpo Funzionari.",
    sections: ["Disposizioni generali", "Attribuzioni del Funzionario", "Coordinamento dei servizi", "Gestione del personale", "Sanzioni"],
  },
];

const CLOSED_KEY = "iprp_reg_closed";

// apertura/chiusura di una sezione
const collapse = {
  initial: { opacity: 0, height: 0 },
  animate: { opacity: 1, height: "auto" },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.2, ease: [0.2, 0, 0, 1] },
};

// L'emblema dell'intestazione si può sostituire con un'immagine caricata
// dalla dirigenza (PNG/JPEG, ridimensionata nel browser).
function EmblemPicker({ profile, config }) {
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  async function onFile(file) {
    if (!file) return;
    setBusy(true);
    try {
      const url = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(1, 320 / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * scale);
          c.height = Math.round(img.height * scale);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL("image/png"));
        };
        img.onerror = reject;
        img.src = URL.createObjectURL(file);
      });
      await setDoc(doc(db, "regConfig", "main"), { emblem: url.length < 300000 ? url : "", ...stamp(profile) });
    } catch {
      /* immagine non valida: resta l'emblema attuale */
    }
    setBusy(false);
  }

  return (
    <div className="rules-emblem-tools">
      <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => onFile(e.target.files?.[0])} />
      <button type="button" className="link-btn" disabled={busy} onClick={() => inputRef.current?.click()}>
        <ImageUp size={12} strokeWidth={2} />
        {busy ? "Caricamento…" : "Cambia emblema"}
      </button>
      {config?.emblem ? (
        <button
          type="button"
          className="link-btn"
          onClick={() => setDoc(doc(db, "regConfig", "main"), { emblem: "", ...stamp(profile) }).catch(() => {})}
        >
          Ripristina
        </button>
      ) : null}
    </div>
  );
}

const newId = () => `s-${Math.random().toString(36).slice(2, 8)}`;
// Numero articolo: intero (12) o con sottonumeri (12.1, 12.1.2).
// Tenere allineato con la regola di /regolamento in firestore.rules.
const ART_RE = /^\d{1,3}(\.\d{1,3}){0,3}$/;
const numParts = (n) => String(n).split(".").map(Number);
const byNumber = (a, b) => {
  const x = numParts(a.num);
  const y = numParts(b.num);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? -1) - (y[i] ?? -1);
    if (d) return d;
  }
  return 0;
};
const stamp = (profile) => ({ updatedBy: profile.discordId, updatedNome: profile.nome, updatedAt: serverTimestamp() });

function BookForm({ profile, book, nextOrder, onClose }) {
  const editing = Boolean(book);
  const [title, setTitle] = useState(book?.title || "");
  const [desc, setDesc] = useState(book?.desc || "");
  const [status, setStatus] = useState(null);

  async function save() {
    if (!title.trim()) return setStatus({ kind: "error", text: "Dai un nome al regolamento." });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    try {
      if (editing) {
        await updateDoc(doc(db, "regulations", book.id), {
          title: title.trim().slice(0, 80),
          desc: desc.trim().slice(0, 300),
          ...stamp(profile),
        });
        onClose(book.id);
      } else {
        logAction(profile, "regolamento", `Creato il regolamento ${title.trim()}`, { view: "regolamento" });
        const ref = await addDoc(collection(db, "regulations"), {
          title: title.trim().slice(0, 80),
          desc: desc.trim().slice(0, 300),
          order: nextOrder,
          sections: [{ id: newId(), title: "Disposizioni generali" }],
          deleted: false,
          ...stamp(profile),
        });
        onClose(ref.id);
      }
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? "Modifica regolamento" : "Nuovo regolamento"} kicker="Regolamento" onClose={() => onClose()}>
      <div className="hr-card is-plain">
        <Field label="Nome">
          <input maxLength={80} placeholder="es. Regolamento Reparto Mobile" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Descrizione breve">
          <input maxLength={300} placeholder="A chi si applica" value={desc} onChange={(e) => setDesc(e.target.value)} />
        </Field>
        {editing ? null : <p className="hr-hint">Nasce con la sezione “Disposizioni generali”: poi aggiungi sezioni e articoli.</p>}
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={() => onClose()}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
            {editing ? "Salva" : "Crea regolamento"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function SectionForm({ profile, book, section, onClose }) {
  const editing = Boolean(section);
  const [title, setTitle] = useState(section?.title || "");
  const [subtitle, setSubtitle] = useState(section?.subtitle || "");
  const [status, setStatus] = useState(null);

  async function save() {
    if (!title.trim()) return setStatus({ kind: "error", text: "Dai un titolo alla sezione." });
    const clean = { title: title.trim().slice(0, 80), subtitle: subtitle.trim().slice(0, 200) };
    const sections = editing
      ? book.sections.map((s) => (s.id === section.id ? { ...s, ...clean } : s))
      : [...book.sections, { id: newId(), ...clean }];
    try {
      await updateDoc(doc(db, "regulations", book.id), { sections, ...stamp(profile) });
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? "Modifica sezione" : "Nuova sezione"} kicker={book.title} onClose={onClose}>
      <div className="hr-card is-plain">
        <Field label="Titolo della sezione">
          <input maxLength={80} placeholder="es. Condotta in servizio" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        </Field>
        <Field label="Sottotitolo (facoltativo)">
          <input
            maxLength={200}
            placeholder="es. Norme di comportamento durante il turno"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
          />
        </Field>
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save}>
            {editing ? "Salva" : "Aggiungi sezione"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function ArticleForm({ profile, book, article, sectionId, nextNum, taken, onClose }) {
  const editing = Boolean(article);
  const [num, setNum] = useState(article?.num ?? nextNum);
  const [section, setSection] = useState(article?.section || sectionId || book.sections[0]?.id || "");
  const [title, setTitle] = useState(article?.title || "");
  const [body, setBody] = useState(article?.body || "");
  const [status, setStatus] = useState(null);

  async function save() {
    const raw = String(num).trim().replace(",", ".");
    if (!ART_RE.test(raw) || numParts(raw).some((p) => p < 1) || numParts(raw)[0] > 999)
      return setStatus({ kind: "error", text: "Numero articolo: un intero da 1 a 999 oppure con sottonumeri, es. 12.1 o 12.1.2." });
    // gli interi restano numeri (come gli articoli già pubblicati)
    const norm = numParts(raw).join(".");
    const n = norm.includes(".") ? norm : Number(norm);
    if (taken.has(String(n)) && String(n) !== String(article?.num ?? ""))
      return setStatus({ kind: "error", text: `L'art. ${n} esiste già in questo regolamento.` });
    if (!section) return setStatus({ kind: "error", text: "Crea prima una sezione." });
    if (!title.trim() || !body.trim()) return setStatus({ kind: "error", text: "Compila titolo e testo." });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    const data = {
      book: book.id,
      section,
      num: n,
      title: title.trim().slice(0, 120),
      body: body.trim().slice(0, 10000),
      deleted: false,
      ...stamp(profile),
    };
    try {
      if (editing) await updateDoc(doc(db, "regolamento", article.id), data);
      else await addDoc(collection(db, "regolamento"), data);
      publish(profile, {
        kind: "regolamento",
        title: `${editing ? "Modificato" : "Nuovo"} l'art. ${n}: ${data.title}`,
        text: book.title,
        view: "regolamento",
        param: `${book.id}/${n}`,
        hash: `regolamento/${book.id}/${n}`,
      });
      logAction(profile, "regolamento", `${editing ? "Modificato" : "Pubblicato"} l'art. ${n} (${data.title})`, {
        detail: book.title,
        view: "regolamento",
        param: `${book.id}/${n}`,
      });
      onClose(n);
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? `Modifica art. ${article.num}` : "Nuovo articolo"} kicker={book.title} onClose={() => onClose()} wide>
      <div className="hr-card is-plain">
        <div className="grid-3 rules-form-grid">
          <Field label="Articolo n.">
            <input inputMode="decimal" maxLength={15} placeholder="es. 12 o 12.1" value={num} onChange={(e) => setNum(e.target.value)} />
          </Field>
          <Field label="Sezione">
            <select value={section} onChange={(e) => setSection(e.target.value)}>
              {book.sections.map((s, i) => (
                <option key={s.id} value={s.id}>
                  {i + 1}. {s.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Titolo">
            <input maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
        </div>
        <RichText label="Testo" value={body} onChange={setBody} rows={12} max={10000} />
        <Status status={status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={() => onClose()}>
            Annulla
          </button>
          <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
            {editing ? "Salva modifiche" : "Pubblica articolo"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function Confirm({ text, onCancel, onConfirm }) {
  return (
    <motion.div className="rec-review" {...fade}>
      <span className="hr-hint">{text}</span>
      <button type="button" className="btn-ghost is-small" onClick={onCancel}>
        Annulla
      </button>
      <button type="button" className="btn-ghost is-small is-danger" onClick={onConfirm}>
        <Trash2 size={13} strokeWidth={2} />
        Elimina
      </button>
    </motion.div>
  );
}

export default function RulesView({ profile, param }) {
  const manager = isManager(profile);
  const books = useCollection("regulations", [where("deleted", "==", false)], [], { sort: null });
  const allArticles = useCollection("regolamento", [where("deleted", "==", false)], [], { sort: null });
  const [bookParam, numParam] = (param || "").split("/");
  const [active, setActive] = useState(bookParam || null);
  const [q, setQ] = useState("");
  const [form, setForm] = useState(null);
  const [confirm, setConfirm] = useState(null);
  // L'emblema caricato dalla dirigenza ha la precedenza: si ricorda sul dispositivo e,
  // finché non si sa se esiste, non si mostra quello di default (niente sfarfallio).
  const [config, setConfig] = useState(() => {
    try {
      const e = localStorage.getItem("iprp_reg_emblem");
      return e ? { emblem: e } : null;
    } catch {
      return null;
    }
  });

  useEffect(
    () =>
      onSnapshot(
        doc(db, "regConfig", "main"),
        (snap) => {
          const d = snap.exists() ? snap.data() : {};
          try {
            if (d.emblem) localStorage.setItem("iprp_reg_emblem", d.emblem);
            else localStorage.removeItem("iprp_reg_emblem");
          } catch {
            /* storage non disponibile */
          }
          setConfig(d);
        },
        () => setConfig((c) => c ?? {}),
      ),
    [],
  );

  // Prima apertura da parte della dirigenza: crea i regolamenti di base
  // che non esistono ancora (quelli eliminati restano eliminati).
  const seeding = useRef(false);
  const seedIds = useCollection("regulations", [], [], { sort: null, enabled: manager });
  useEffect(() => {
    if (!manager || !seedIds) return;
    const have = new Set(seedIds.map((b) => b.id));
    const missing = DEFAULT_BOOKS.filter((b) => !have.has(b.id));
    if (!missing.length || seeding.current) return;
    seeding.current = true;
    // una sola transazione: legge dal server, così non sovrascrive mai un
    // regolamento già modificato che la cache locale non ha ancora
    runTransaction(db, async (tx) => {
      const refs = missing.map((b) => doc(db, "regulations", b.id));
      const snaps = await Promise.all(refs.map((r) => tx.get(r)));
      missing.forEach((b, k) => {
        if (snaps[k].exists()) return;
        tx.set(refs[k], {
          title: b.title,
          desc: b.desc,
          order: DEFAULT_BOOKS.indexOf(b) + 1,
          sections: b.sections.map((title, j) => ({ id: `s-${b.id}-${j + 1}`, title })),
          deleted: false,
          ...stamp(profile),
        });
      });
    })
      .catch(() => {})
      .finally(() => {
        seeding.current = false;
      });
  }, [manager, seedIds, profile]);

  useEffect(() => {
    if (bookParam) setActive(bookParam);
  }, [bookParam]);

  const shelf = useMemo(() => (books || []).slice().sort((a, b) => a.order - b.order || a.title.localeCompare(b.title)), [books]);
  const book = shelf.find((b) => b.id === active) || shelf[0] || null;
  const counts = useMemo(() => {
    const m = {};
    for (const a of allArticles || []) m[a.book] = (m[a.book] || 0) + 1;
    return m;
  }, [allArticles]);

  const articles = useMemo(() => (allArticles || []).filter((a) => book && a.book === book.id).sort(byNumber), [allArticles, book]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? articles.filter((a) => `art ${a.num} ${a.title} ${a.body}`.toLowerCase().includes(t)) : articles;
  }, [articles, q]);
  const grouped = useMemo(() => {
    if (!book) return [];
    const known = new Set(book.sections.map((s) => s.id));
    const groups = book.sections.map((s) => ({ ...s, list: filtered.filter((a) => a.section === s.id) }));
    const orphans = filtered.filter((a) => !known.has(a.section));
    if (orphans.length) groups.push({ id: "_orphans", title: "Senza sezione", list: orphans });
    return q.trim() ? groups.filter((g) => g.list.length) : groups;
  }, [book, filtered, q]);
  const nextNum = articles.length ? Math.max(...articles.map((a) => numParts(a.num)[0] || 0)) + 1 : 1;
  const takenNums = useMemo(() => new Set(articles.map((a) => String(a.num))), [articles]);

  // Sezioni chiuse: preferenza di chi legge, salvata nel browser.
  const [closedMap, setClosedMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(CLOSED_KEY) || "{}");
    } catch {
      return {};
    }
  });
  const closedList = (book && closedMap[book.id]) || [];
  const isClosed = (id) => !q.trim() && closedList.includes(id);
  const setClosed = (list) => {
    const next = { ...closedMap, [book.id]: list };
    setClosedMap(next);
    try {
      localStorage.setItem(CLOSED_KEY, JSON.stringify(next));
    } catch {
      /* archiviazione non disponibile: vale solo per questa visita */
    }
  };
  const toggle = (id) => setClosed(closedList.includes(id) ? closedList.filter((x) => x !== id) : [...closedList, id]);
  const allCollapsed = grouped.length > 0 && grouped.every((g) => closedList.includes(g.id));
  const setAllCollapsed = (v) => setClosed(v ? grouped.map((g) => g.id) : []);

  const jump = (n, sectionId) => {
    const art = articles.find((a) => String(a.num) === String(n));
    const sid = sectionId || art?.section;
    if (sid && closedList.includes(sid)) {
      setClosed(closedList.filter((x) => x !== sid));
      setTimeout(() => document.getElementById(`art-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 260);
      return;
    }
    document.getElementById(`art-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // #regolamento/<libro>/<n> porta all'articolo
  const ready = allArticles !== null && books !== null;
  useEffect(() => {
    if (!ready || !numParam) return undefined;
    // dopo il cambio pagina la dashboard torna in cima: si salta dopo
    const timers = [450, 900].map((ms) => setTimeout(() => jump(numParam), ms));
    return () => timers.forEach(clearTimeout);
  }, [ready, numParam]);

  const saveSections = (sections) => updateDoc(doc(db, "regulations", book.id), { sections, ...stamp(profile) }).catch(() => {});
  const moveSection = (i, dir) => {
    const s = book.sections.slice();
    const j = i + dir;
    if (j < 0 || j >= s.length) return;
    [s[i], s[j]] = [s[j], s[i]];
    saveSections(s);
  };

  async function removeArticle(a) {
    setConfirm(null);
    await updateDoc(doc(db, "regolamento", a.id), { deleted: true, ...stamp(profile) })
      .then(() =>
        logAction(profile, "regolamento", `Eliminato l'art. ${a.num} (${a.title})`, {
          detail: book.title,
          view: "regolamento",
          param: book.id,
        }),
      )
      .catch(() => {});
  }

  // Tutto il regolamento, sezioni chiuse comprese, con l'intestazione.
  function printBook() {
    const emblem = config?.emblem
      ? `<img src="${esc(config.emblem)}" alt="">`
      : document.querySelector(".rules-letterhead svg.rules-emblem")?.outerHTML || "";
    const sections = book.sections
      .map((sec) => {
        const list = articles.filter((a) => a.section === sec.id);
        return `<h2>${esc(sec.title)}${sec.subtitle ? `<small>${esc(sec.subtitle)}</small>` : ""}</h2>${
          list.length
            ? list.map((a) => `<div class="article"><h3><span>Art. ${a.num}</span>${esc(a.title)}</h3>${md(a.body)}</div>`).join("")
            : "<p class=\"meta\">Nessun articolo.</p>"
        }`;
      })
      .join("");
    printHtml(
      book.title,
      `<div class="letterhead">${emblem}<p class="min">Ministero dell'Interno</p><p class="dip">Dipartimento della Pubblica Sicurezza</p><p class="law">(ai sensi del D.P.R. 28 ottobre 1985, n. 782 e successive modificazioni)</p><h1>${esc(book.title)}</h1>${
        book.desc ? `<p class="meta">${esc(book.desc)}</p>` : ""
      }</div>${sections}`
    );
  }

  async function removeBook() {
    setConfirm(null);
    await updateDoc(doc(db, "regulations", book.id), { deleted: true, ...stamp(profile) })
      .then(() => logAction(profile, "regolamento", `Eliminato il regolamento ${book.title}`, { view: "regolamento" }))
      .catch(() => {});
    setActive(null);
  }

  return (
    <div className="section">
      {books === null ? (
        <p className="tb-empty">Caricamento…</p>
      ) : shelf.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="Nessun regolamento"
          text={manager ? "Crea il primo regolamento." : "La dirigenza non ha ancora pubblicato i regolamenti."}
        >
          {manager ? (
            <button type="button" className="btn-accent" onClick={() => setForm({ type: "book" })}>
              <BookPlus size={15} strokeWidth={2} />
              Nuovo regolamento
            </button>
          ) : null}
        </EmptyState>
      ) : (
        <>
          <div className="rules-shelf" role="tablist" aria-label="Regolamenti">
            {shelf.map((b) => (
              <button
                key={b.id}
                type="button"
                role="tab"
                aria-selected={book?.id === b.id}
                className={`rules-book${book?.id === b.id ? " is-active" : ""}`}
                onClick={() => {
                  setActive(b.id);
                  setQ("");
                  setConfirm(null);
                }}
              >
                <BookOpen size={18} strokeWidth={1.8} />
                <strong>{b.title}</strong>
                <small>
                  {b.sections.length} {b.sections.length === 1 ? "sezione" : "sezioni"} · {counts[b.id] || 0}{" "}
                  {(counts[b.id] || 0) === 1 ? "articolo" : "articoli"}
                </small>
              </button>
            ))}
            {manager ? (
              <button type="button" className="rules-book is-new" onClick={() => setForm({ type: "book" })}>
                <BookPlus size={18} strokeWidth={1.8} />
                <strong>Nuovo regolamento</strong>
                <small>Crea un regolamento vuoto</small>
              </button>
            ) : null}
          </div>

          {book ? (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={book.id} className="section" {...stepSwap}>
                <div className="rules-head">
                  <div className="rules-letterhead">
                    {config === null ? (
                      <div className="rules-emblem" style={{ width: 110, height: 125 }} aria-hidden="true" />
                    ) : config.emblem ? (
                      <img className="rules-emblem" src={config.emblem} alt="Emblema della Repubblica Italiana" />
                    ) : (
                      <Emblem size={110} className="rules-emblem" />
                    )}
                    <p className="rules-ministry">Ministero dell&apos;Interno</p>
                    <p className="rules-dept">Dipartimento della Pubblica Sicurezza</p>
                    <p className="rules-law">(ai sensi del D.P.R. 28 ottobre 1985, n. 782 e successive modificazioni)</p>
                    <h2>{book.title}</h2>
                    {book.desc ? <p className="rules-desc">{book.desc}</p> : null}
                    {manager ? <EmblemPicker profile={profile} config={config} /> : null}
                  </div>
                  <div className="hearing-actions">
                    <button type="button" className="btn-ghost is-small" onClick={printBook}>
                      <Printer size={13} strokeWidth={2} />
                      Stampa / PDF
                    </button>
                  {manager ? (
                    <>
                      <button type="button" className="btn-ghost is-small" onClick={() => setForm({ type: "book", book })}>
                        <Pencil size={13} strokeWidth={2} />
                        Modifica
                      </button>
                      <button type="button" className="btn-ghost is-small" onClick={() => setForm({ type: "section" })}>
                        <FolderPlus size={13} strokeWidth={2} />
                        Nuova sezione
                      </button>
                      <button type="button" className="btn-accent is-small" onClick={() => setForm({ type: "article" })}>
                        <Plus size={13} strokeWidth={2} />
                        Nuovo articolo
                      </button>
                      <button type="button" className="btn-ghost is-small is-danger" onClick={() => setConfirm({ type: "book" })}>
                        <Trash2 size={13} strokeWidth={2} />
                      </button>
                    </>
                  ) : null}
                  </div>
                </div>
                <AnimatePresence>
                  {confirm?.type === "book" ? (
                    <Confirm
                      text={`Eliminare “${book.title}” con tutti i suoi articoli? Non sarà più visibile a nessuno.`}
                      onCancel={() => setConfirm(null)}
                      onConfirm={removeBook}
                    />
                  ) : null}
                </AnimatePresence>

                <label className="search-box is-wide rules-find">
                  <Search size={14} strokeWidth={1.9} />
                  <input type="search" placeholder={`Cerca in ${book.title}`} value={q} onChange={(e) => setQ(e.target.value)} />
                </label>

                <div className="rules">
                  <nav className="rules-toc" aria-label="Indice">
                    {grouped.length > 1 && !q.trim() ? (
                      <button type="button" className="rules-toggle-all" onClick={() => setAllCollapsed(!allCollapsed)}>
                        {allCollapsed ? <ChevronsUpDown size={13} strokeWidth={2} /> : <ChevronsDownUp size={13} strokeWidth={2} />}
                        {allCollapsed ? "Apri tutte le sezioni" : "Chiudi tutte le sezioni"}
                      </button>
                    ) : null}
                    {grouped.map((g) => {
                      const closed = isClosed(g.id);
                      return (
                        <div key={g.id} className={closed ? "is-closed" : undefined}>
                          <button type="button" className="rules-toc-head" aria-expanded={!closed} onClick={() => toggle(g.id)}>
                            <ChevronRight size={13} strokeWidth={2.2} />
                            <span>{g.title}</span>
                          </button>
                          <AnimatePresence initial={false}>
                            {closed ? null : (
                              <motion.div className="rules-toc-list" {...collapse}>
                                {g.list.map((a) => (
                                  <button key={a.id} type="button" onClick={() => jump(a.num, g.id)}>
                                    <span>Art. {a.num}</span> {a.title}
                                  </button>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </nav>
                  <div className="rules-body">
                    {q.trim() && !filtered.length ? <EmptyState icon={Search} title="Nessun articolo trovato" /> : null}
                    {grouped.map((g) => {
                      const realIndex = book.sections.findIndex((s) => s.id === g.id);
                      const closed = isClosed(g.id);
                      return (
                        <section key={g.id} className={`rules-chapter${closed ? " is-closed" : ""}`}>
                          <div className="rules-section-head">
                            <button type="button" className="rules-section-toggle" aria-expanded={!closed} onClick={() => toggle(g.id)}>
                              <ChevronRight size={16} strokeWidth={2.2} />
                              <h2>
                                {g.title}
                                {g.subtitle ? <small>{g.subtitle}</small> : null}
                              </h2>
                              {closed ? (
                                <em>
                                  {g.list.length} {g.list.length === 1 ? "articolo" : "articoli"}
                                </em>
                              ) : null}
                            </button>
                            {manager && g.id !== "_orphans" && !q.trim() ? (
                              <span className="shift-tools">
                                <button
                                  type="button"
                                  title="Aggiungi articolo"
                                  aria-label="Aggiungi articolo"
                                  onClick={() => setForm({ type: "article", sectionId: g.id })}
                                >
                                  <Plus size={13} strokeWidth={2} />
                                </button>
                                <button
                                  type="button"
                                  title="Modifica sezione"
                                  aria-label="Modifica sezione"
                                  onClick={() => setForm({ type: "section", section: g })}
                                >
                                  <Pencil size={13} strokeWidth={2} />
                                </button>
                                <button
                                  type="button"
                                  title="Sposta su"
                                  aria-label="Sposta su"
                                  disabled={realIndex === 0}
                                  onClick={() => moveSection(realIndex, -1)}
                                >
                                  <ArrowUp size={13} strokeWidth={2} />
                                </button>
                                <button
                                  type="button"
                                  title="Sposta giù"
                                  aria-label="Sposta giù"
                                  disabled={realIndex === book.sections.length - 1}
                                  onClick={() => moveSection(realIndex, 1)}
                                >
                                  <ArrowDown size={13} strokeWidth={2} />
                                </button>
                                <button
                                  type="button"
                                  title={g.list.length ? "Sposta o elimina prima gli articoli" : "Elimina sezione"}
                                  aria-label="Elimina sezione"
                                  disabled={g.list.length > 0}
                                  onClick={() => saveSections(book.sections.filter((s) => s.id !== g.id))}
                                >
                                  <Trash2 size={13} strokeWidth={2} />
                                </button>
                              </span>
                            ) : null}
                          </div>
                          <AnimatePresence initial={false}>
                            {closed ? null : (
                              <motion.div className="rules-section-body" {...collapse}>
                                {g.list.length === 0 ? <p className="rules-empty">Nessun articolo in questa sezione.</p> : null}
                                {g.list.map((a) => (
                                  <article key={a.id} id={`art-${a.num}`} className="rules-article">
                                    <header>
                                      <h3>
                                        <span>Art. {a.num}</span> {a.title}
                                      </h3>
                                      {manager ? (
                                        <span className="shift-tools">
                                          <button
                                            type="button"
                                            title="Modifica"
                                            aria-label="Modifica articolo"
                                            onClick={() => setForm({ type: "article", article: a })}
                                          >
                                            <Pencil size={13} strokeWidth={2} />
                                          </button>
                                          <button
                                            type="button"
                                            title="Elimina"
                                            aria-label="Elimina articolo"
                                            onClick={() => setConfirm({ type: "article", id: a.id })}
                                          >
                                            <Trash2 size={13} strokeWidth={2} />
                                          </button>
                                        </span>
                                      ) : null}
                                    </header>
                                    <Markdown text={a.body} />
                                    <AnimatePresence>
                                      {confirm?.type === "article" && confirm.id === a.id ? (
                                        <Confirm
                                          text={`Eliminare l'art. ${a.num}?`}
                                          onCancel={() => setConfirm(null)}
                                          onConfirm={() => removeArticle(a)}
                                        />
                                      ) : null}
                                    </AnimatePresence>
                                    <small className="rules-updated">
                                      Aggiornato da {a.updatedNome} il {fmtTimestamp(a.updatedAt)}
                                    </small>
                                  </article>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </section>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          ) : null}
        </>
      )}

      <AnimatePresence>
        {form?.type === "book" ? (
          <BookForm
            key="book"
            profile={profile}
            book={form.book}
            nextOrder={shelf.length ? Math.max(...shelf.map((b) => b.order || 0)) + 1 : 1}
            onClose={(id) => {
              setForm(null);
              if (id) setActive(id);
            }}
          />
        ) : null}
        {form?.type === "section" && book ? (
          <SectionForm key="section" profile={profile} book={book} section={form.section} onClose={() => setForm(null)} />
        ) : null}
        {form?.type === "article" && book ? (
          <ArticleForm
            key="article"
            profile={profile}
            book={book}
            article={form.article}
            sectionId={form.sectionId}
            nextNum={nextNum}
            taken={takenNums}
            onClose={(n) => {
              setForm(null);
              if (n) setTimeout(() => jump(n), 300);
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, runTransaction, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { ArrowDown, ArrowUp, BookOpen, BookOpenCheck, BookPlus, FolderPlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { fmtTimestamp } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { fade, stepSwap } from "@/lib/motion";
import { Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import RichText from "../../ui/RichText";
import { useCollection } from "../../ui/useCollection";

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

const newId = () => `s-${Math.random().toString(36).slice(2, 8)}`;
const byNumber = (a, b) => a.num - b.num;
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
        await updateDoc(doc(db, "regulations", book.id), { title: title.trim().slice(0, 80), desc: desc.trim().slice(0, 300), ...stamp(profile) });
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
  const [status, setStatus] = useState(null);

  async function save() {
    if (!title.trim()) return setStatus({ kind: "error", text: "Dai un titolo alla sezione." });
    const clean = title.trim().slice(0, 80);
    const sections = editing
      ? book.sections.map((s) => (s.id === section.id ? { ...s, title: clean } : s))
      : [...book.sections, { id: newId(), title: clean }];
    try {
      await updateDoc(doc(db, "regulations", book.id), { sections, ...stamp(profile) });
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? "Rinomina sezione" : "Nuova sezione"} kicker={book.title} onClose={onClose}>
      <div className="hr-card is-plain">
        <Field label="Titolo della sezione">
          <input maxLength={80} placeholder="es. Condotta in servizio" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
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

function ArticleForm({ profile, book, article, sectionId, nextNum, onClose }) {
  const editing = Boolean(article);
  const [num, setNum] = useState(article?.num ?? nextNum);
  const [section, setSection] = useState(article?.section || sectionId || book.sections[0]?.id || "");
  const [title, setTitle] = useState(article?.title || "");
  const [body, setBody] = useState(article?.body || "");
  const [status, setStatus] = useState(null);

  async function save() {
    const n = Number(num);
    if (!Number.isInteger(n) || n < 1 || n > 999) return setStatus({ kind: "error", text: "Numero articolo da 1 a 999." });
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
            <input type="number" min={1} max={999} value={num} onChange={(e) => setNum(e.target.value)} />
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
  const nextNum = articles.length ? Math.max(...articles.map((a) => a.num)) + 1 : 1;

  const jump = (n) => document.getElementById(`art-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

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
      .then(() => logAction(profile, "regolamento", `Eliminato l'art. ${a.num} (${a.title})`, { detail: book.title, view: "regolamento", param: book.id }))
      .catch(() => {});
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
                  <div>
                    <h2>{book.title}</h2>
                    {book.desc ? <p>{book.desc}</p> : null}
                  </div>
                  {manager ? (
                    <div className="hearing-actions">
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
                    </div>
                  ) : null}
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
                    {grouped.map((g, gi) => (
                      <div key={g.id}>
                        <p>
                          {g.id === "_orphans" ? "" : `Sezione ${gi + 1} · `}
                          {g.title}
                        </p>
                        {g.list.map((a) => (
                          <button key={a.id} type="button" onClick={() => jump(a.num)}>
                            <span>Art. {a.num}</span> {a.title}
                          </button>
                        ))}
                      </div>
                    ))}
                  </nav>
                  <div className="rules-body">
                    {q.trim() && !filtered.length ? <EmptyState icon={Search} title="Nessun articolo trovato" /> : null}
                    {grouped.map((g, gi) => {
                      const realIndex = book.sections.findIndex((s) => s.id === g.id);
                      return (
                        <section key={g.id} className="rules-chapter">
                          <div className="rules-section-head">
                            <h2>
                              {g.id === "_orphans" ? null : <span>Sezione {gi + 1}</span>}
                              {g.title}
                            </h2>
                            {manager && g.id !== "_orphans" && !q.trim() ? (
                              <span className="shift-tools">
                                <button type="button" title="Aggiungi articolo" aria-label="Aggiungi articolo" onClick={() => setForm({ type: "article", sectionId: g.id })}>
                                  <Plus size={13} strokeWidth={2} />
                                </button>
                                <button type="button" title="Rinomina" aria-label="Rinomina sezione" onClick={() => setForm({ type: "section", section: g })}>
                                  <Pencil size={13} strokeWidth={2} />
                                </button>
                                <button type="button" title="Sposta su" aria-label="Sposta su" disabled={realIndex === 0} onClick={() => moveSection(realIndex, -1)}>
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
                          {g.list.length === 0 ? <p className="rules-empty">Nessun articolo in questa sezione.</p> : null}
                          {g.list.map((a) => (
                            <article key={a.id} id={`art-${a.num}`} className="rules-article">
                              <header>
                                <h3>
                                  <span>Art. {a.num}</span> {a.title}
                                </h3>
                                {manager ? (
                                  <span className="shift-tools">
                                    <button type="button" title="Modifica" aria-label="Modifica articolo" onClick={() => setForm({ type: "article", article: a })}>
                                      <Pencil size={13} strokeWidth={2} />
                                    </button>
                                    <button type="button" title="Elimina" aria-label="Elimina articolo" onClick={() => setConfirm({ type: "article", id: a.id })}>
                                      <Trash2 size={13} strokeWidth={2} />
                                    </button>
                                  </span>
                                ) : null}
                              </header>
                              <Markdown text={a.body} />
                              <AnimatePresence>
                                {confirm?.type === "article" && confirm.id === a.id ? (
                                  <Confirm text={`Eliminare l'art. ${a.num}?`} onCancel={() => setConfirm(null)} onConfirm={() => removeArticle(a)} />
                                ) : null}
                              </AnimatePresence>
                              <small className="rules-updated">
                                Aggiornato da {a.updatedNome} il {fmtTimestamp(a.updatedAt)}
                              </small>
                            </article>
                          ))}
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

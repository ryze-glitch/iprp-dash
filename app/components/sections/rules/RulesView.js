"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { BookOpenCheck, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { fmtTimestamp } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { fade } from "@/lib/motion";
import { Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import RichText from "../../ui/RichText";
import { useCollection } from "../../ui/useCollection";

const byNumber = (a, b) => a.num - b.num;

function ArticleForm({ profile, article, chapters, nextNum, onClose }) {
  const editing = Boolean(article);
  const [num, setNum] = useState(article?.num ?? nextNum);
  const [chapter, setChapter] = useState(article?.chapter || chapters[0] || "Disposizioni generali");
  const [title, setTitle] = useState(article?.title || "");
  const [body, setBody] = useState(article?.body || "");
  const [status, setStatus] = useState(null);

  async function save() {
    const n = Number(num);
    if (!Number.isInteger(n) || n < 1 || n > 999) return setStatus({ kind: "error", text: "Numero articolo da 1 a 999." });
    if (!chapter.trim() || !title.trim() || !body.trim()) return setStatus({ kind: "error", text: "Compila capitolo, titolo e testo." });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    const data = {
      num: n,
      chapter: chapter.trim().slice(0, 80),
      title: title.trim().slice(0, 120),
      body: body.trim().slice(0, 10000),
      deleted: false,
      updatedBy: profile.discordId,
      updatedNome: profile.nome,
      updatedAt: serverTimestamp(),
    };
    try {
      if (editing) await updateDoc(doc(db, "regolamento", article.id), data);
      else await addDoc(collection(db, "regolamento"), data);
      publish(profile, {
        kind: "regolamento",
        title: `${editing ? "Modificato" : "Nuovo"} l'art. ${n} del regolamento: ${data.title}`,
        text: data.chapter,
        view: "regolamento",
        param: String(n),
        hash: `regolamento/${n}`,
      });
      onClose(n);
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <Dialog title={editing ? `Modifica art. ${article.num}` : "Nuovo articolo"} kicker="Regolamento" onClose={() => onClose()} wide>
      <div className="hr-card is-plain">
        <div className="grid-3 rules-form-grid">
          <Field label="Articolo n.">
            <input type="number" min={1} max={999} value={num} onChange={(e) => setNum(e.target.value)} />
          </Field>
          <Field label="Capitolo">
            <input list="rules-chapters" maxLength={80} value={chapter} onChange={(e) => setChapter(e.target.value)} />
            <datalist id="rules-chapters">
              {chapters.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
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

export default function RulesView({ profile, param }) {
  const manager = isManager(profile);
  const all = useCollection("regolamento", [where("deleted", "==", false)], [], { sort: null });
  const [q, setQ] = useState("");
  const [form, setForm] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const articles = useMemo(() => (all || []).slice().sort(byNumber), [all]);
  const chapters = useMemo(() => [...new Set(articles.map((a) => a.chapter))], [articles]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? articles.filter((a) => `art ${a.num} ${a.title} ${a.body} ${a.chapter}`.toLowerCase().includes(t)) : articles;
  }, [articles, q]);
  const grouped = useMemo(() => {
    const map = new Map();
    for (const a of filtered) map.set(a.chapter, [...(map.get(a.chapter) || []), a]);
    return [...map.entries()];
  }, [filtered]);
  const nextNum = articles.length ? articles[articles.length - 1].num + 1 : 1;

  const jump = (n) => document.getElementById(`art-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  // #regolamento/<n> porta all'articolo
  const ready = all !== null;
  useEffect(() => {
    if (ready && param) setTimeout(() => jump(param), 250);
  }, [ready, param]);

  async function remove(a) {
    setConfirmId(null);
    await updateDoc(doc(db, "regolamento", a.id), {
      deleted: true,
      updatedBy: profile.discordId,
      updatedNome: profile.nome,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  }

  return (
    <div className="section">
      <div className="section-toolbar">
        <label className="search-box rules-search">
          <Search size={14} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca nel regolamento" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {manager ? (
          <button type="button" className="btn-accent" onClick={() => setForm({})}>
            <Plus size={15} strokeWidth={2} />
            Nuovo articolo
          </button>
        ) : null}
      </div>

      {all === null ? (
        <p className="tb-empty">Caricamento…</p>
      ) : articles.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="Regolamento ancora vuoto"
          text={manager ? "Aggiungi il primo articolo: gli agenti lo vedranno subito." : "La dirigenza non ha ancora pubblicato il regolamento."}
        />
      ) : (
        <div className="rules">
          <nav className="rules-toc" aria-label="Indice">
            {grouped.map(([chapter, list]) => (
              <div key={chapter}>
                <p>{chapter}</p>
                {list.map((a) => (
                  <button key={a.id} type="button" onClick={() => jump(a.num)}>
                    <span>Art. {a.num}</span> {a.title}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="rules-body">
            {filtered.length === 0 ? <EmptyState icon={Search} title="Nessun articolo trovato" /> : null}
            {grouped.map(([chapter, list]) => (
              <section key={chapter} className="rules-chapter">
                <h2>{chapter}</h2>
                {list.map((a) => (
                  <article key={a.id} id={`art-${a.num}`} className="rules-article">
                    <header>
                      <h3>
                        <span>Art. {a.num}</span> {a.title}
                      </h3>
                      {manager ? (
                        <span className="shift-tools">
                          <button type="button" title="Modifica" aria-label="Modifica articolo" onClick={() => setForm({ article: a })}>
                            <Pencil size={13} strokeWidth={2} />
                          </button>
                          <button type="button" title="Elimina" aria-label="Elimina articolo" onClick={() => setConfirmId(a.id)}>
                            <Trash2 size={13} strokeWidth={2} />
                          </button>
                        </span>
                      ) : null}
                    </header>
                    <Markdown text={a.body} />
                    <AnimatePresence>
                      {confirmId === a.id ? (
                        <motion.div className="rec-review" {...fade}>
                          <span className="hr-hint">Eliminare l&apos;art. {a.num}?</span>
                          <button type="button" className="btn-ghost is-small" onClick={() => setConfirmId(null)}>
                            Annulla
                          </button>
                          <button type="button" className="btn-ghost is-small is-danger" onClick={() => remove(a)}>
                            <Trash2 size={13} strokeWidth={2} />
                            Elimina
                          </button>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                    <small className="rules-updated">
                      Aggiornato da {a.updatedNome} il {fmtTimestamp(a.updatedAt)}
                    </small>
                  </article>
                ))}
              </section>
            ))}
          </div>
        </div>
      )}

      <AnimatePresence>
        {form ? (
          <ArticleForm
            key="form"
            profile={profile}
            article={form.article}
            chapters={chapters}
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

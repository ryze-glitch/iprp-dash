"use client";

import { useMemo, useRef, useState } from "react";
import { doc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { Bold, Italic, Plus, Send, Trash2, Underline, UserSearch, X } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import {
  ARMERIA,
  CATEGORIE_CONSEGNA,
  buildEquipmentEmbed,
  embedProblems,
  euro,
  itemsTotal,
  lineTotal,
} from "@/lib/hr";
import EmbedPreview from "./EmbedPreview";
import { useEquipCounter, useHrConfig, useRoster } from "./useHr";

const EMPTY_ITEM = { quantita: 1, oggetto: "" };
const emptyForm = () => ({
  discordId: "",
  nome: "",
  matricola: "",
  seriale: "",
  motivo: "",
  categoria: CATEGORIE_CONSEGNA[0],
  items: [{ ...EMPTY_ITEM }],
});

const MARKS = { b: "**", i: "*", u: "__" };

function AgentPicker({ roster, onPick }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const matches = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!roster || !t) return [];
    return roster
      .filter((a) => a.nome.toLowerCase().includes(t) || (a.matricola || "").toLowerCase().includes(t) || a.id.includes(t))
      .slice(0, 8);
  }, [roster, q]);

  return (
    <div className="hr-picker">
      <label className="hr-input-icon">
        <UserSearch size={15} strokeWidth={1.9} />
        <input
          type="search"
          placeholder={roster ? "Cerca l'agente per nome, matricola o ID" : "Caricamento roster…"}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
        />
      </label>
      {open && matches.length ? (
        <ul className="hr-picker-list">
          {matches.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPick(a);
                  setQ("");
                  setOpen(false);
                }}
              >
                <span>{a.nome}</span>
                <small>
                  {a.matricola} · {a.qualifica}
                </small>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export default function EquipmentRelease({ profile }) {
  const roster = useRoster();
  const config = useHrConfig();
  const counter = useEquipCounter();
  const [form, setForm] = useState(emptyForm);
  const [active, setActive] = useState(null);
  const [status, setStatus] = useState(null);
  const refs = useRef({});

  const nextNumber = (counter ?? 0) + 1;
  const iconUrl = typeof window !== "undefined" ? `${window.location.origin}/assets/stemma-polizia.png` : "";
  const embed = buildEquipmentEmbed(form, profile, nextNumber, iconUrl);
  const total = itemsTotal(form.items);
  const names = useMemo(() => {
    const m = {};
    for (const a of roster || []) m[a.id] = a.nome;
    if (form.discordId && form.nome) m[form.discordId] = form.nome;
    return m;
  }, [roster, form.discordId, form.nome]);

  const getValue = (key) => form[key];
  const setValue = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  function applyFormat(kind, key = active) {
    const el = key && refs.current[key];
    if (!el) return;
    const mark = MARKS[kind];
    const value = getValue(key);
    const a = el.selectionStart ?? value.length;
    const b = el.selectionEnd ?? value.length;
    const wrapped = value.slice(a - mark.length, a) === mark && value.slice(b, b + mark.length) === mark;
    const next = wrapped
      ? value.slice(0, a - mark.length) + value.slice(a, b) + value.slice(b + mark.length)
      : value.slice(0, a) + mark + value.slice(a, b) + mark + value.slice(b);
    const shift = wrapped ? -mark.length : mark.length;
    // DOM aggiornato subito: chi scrive veloce non finisce fuori dai segni
    el.value = next;
    el.setSelectionRange(a + shift, b + shift);
    setValue(key, next);
    if (document.activeElement !== el) el.focus();
  }

  const bind = (key) => ({
    ref: (el) => {
      refs.current[key] = el;
    },
    value: getValue(key),
    onChange: (e) => setValue(key, e.target.value),
    onFocus: () => setActive(key),
    onKeyDown: (e) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && MARKS[k]) {
        e.preventDefault();
        applyFormat(k, key);
      }
    },
  });

  const setItem = (i, patch) =>
    setForm((f) => ({ ...f, items: f.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }));

  async function send() {
    const webhook = config?.equipWebhook;
    const problems = embedProblems(embed);
    if (!webhook) return setStatus({ kind: "error", text: "Webhook non configurato: chiedi al responsabile di impostarlo in Gestione accessi." });
    if (!form.nome.trim()) return setStatus({ kind: "error", text: "Indica a chi viene consegnato l'equipaggiamento." });
    if (!form.items.some((it) => it.oggetto && Number(it.quantita) > 0)) {
      return setStatus({ kind: "error", text: "Scegli almeno un oggetto dall'armeria con una quantità." });
    }
    if (problems.length) return setStatus({ kind: "error", text: problems[0] });

    setStatus({ kind: "busy", text: "Invio in corso…" });
    let number;
    try {
      number = await runTransaction(db, async (tx) => {
        const ref = doc(db, "hrConfig", "equipCounter");
        const snap = await tx.get(ref);
        const n = (snap.exists() ? snap.data().value || 0 : 0) + 1;
        tx.set(ref, { value: n, by: profile.discordId, updatedAt: serverTimestamp() });
        tx.set(doc(db, "hrEquipment", String(n)), {
          number: n,
          by: profile.discordId,
          byNome: profile.nome,
          destinatario: { discordId: form.discordId, nome: form.nome, matricola: form.matricola },
          seriale: form.seriale,
          motivo: form.motivo,
          categoria: form.categoria,
          items: form.items
            .filter((it) => it.oggetto)
            .map((it) => ({ quantita: Number(it.quantita) || 0, oggetto: it.oggetto, prezzo: lineTotal(it) })),
          totale: total,
          status: "pending",
          createdAt: serverTimestamp(),
        });
        return n;
      });
    } catch {
      return setStatus({ kind: "error", text: "Impossibile registrare la consegna. Riprova." });
    }

    const payload = {
      embeds: [buildEquipmentEmbed(form, profile, number, iconUrl)],
      allowed_mentions: { parse: [] },
    };
    let ok = false;
    try {
      const res = await fetch(`${webhook}?wait=true`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      ok = res.ok;
    } catch {
      ok = false;
    }
    updateDoc(doc(db, "hrEquipment", String(number)), { status: ok ? "sent" : "error", by: profile.discordId }).catch(() => {});

    if (ok) {
      setStatus({ kind: "ok", text: `Consegna #${number} inviata su Discord.` });
      setForm(emptyForm());
    } else {
      setStatus({
        kind: "error",
        text: `La consegna #${number} è stata registrata ma Discord ha rifiutato l'invio. Controlla il webhook e riprova.`,
      });
    }
  }

  return (
    <div className="hr-release">
      <form
        className="hr-form"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <section className="hr-card">
          <h3>Destinatario</h3>
          <AgentPicker
            roster={roster}
            onPick={(a) => setForm((f) => ({ ...f, discordId: a.id, nome: a.nome, matricola: a.matricola }))}
          />
          <div className="hr-grid-3">
            <label>
              <span>Nome e cognome</span>
              <input value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} />
            </label>
            <label>
              <span>ID Discord</span>
              <input
                value={form.discordId}
                inputMode="numeric"
                onChange={(e) => setForm((f) => ({ ...f, discordId: e.target.value.replace(/\D/g, "") }))}
              />
            </label>
            <label>
              <span>Matricola</span>
              <input value={form.matricola} onChange={(e) => setForm((f) => ({ ...f, matricola: e.target.value }))} />
            </label>
          </div>
        </section>

        <section className="hr-card">
          <div className="hr-card-head">
            <h3>Dettagli</h3>
            <div className="hr-fmt" role="toolbar" aria-label="Formattazione">
              {[
                ["b", Bold, "Grassetto (Ctrl+B)"],
                ["i", Italic, "Corsivo (Ctrl+I)"],
                ["u", Underline, "Sottolineato (Ctrl+U)"],
              ].map(([k, Icon, label]) => (
                <button
                  key={k}
                  type="button"
                  title={label}
                  aria-label={label}
                  disabled={!active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat(k)}
                >
                  <Icon size={14} strokeWidth={2.2} />
                </button>
              ))}
            </div>
          </div>
          <label>
            <span>N. seriale</span>
            <input placeholder="BERETTA PMX -> 711972YKC819151" {...bind("seriale")} />
          </label>
          <label>
            <span>Motivo richiesta</span>
            <textarea rows={3} placeholder="Rifornimento munizioni, Dotazione Beretta PMX" {...bind("motivo")} />
          </label>
          <label>
            <span>Categoria consegna</span>
            <input list="hr-categorie" {...bind("categoria")} />
            <datalist id="hr-categorie">
              {CATEGORIE_CONSEGNA.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </label>
        </section>

        <section className="hr-card">
          <h3>Oggetti consegnati</h3>
          <div className="hr-items">
            <div className="hr-items-head">
              <span>Quantità</span>
              <span>Oggetto</span>
              <span>Prezzo</span>
              <span />
            </div>
            {form.items.map((it, i) => (
              <div className="hr-item" key={i}>
                <input
                  type="number"
                  min="1"
                  value={it.quantita}
                  onChange={(e) => setItem(i, { quantita: e.target.value })}
                  aria-label="Quantità"
                />
                <select
                  value={it.oggetto}
                  onChange={(e) => setItem(i, { oggetto: e.target.value })}
                  aria-label="Oggetto"
                  className={it.oggetto ? "" : "is-placeholder"}
                >
                  <option value="">Scegli dall&apos;armeria…</option>
                  {ARMERIA.map((a) => (
                    <option key={a.nome} value={a.nome}>
                      {a.nome} — {euro(a.prezzo)}
                    </option>
                  ))}
                </select>
                <output className="hr-line-total" aria-label="Prezzo">
                  {it.oggetto ? euro(lineTotal(it)) : "—"}
                </output>
                <button
                  type="button"
                  className="hr-icon-btn"
                  aria-label="Rimuovi oggetto"
                  disabled={form.items.length === 1}
                  onClick={() => setForm((f) => ({ ...f, items: f.items.filter((_, k) => k !== i) }))}
                >
                  <X size={14} strokeWidth={2} />
                </button>
              </div>
            ))}
          </div>
          <div className="hr-items-foot">
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }))}
            >
              <Plus size={14} strokeWidth={2} />
              Aggiungi oggetto
            </button>
            <div className="hr-total">
              Totale <strong>{euro(total)}</strong>
            </div>
          </div>
        </section>

        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={() => setForm(emptyForm())}>
            <Trash2 size={14} strokeWidth={2} />
            Svuota
          </button>
          <button type="submit" className="btn-accent" disabled={status?.kind === "busy"}>
            <Send size={15} strokeWidth={2} />
            Invia consegna #{nextNumber}
          </button>
        </div>
        {status ? <p className={`hr-status is-${status.kind}`}>{status.text}</p> : null}
      </form>

      <aside className="hr-preview">
        <p className="hr-preview-title">Anteprima su Discord</p>
        <div className="hr-preview-canvas">
          <EmbedPreview embed={embed} names={names} />
        </div>
      </aside>
    </div>
  );
}

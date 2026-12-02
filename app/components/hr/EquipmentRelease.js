"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { doc, limit, orderBy, runTransaction, serverTimestamp, updateDoc } from "@/lib/db";
import { Bold, Clock, Italic, PencilLine, Plus, Save, Send, Trash2, Underline, UserSearch, X } from "lucide-react";
import { logAction } from "@/lib/audit";
import { db } from "@/lib/firebaseClient";
import { tsMillis, fmtTimestamp } from "@/lib/dates";
import { ARMERIA, MAX_COLPI, NON_RILASCIABILI, CATEGORIE_CONSEGNA, CREST_ICON, EDIT_WINDOW_MS, EQUIP_THREAD_ID, MOTIVI_SUPPLEMENTARE, MULTA_PERDITA, motiviJoin, motiviParse, WEBHOOK_AVATAR, WEBHOOK_USERNAME, buildEquipmentEmbed, categoriaOf, deliveryTotal, embedProblems, euro, lineTotal, maxQuantita, multaOf, parseMessageLink, webhookMessageUrl, isOwnerId } from "@/lib/hr";
import { useCollection } from "../ui/useCollection";
import EmbedPreview from "./EmbedPreview";
import { useEquipCounter, useHrConfig, useRoster } from "./useHr";

const MOTIVI_VUOTI = { sel: [], altro: "", altroOn: false };
const EMPTY_ITEM = { quantita: 1, oggetto: "" };
const emptyForm = () => ({
  discordId: "",
  nome: "",
  matricola: "",
  seriale: "",
  motivo: "",
  categoria: "",
  armadietto: "",
  items: [{ ...EMPTY_ITEM }],
});

const formFrom = (d) => ({
  discordId: d.destinatario?.discordId || "",
  nome: d.destinatario?.nome || "",
  matricola: d.destinatario?.matricola || "",
  seriale: d.seriale || "",
  motivo: d.motivo || "",
  categoria: d.categoria || "",
  armadietto: d.armadietto || "",
  items: d.items?.length ? d.items.map((it) => ({ quantita: it.quantita, oggetto: it.oggetto })) : [{ ...EMPTY_ITEM }],
});

// Il responsabile modifica sempre; chi ha compilato una sola volta e
// solo entro 15 minuti dall'invio. Restituisce i ms rimasti (Infinity per
// il responsabile) o 0 se non si può.
function editTimeLeft(d, me, now) {
  if (isOwnerId(me)) return Infinity;
  if (d.by !== me || (d.edits || 0) > 0 || d.status === "pending") return 0;
  const created = tsMillis(d.createdAt);
  if (!created) return 0;
  return Math.max(0, created + EDIT_WINDOW_MS - now);
}

const minutesLeft = (ms) => `${Math.min(EDIT_WINDOW_MS / 60000, Math.max(1, Math.ceil(ms / 60000)))} min`;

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
  const me = profile.discordId;
  const [form, setForm] = useState(emptyForm);
  const [motivi, setMotivi] = useState(MOTIVI_VUOTI);
  const [active, setActive] = useState(null);
  const [status, setStatus] = useState(null);
  const [editing, setEditing] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const refs = useRef({});
  const [confirmDel, setConfirmDel] = useState(null);
  const [delLink, setDelLink] = useState("");
  const isOwner = isOwnerId(me);
  const recentAll = useCollection("hrEquipment", [orderBy("number", "desc"), limit(20)], [], { sort: null });
  const recent = recentAll && recentAll.filter((d) => !d.deleted).slice(0, 12);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(t);
  }, []);

  // Connessione a Discord aperta in anticipo: l'invio non aspetta DNS e TLS.
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = "https://discord.com";
    link.crossOrigin = "anonymous";
    document.head.appendChild(link);
    return () => link.remove();
  }, []);

  const nextNumber = (counter ?? 0) + 1;
  const iconUrl = CREST_ICON;
  const embed = editing
    ? buildEquipmentEmbed(form, { nome: editing.byNome, discordId: editing.by }, editing.number, iconUrl, profile)
    : buildEquipmentEmbed(form, profile, nextNumber, iconUrl);
  const total = deliveryTotal(form);
  const kind = categoriaOf(form.categoria)?.key;
  const live = editing && (recent || []).find((d) => d.number === editing.number);
  const editLeft = editing ? editTimeLeft(live || editing, me, now) : 0;
  const names = useMemo(() => {
    const m = {};
    for (const a of roster || []) m[a.id] = a.nome;
    if (form.discordId && form.nome) m[form.discordId] = form.nome;
    return m;
  }, [roster, form.discordId, form.nome]);

  const getValue = (key) => form[key];
  // il motivo che parte (Discord e database) è la somma delle scelte e del testo libero
  const motivoFinale = motiviJoin(motivi.sel, motivi.altroOn ? motivi.altro : "");
  useEffect(() => {
    setForm((f) => (f.motivo === motivoFinale ? f : { ...f, motivo: motivoFinale }));
  }, [motivoFinale]);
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

  function invalid() {
    const problems = embedProblems(embed);
    if (!form.nome.trim()) return "Indica a chi viene consegnato l'equipaggiamento.";
    if (!kind) return "Scegli la categoria della consegna.";
    if (kind === "supplementare" && !form.motivo.trim()) return "Scegli o scrivi il motivo della richiesta.";
    if (kind === "ritirato" && !form.armadietto.trim()) return "Indica il numero dell'armadietto di deposito.";
    const chosen = form.items.filter((it) => it.oggetto);
    if (!chosen.some((it) => Number(it.quantita) > 0)) return "Scegli almeno un oggetto dall'armeria con una quantità.";
    if (chosen.some((it) => !ARMERIA.some((a) => a.nome === it.oggetto))) return "C'è un oggetto che non si può rilasciare: toglilo.";
    if (new Set(chosen.map((it) => it.oggetto)).size !== chosen.length) return "Ogni oggetto si può rilasciare una sola volta per consegna.";
    const over = chosen.find((it) => Number(it.quantita) > maxQuantita(it.oggetto) || Number(it.quantita) < 1);
    if (over) {
      return maxQuantita(over.oggetto) > 1
        ? `${over.oggetto}: massimo ${maxQuantita(over.oggetto)} colpi per consegna.`
        : `${over.oggetto}: se ne può rilasciare uno solo per consegna.`;
    }
    return problems[0] || null;
  }

  const record = () => ({
    destinatario: { discordId: form.discordId, nome: form.nome, matricola: form.matricola },
    seriale: form.seriale,
    motivo: kind === "supplementare" ? form.motivo : "",
    categoria: form.categoria,
    armadietto: kind === "ritirato" ? form.armadietto.trim().slice(0, 40) : "",
    items: form.items
      .filter((it) => it.oggetto)
      .map((it) => ({ quantita: Number(it.quantita) || 0, oggetto: it.oggetto, prezzo: lineTotal(it) })),
    multa: multaOf(form),
    totale: total,
  });

  function startEdit(d) {
    setEditing(d);
    setForm(formFrom(d));
    const mp = motiviParse(d.motivo);
    setMotivi({ sel: mp.sel, altro: mp.altro, altroOn: Boolean(mp.altro) });
    setStatus(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function stopEdit() {
    setEditing(null);
    setForm(emptyForm());
    setMotivi(MOTIVI_VUOTI);
  }

  async function saveEdit() {
    const problem = invalid();
    if (problem) return setStatus({ kind: "error", text: problem });
    if (!editLeft) return setStatus({ kind: "error", text: "Il tempo per modificare questa consegna è scaduto." });
    const n = editing.number;
    setStatus({ kind: "busy", text: "Salvataggio in corso…" });
    try {
      await updateDoc(doc(db, "hrEquipment", String(n)), {
        ...record(),
        edits: ((live || editing).edits || 0) + 1,
        editedBy: me,
        editedNome: profile.nome,
        editedAt: serverTimestamp(),
      });
    } catch {
      return setStatus({ kind: "error", text: "Modifica non consentita: il tempo è scaduto o l'hai già modificata una volta." });
    }

    const webhook = config?.equipWebhook;
    const messageId = (live || editing).messageId;
    let discordOk = false;
    if (webhook && messageId) {
      try {
        const res = await fetch(webhookMessageUrl(webhook, messageId), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ embeds: [embed], allowed_mentions: { parse: [] } }),
        });
        discordOk = res.ok;
      } catch {
        discordOk = false;
      }
    }
    stopEdit();
    setStatus(
      discordOk
        ? { kind: "ok", text: `Consegna #${n} modificata, anche su Discord.` }
        : {
            kind: "error",
            text: `Consegna #${n} modificata nel registro, ma il messaggio su Discord non è stato aggiornato${
              messageId ? " (webhook cambiato o messaggio eliminato)" : " (consegna inviata prima di questa funzione)"
            }.`,
          }
    );
  }

  // Solo il responsabile: cancella il messaggio su Discord e toglie la
  // consegna dal registro (resta nel database come eliminata).
  async function removeDelivery(d) {
    if (!isOwner) return;
    const link = parseMessageLink(delLink);
    if (!d.messageId && delLink.trim() && !link) {
      return setStatus({ kind: "error", text: "Il link non sembra quello di un messaggio Discord." });
    }
    setConfirmDel(null);
    setDelLink("");
    setStatus({ kind: "busy", text: `Eliminazione della consegna #${d.number}…` });
    const webhook = config?.equipWebhook;
    // Consegne nuove: ID salvato all'invio, nel thread delle consegne.
    // Consegne vecchie: ID e canale dal link incollato; se il messaggio
    // non è in un thread si riprova senza thread_id.
    const targets = d.messageId
      ? [[d.messageId, EQUIP_THREAD_ID]]
      : link
        ? [
            [link.messageId, link.channelId],
            [link.messageId, null],
          ]
        : [];
    let discordOk = false;
    let refused = false;
    for (const [messageId, threadId] of webhook ? targets : []) {
      try {
        const res = await fetch(webhookMessageUrl(webhook, messageId, threadId), { method: "DELETE" });
        if (res.ok || (res.status === 404 && d.messageId)) {
          discordOk = true;
          break;
        }
        if (res.status === 403) refused = true;
      } catch {
        // rete o CORS: si prova il prossimo
      }
    }
    try {
      await updateDoc(doc(db, "hrEquipment", String(d.number)), {
        deleted: true,
        deletedBy: me,
        deletedNome: profile.nome,
        deletedAt: serverTimestamp(),
      });
    } catch {
      return setStatus({ kind: "error", text: `Impossibile eliminare la consegna #${d.number}. Riprova.` });
    }
    if (editing?.number === d.number) stopEdit();
    logAction(profile, "equipaggiamento", `Eliminata la consegna #${d.number}`, {
      detail: `${d.destinatario?.nome || ""} · ${d.categoria || ""}`,
      view: "hr",
    });
    setStatus(
      discordOk
        ? { kind: "ok", text: `Consegna #${d.number} eliminata, anche su Discord.` }
        : {
            kind: "error",
            text: `Consegna #${d.number} eliminata dal registro, ma il messaggio su Discord va cancellato a mano${
              !targets.length
                ? " (consegna inviata prima di questa funzione: la prossima volta incolla il link del messaggio)"
                : refused
                  ? " (il messaggio non è stato inviato da questo webhook)"
                  : " (messaggio non trovato o webhook non raggiungibile)"
            }.`,
          }
    );
  }

  async function send() {
    if (editing) return saveEdit();
    const webhook = config?.equipWebhook;
    if (!webhook) return setStatus({ kind: "error", text: "Webhook non configurato: chiedi al responsabile di impostarlo in Gestione accessi." });
    const problem = invalid();
    if (problem) return setStatus({ kind: "error", text: problem });

    setStatus({ kind: "busy", text: "Invio in corso…" });
    // Registro e Discord partono insieme: il messaggio usa il numero
    // previsto dal contatore e, se nel frattempo un altro addetto ha preso
    // quel numero, viene corretto subito dopo.
    const data = record();
    const guess = nextNumber;
    const webhookUrl = new URL(webhook);
    webhookUrl.searchParams.set("wait", "true");
    webhookUrl.searchParams.set("thread_id", EQUIP_THREAD_ID);
    let motivoRegistro = "";
    let motivoDiscord = "";
    const post = (n) =>
      fetch(webhookUrl.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: WEBHOOK_USERNAME,
          avatar_url: WEBHOOK_AVATAR,
          embeds: [buildEquipmentEmbed(form, profile, n, iconUrl)],
          allowed_mentions: { parse: [] },
        }),
      })
        .then(async (res) => {
          if (res.ok) return String((await res.json().catch(() => ({}))).id || "") || "sent";
          const body = await res.json().catch(() => ({}));
          motivoDiscord = `Discord ${res.status}${body.message ? `: ${body.message}` : ""}`;
          return null;
        })
        .catch((e) => {
          motivoDiscord = `Discord non raggiungibile (${e?.message || "rete"})`;
          return null;
        });
    const reserve = runTransaction(db, async (tx) => {
      const ref = doc(db, "hrConfig", "equipCounter");
      const snap = await tx.get(ref);
      const n = (snap.exists() ? snap.data().value || 0 : 0) + 1;
      tx.set(ref, { value: n, by: profile.discordId, updatedAt: serverTimestamp() });
      tx.set(doc(db, "hrEquipment", String(n)), {
        number: n,
        by: profile.discordId,
        byNome: profile.nome,
        ...data,
        status: "pending",
        createdAt: serverTimestamp(),
      });
      return n;
    }).catch((e) => {
      motivoRegistro = `${e?.code || "errore"}${e?.message ? `: ${String(e.message).slice(0, 140)}` : ""}`;
      return null;
    });

    const [number, posted] = await Promise.all([reserve, post(guess)]);
    let messageId = posted && /^[0-9]{5,25}$/.test(posted) ? posted : "";

    if (number === null) {
      // registro non riuscito: niente messaggio orfano su Discord
      if (messageId) fetch(webhookMessageUrl(webhook, messageId), { method: "DELETE" }).catch(() => {});
      return setStatus({
        kind: "error",
        text: `Impossibile registrare la consegna nel database${motivoRegistro ? ` (${motivoRegistro})` : ""}. Il messaggio su Discord è stato tolto: riprova.${motivoDiscord ? ` Su Discord: ${motivoDiscord}.` : ""}`,
      });
    }

    let ok = posted !== null;
    if (ok && number !== guess) {
      const fixed = { embeds: [buildEquipmentEmbed(form, profile, number, iconUrl)], allowed_mentions: { parse: [] } };
      ok = messageId
        ? await fetch(webhookMessageUrl(webhook, messageId), {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(fixed),
          })
            .then((r) => r.ok)
            .catch(() => false)
        : false;
    }
    updateDoc(doc(db, "hrEquipment", String(number)), {
      status: ok ? "sent" : "error",
      by: profile.discordId,
      ...(messageId ? { messageId } : {}),
    }).catch(() => {});

    if (ok) {
      setStatus({ kind: "ok", text: `Consegna #${number} inviata su Discord.` });
      setForm(emptyForm());
    setMotivi(MOTIVI_VUOTI);
    } else {
      setStatus({
        kind: "error",
        text: `La consegna #${number} è stata registrata ma Discord ha rifiutato l'invio${motivoDiscord ? ` (${motivoDiscord})` : ""}. Controlla il webhook e riprova.`,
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
        {editing ? (
          <div className="hr-editing">
            <PencilLine size={16} strokeWidth={2} />
            <div>
              <strong>Stai modificando la consegna #{editing.number}</strong>
              <small>
                {editLeft === Infinity
                  ? "Come responsabile puoi modificarla quando vuoi."
                  : editLeft
                    ? `Puoi salvare una sola modifica, entro ${minutesLeft(editLeft)}.`
                    : "Il tempo per modificarla è scaduto."}
              </small>
            </div>
            <button type="button" className="btn-ghost" onClick={stopEdit}>
              Annulla modifica
            </button>
          </div>
        ) : null}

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
          {kind === "supplementare" && (
            <div className="hr-motivi">
              <span className="hr-motivi-label">Motivo richiesta <em>(puoi sceglierne più di uno)</em></span>
              <div className="hr-motivi-chips" role="group" aria-label="Motivo richiesta">
                {MOTIVI_SUPPLEMENTARE.map((m) => {
                  const on = motivi.sel.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      className={`hr-motivo${on ? " is-on" : ""}`}
                      aria-pressed={on}
                      onClick={() => setMotivi({ ...motivi, sel: on ? motivi.sel.filter((x) => x !== m) : [...motivi.sel, m] })}
                    >
                      <span aria-hidden="true">{on ? "✓" : "+"}</span>
                      {m}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`hr-motivo${motivi.altroOn ? " is-on" : ""}`}
                  aria-pressed={motivi.altroOn}
                  onClick={() => setMotivi({ ...motivi, altroOn: !motivi.altroOn })}
                >
                  <span aria-hidden="true">{motivi.altroOn ? "✓" : "+"}</span>
                  Altro
                </button>
              </div>
              {motivi.altroOn && (
                <textarea
                  rows={2}
                  placeholder="Scrivi il motivo"
                  value={motivi.altro}
                  onChange={(e) => setMotivi({ ...motivi, altro: e.target.value })}
                />
              )}
            </div>
          )}
        </section>

        <section className="hr-card">
          <h3>Categoria consegna</h3>
          <div className="hr-cats" role="radiogroup" aria-label="Categoria consegna">
            {CATEGORIE_CONSEGNA.map((c) => {
              const on = form.categoria === c.label;
              return (
                <button
                  key={c.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={`hr-cat${on ? " is-active" : ""}`}
                  onClick={() => setValue("categoria", c.label)}
                >
                  <strong>{c.label}</strong>
                  <span>{c.text}</span>
                </button>
              );
            })}
          </div>
          {kind === "ritirato" ? (
            <label>
              <span>N. armadietto di deposito</span>
              <input
                maxLength={40}
                placeholder="es. 27"
                value={form.armadietto}
                onChange={(e) => setValue("armadietto", e.target.value)}
              />
            </label>
          ) : null}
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
            {form.items.map((it, i) => {
              const max = maxQuantita(it.oggetto);
              const taken = new Set(form.items.filter((_, k) => k !== i).map((x) => x.oggetto));
              return (
              <div className="hr-item" key={i}>
                <input
                  type="number"
                  min="1"
                  max={max}
                  value={it.quantita}
                  disabled={max === 1}
                  title={max === 1 ? "Se ne rilascia uno solo per consegna" : `Massimo ${max} colpi`}
                  onChange={(e) => setItem(i, { quantita: e.target.value === "" ? "" : Math.min(max, Math.max(1, Number(e.target.value) || 1)) })}
                  aria-label="Quantità"
                />
                <select
                  value={it.oggetto}
                  onChange={(e) => setItem(i, { oggetto: e.target.value, quantita: Math.min(Number(it.quantita) || 1, maxQuantita(e.target.value)) })}
                  aria-label="Oggetto"
                  className={it.oggetto ? "" : "is-placeholder"}
                >
                  <option value="">Scegli dall&apos;armeria…</option>
                  {it.oggetto && !ARMERIA.some((a) => a.nome === it.oggetto) ? (
                    <option value={it.oggetto} disabled>
                      {it.oggetto} — non rilasciabile
                    </option>
                  ) : null}
                  {ARMERIA.map((a) => (
                    <option key={a.nome} value={a.nome} disabled={taken.has(a.nome)}>
                      {a.nome} — {euro(a.prezzo)}
                      {a.max ? ` cad. (max ${a.max})` : ""}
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
              );
            })}
          </div>
          <div className="hr-items-foot">
            <button
              type="button"
              className="btn-ghost"
              disabled={form.items.length >= ARMERIA.length}
              onClick={() => setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }))}
            >
              <Plus size={14} strokeWidth={2} />
              Aggiungi oggetto
            </button>
            <div className="hr-total">
              {kind === "perso" ? <small>Multa {euro(MULTA_PERDITA)} inclusa ·</small> : null}
              {kind === "ritirato" ? "Valore" : "Totale"} <strong>{euro(total)}</strong>
            </div>
          </div>
          <p className="hr-hint">
            Un solo pezzo per oggetto in ogni consegna; munizioni fino a {MAX_COLPI} colpi. Non si rilasciano:{" "}
            {NON_RILASCIABILI.join(", ")}.
          </p>
        </section>

        <div className="hr-actions">
          {editing ? (
            <>
              <button type="button" className="btn-ghost" onClick={stopEdit}>
                <X size={14} strokeWidth={2} />
                Annulla
              </button>
              <button type="submit" className="btn-accent" disabled={status?.kind === "busy" || !editLeft}>
                <Save size={15} strokeWidth={2} />
                Salva modifiche #{editing.number}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn-ghost" onClick={() => { setForm(emptyForm()); setMotivi(MOTIVI_VUOTI); }}>
                <Trash2 size={14} strokeWidth={2} />
                Svuota
              </button>
              <button type="submit" className="btn-accent" disabled={status?.kind === "busy"}>
                <Send size={15} strokeWidth={2} />
                Invia consegna #{nextNumber}
              </button>
            </>
          )}
        </div>
        {status ? <p className={`hr-status is-${status.kind}`}>{status.text}</p> : null}

        <section className="hr-card">
          <h3>Ultime consegne</h3>
          {recent === null ? (
            <p className="hr-hint">Caricamento…</p>
          ) : recent.length === 0 ? (
            <p className="hr-hint">Nessuna consegna registrata.</p>
          ) : (
            <ul className="hr-recent">
              {recent.map((d) => {
                const left = editTimeLeft(d, me, now);
                return (
                  <li key={d.id} className={editing?.number === d.number ? "is-editing" : ""}>
                    <div>
                      <strong>
                        #{d.number} · {d.destinatario?.nome || "—"}
                      </strong>
                      <small>
                        {d.categoria || "Senza categoria"} · {euro(d.totale || 0)} · {d.byNome} · {fmtTimestamp(d.createdAt)}
                        {d.edits ? ` · modificata${d.editedNome ? ` da ${d.editedNome}` : ""}` : ""}
                      </small>
                    </div>
                    {confirmDel === d.number ? (
                      <div className="hr-recent-actions">
                        {d.messageId ? (
                          <span className="hr-recent-ask">Eliminarla anche su Discord?</span>
                        ) : (
                          <input
                            className="hr-recent-link"
                            autoFocus
                            placeholder="Link del messaggio su Discord"
                            title="Su Discord: tasto destro sul messaggio › Copia link del messaggio"
                            value={delLink}
                            onChange={(e) => setDelLink(e.target.value)}
                          />
                        )}
                        <button type="button" className="btn-ghost is-danger" onClick={() => removeDelivery(d)}>
                          <Trash2 size={13} strokeWidth={2} />
                          Elimina
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => {
                            setConfirmDel(null);
                            setDelLink("");
                          }}
                        >
                          Annulla
                        </button>
                      </div>
                    ) : left || isOwner ? (
                      <div className="hr-recent-actions">
                        {left ? (
                          <button type="button" className="btn-ghost" onClick={() => startEdit(d)} disabled={editing?.number === d.number}>
                            <PencilLine size={13} strokeWidth={2} />
                            Modifica
                            {left !== Infinity ? (
                              <span className="hr-recent-timer">
                                <Clock size={11} strokeWidth={2.2} />
                                {minutesLeft(left)}
                              </span>
                            ) : null}
                          </button>
                        ) : null}
                        {isOwner ? (
                          <button
                            type="button"
                            className="btn-ghost is-danger"
                            title="Elimina la consegna, anche su Discord"
                            aria-label={`Elimina la consegna #${d.number}`}
                            onClick={() => setConfirmDel(d.number)}
                            disabled={status?.kind === "busy"}
                          >
                            <Trash2 size={13} strokeWidth={2} />
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="hr-hint">
            Chi ha compilato una consegna può correggerla una sola volta entro 15 minuti dall&apos;invio: il messaggio su
            Discord si aggiorna da solo.
            {isOwner
              ? " Per eliminare una consegna inviata prima dell'aggiornamento incolla il link del messaggio (su Discord: tasto destro › Copia link del messaggio)."
              : ""}
          </p>
        </section>
      </form>

      <aside className="hr-preview">
        <p className="hr-preview-title">{editing ? `Anteprima modifica #${editing.number}` : "Anteprima su Discord"}</p>
        <div className="hr-preview-canvas">
          <div className="dc-msg-head">
            <img src={WEBHOOK_AVATAR} alt="" />
            <strong>{WEBHOOK_USERNAME}</strong>
            <span className="dc-app">APP</span>
          </div>
          <EmbedPreview embed={embed} names={names} />
        </div>
      </aside>
    </div>
  );
}

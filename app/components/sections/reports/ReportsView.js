"use client";

import { BASE } from "@/lib/base";
import { useEffect, useMemo, useState } from "react";
import AssistenteRapporti from "../assistente/AssistenteRapporti";
import GeminiStar from "../../GeminiStar";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, getDocs, serverTimestamp, setDoc, updateDoc, where } from "@/lib/db";
import { Check, ClipboardList, Copy, FilePen, Link2, ListChecks, Printer, FileText, Inbox, Library, MapPin, Plus, RefreshCw, RotateCcw, Search, Users, X } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { fmtDay, fmtTimestamp, isoDay } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { publish } from "@/lib/notify";
import { esc, md, printHtml } from "@/lib/print";
import { rankLabel } from "@/lib/ranks";
import { stepSwap } from "@/lib/motion";
import { AgentMultiPicker } from "../../ui/AgentSearch";
import { Badge, Dialog, EmptyState, Field, Status } from "../../ui/Kit";
import Markdown from "../../ui/Markdown";
import RichText from "../../ui/RichText";
import { useCollection } from "../../ui/useCollection";
import { sendMail } from "../mail/useMail";
import { CREST_ICON, isOwnerId } from "@/lib/hr";
import { RATINGS, ratingOf } from "@/lib/reviewRatings";
import EmbedPreview from "../../hr/EmbedPreview";
import { useAccess } from "../../hr/useHr";
import { SHEET_ERRORS, WEBAPP_RE, callSheet } from "../promotions/useSheet";
import { FORM_SCRIPT_VERSION, useFormReports, useReportForm } from "./useReportForm";
import ServiceEmbed from "./ServiceEmbed";
import { dataServizio, deskLabel, oreTotali } from "@/lib/reportEmbed";

// Il "Rapporto di servizio" va anche nel MODULO RAPPORTO DI SERVIZIO
// (Google Moduli), tramite lo script del modulo (apps-script/ModuloRapporti.gs).
const SERVICE_TYPE = "Rapporto di servizio";
const FORM_ERRORS = {
  ...SHEET_ERRORS,
  unauthorized: "il modulo non ti riconosce: rifai l'accesso con Discord",
  data_non_valida: "la data del servizio non è valida",
  eventi_mancanti: "manca la descrizione degli eventi",
  campo_mancante: "il modulo chiede un campo obbligatorio che manca",
  qualifica_non_nel_modulo: "la tua qualifica non è tra le scelte del modulo",
  unknown_action: "lo script del modulo va aggiornato all'ultima versione",
  non_autorizzato: "non puoi cambiare questa valutazione",
  gia_modificata: "la valutazione è già stata modificata una volta",
  tempo_scaduto: "sono passati più di 15 minuti dalla revisione",
  bot_mancante: "il bot di Discord non è ancora configurato nello script del modulo (DR_BOT_TOKEN)",
  bot_senza_accesso: "il bot non vede il canale dei rapporti: invitalo nel server e dagli i permessi",
  non_revisore: "Discord non ti riconosce come Addetto o Funzionario",
  proprio_rapporto: "non puoi revisionare un tuo rapporto",
  rapporto_non_trovato: "il rapporto non è nel Modulo Rapporto di Servizio",
  messaggio_non_trovato: "non ho trovato il messaggio del rapporto nel canale Discord",
  discord_errore: "Discord (o il worker dei rapporti) ha rifiutato il messaggio",
  worker_mancante: "nello script del modulo manca CLOUDFLARE_WORKER_URL",
  valutazione_non_valida: "valutazione non valida",
  lista_vuota: "nessun rapporto selezionato",
  lista_troppo_lunga: "al massimo 10 rapporti per correzione multipla",
};

// Errori dello script che bloccano la revisione: gli altri (bot non
// configurato, messaggio non trovato…) salvano lo stesso l'esito.
const REVIEW_BLOCKING = ["non_revisore", "proprio_rapporto", "valutazione_non_valida", "unauthorized", "non_autorizzato", "gia_modificata", "tempo_scaduto", "lista_vuota", "lista_troppo_lunga", "rapporto_non_trovato"];
const MAX_LIST = 10;

// Chi ha revisionato può correggere la valutazione una sola volta entro 15
// minuti; il responsabile può annullarla sempre (regole in firestore.rules).
const EDIT_WINDOW = 15 * 60000;
const tsMs = (t) => t?.toMillis?.() || 0;
const msgIdOf = (url) => (/\/(\d{15,21})$/.exec(url || "") || [])[1] || "";
const REVIEWED = ["approved", "revise", "rejected"];

// Valutazione + note: la usano i rapporti della dashboard e quelli del modulo.
function ReviewPanel({ busy, onSubmit, initial = null, onCancel = null }) {
  const [rating, setRating] = useState(initial?.rating || "");
  const [note, setNote] = useState(initial?.note || "");
  return (
    <div className="rv-panel">
      <p className="rv-title">{initial ? "Modifica la valutazione (una sola volta)" : "Valutazione"}</p>
      <div className="rv-options" role="radiogroup" aria-label="Valutazione">
        {RATINGS.map((r) => (
          <button
            key={r.key}
            type="button"
            role="radio"
            aria-checked={rating === r.key}
            className={`rv-option tone-${r.tone}${rating === r.key ? " is-on" : ""}`}
            onClick={() => setRating(r.key)}
          >
            <span aria-hidden="true">{r.emoji}</span>
            {r.label}
          </button>
        ))}
      </div>
      <textarea rows={3} maxLength={1000} placeholder="Note aggiuntive (facoltative)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="hr-actions">
        {onCancel ? (
          <button type="button" className="btn-ghost" disabled={busy} onClick={onCancel}>
            Annulla
          </button>
        ) : null}
        <button type="button" className="btn-accent" disabled={busy || !rating} onClick={() => onSubmit(ratingOf(rating), note.trim())}>
          <Check size={14} strokeWidth={2.2} />
          {initial ? "Salva modifica" : "Invia revisione"}
        </button>
      </div>
    </div>
  );
}

function ReviewNote({ by, at, rating, note, url, edited = false, canEdit = false, canAnnul = false, busy = false, onEdit, onAnnul }) {
  const r = ratingOf(rating);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!canEdit) return undefined;
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, [canEdit]);
  const left = canEdit ? Math.max(0, tsMs(at) + EDIT_WINDOW - now) : 0;
  return (
    <div className="rec-card-note">
      {r ? (
        <p className="rv-result">
          <span aria-hidden="true">{r.emoji}</span> {r.label}
          {edited ? <em className="rv-edited"> · modificata</em> : null}
        </p>
      ) : null}
      <strong>{by}</strong> · {fmtTimestamp(at)}
      {url ? (
        <>
          {" · "}
          <a href={url} target="_blank" rel="noreferrer">
            su Discord
          </a>
        </>
      ) : null}
      {note ? <p>{note}</p> : null}
      {(canEdit && left > 0) || canAnnul ? (
        <div className="rv-actions">
          {canEdit && left > 0 ? (
            <button type="button" className="btn-ghost is-small" disabled={busy} onClick={onEdit}>
              <FilePen size={13} strokeWidth={2} />
              Modifica valutazione · ancora {Math.ceil(left / 60000)} min
            </button>
          ) : null}
          {canAnnul ? (
            <button type="button" className="btn-ghost is-small is-danger" disabled={busy} onClick={onAnnul}>
              <RotateCcw size={13} strokeWidth={2} />
              Annulla valutazione
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const statusBadge = (status, rating) => {
  const r = ratingOf(rating);
  if (r) return <Badge tone={r.tone}>{`${r.emoji} ${r.label.replace(/^Rapporto /, "")}`}</Badge>;
  const st = REPORT_STATUS[status] || REPORT_STATUS.submitted;
  return <Badge tone={st.tone}>{st.label}</Badge>;
};

export const REPORT_TYPES = [
  "Rapporto di servizio",
  "Relazione di intervento",
  "Verbale di arresto",
  "Verbale di sequestro",
  "Verbale di fermo",
  "Rapporto incidente stradale",
];

export const REPORT_STATUS = {
  submitted: { label: "In revisione", tone: "warn" },
  revise: { label: "Da correggere", tone: "info" },
  approved: { label: "Approvato", tone: "ok" },
  rejected: { label: "Respinto", tone: "danger" },
};

export const reportCode = (r) => `R-${r.id.slice(0, 6).toUpperCase()}`;

// Percentuale di rapporti compilati con il sistema automatico, dai rapporti inviati dalla dashboard.
function useModoUso(attivo) {
  const [uso, setUso] = useState(null);
  useEffect(() => {
    if (!attivo) return undefined;
    let vivo = true;
    getDocs(collection(db, "reports"))
      .then((snap) => {
        let auto = 0;
        let man = 0;
        snap.forEach((d) => {
          const m = d.data().modo;
          if (m === "assistente") auto++;
          else if (m === "manuale") man++;
        });
        const tot = auto + man;
        if (vivo) setUso({ tot, pctAuto: tot ? Math.round((auto / tot) * 100) : 0 });
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [attivo]);
  return uso;
}

function Editor({ profile, roster, report, prefill, onClose }) {
  const editing = Boolean(report);
  const init = report || prefill || {};
  const [type, setType] = useState(init.type || REPORT_TYPES[0]);
  const [title, setTitle] = useState(init.title || "");
  const [date, setDate] = useState(init.date || isoDay());
  const [place, setPlace] = useState(init.place || "");
  const [involved, setInvolved] = useState(init.involved || []);
  const [body, setBody] = useState(init.body || "");
  const [start, setStart] = useState(init.start || "");
  const [end, setEnd] = useState(init.end || "");
  const [desk, setDesk] = useState(init.desk || "");
  const [status, setStatus] = useState(null);
  // nuovo rapporto: prima si sceglie se compilarlo da zero o con l'Assistente (DragonFire)
  const [modo, setModo] = useState(editing || prefill ? "manuale" : null);
  const [origine, setOrigine] = useState(report?.modo || prefill?.modo || "");
  const uso = useModoUso(modo === null);
  const [schema, setSchema] = useState(null);
  const formConfig = useReportForm();
  const formUrl = formConfig?.webAppUrl || "";
  const isService = type === SERVICE_TYPE;
  // con l'Assistente la finestra si allarga: dati a sinistra, eventi e anteprima a destra (niente scroll in basso)
  const ampio = isService && modo === "assistente";
  const colonne = ampio || editing; // anche la correzione: dati a sinistra, testo a destra
  const deskItem = schema?.items?.find((it) => it.campo === "desk") || null;

  // domande del modulo (per le scelte della fascia desk)
  useEffect(() => {
    if (!isService || !formUrl || !profile.accessToken || schema) return;
    callSheet(formUrl, profile.accessToken, { action: "schemaRapporto" }).then((r) => setSchema(r.ok ? r : { items: [] }));
  }, [isService, formUrl, profile.accessToken, schema]);

  async function save() {
    const finalTitle = title.trim() || (isService ? `Servizio del ${fmtDay(date)}` : "");
    if (!finalTitle) return setStatus({ kind: "error", text: "Scrivi un titolo." });
    if (isService && (!start || !end)) return setStatus({ kind: "error", text: "Indica l'orario di inizio e di fine servizio." });
    if (isService && deskItem?.required && !desk) return setStatus({ kind: "error", text: "Indica la fascia oraria del servizio desk." });
    if (!body.trim()) return setStatus({ kind: "error", text: "Il rapporto è vuoto." });
    setStatus({ kind: "busy", text: "Invio in corso…" });
    const data = {
      type,
      title: finalTitle.slice(0, 120),
      date,
      place: place.trim().slice(0, 120),
      involved,
      body: body.trim().slice(0, 12000),
      start: isService ? start : "",
      end: isService ? end : "",
      desk: isService ? desk.slice(0, 60) : "",
      status: "submitted",
      updatedAt: serverTimestamp(),
      ...(editing ? {} : { modo: origine || "manuale" }),
    };
    try {
      if (editing) {
        await updateDoc(doc(db, "reports", report.id), { ...data, revision: (report.revision || 1) + 1 });
      } else {
        await addDoc(collection(db, "reports"), {
          ...data,
          by: profile.discordId,
          nome: profile.nome,
          matricola: profile.matricola || "",
          qualifica: profile.qualifica || "",
          revision: 1,
          createdAt: serverTimestamp(),
        });
      }
      publish(profile, {
        kind: "rapporto",
        to: ["managers"],
        title: `${editing ? "Rapporto corretto" : "Nuovo rapporto"} da revisionare: ${data.title}`,
        text: `${type} · ${profile.nome}`,
        view: "rapporti",
        discord: false,
      });
      let note = "";
      if (isService && !editing) {
        if (!formUrl || !profile.accessToken) {
          note = " Il modulo Google non è ancora collegato: inviato solo nella dashboard.";
        } else {
          setStatus({ kind: "busy", text: "Invio al Modulo Rapporto di Servizio…" });
          const r = await callSheet(formUrl, profile.accessToken, { action: "rapporto", data: date, inizio: start, fine: end, desk, eventi: data.body });
          note = r.ok
            ? " Inviato anche nel Modulo Rapporto di Servizio."
            : ` Non è stato possibile inviarlo al Modulo Rapporto di Servizio (${FORM_ERRORS[r.error] || r.error || "errore"}): compilalo a mano.`;
        }
      }
      onClose((editing ? "Rapporto corretto e inviato di nuovo in revisione." : "Rapporto inviato in revisione.") + note);
    } catch {
      setStatus({ kind: "error", text: "Invio non riuscito. Riprova tra poco." });
    }
  }

  if (modo === null) {
    return (
      <Dialog title="Nuovo rapporto" kicker="Rapporto di Servizio" onClose={() => onClose()} wide>
        <p className="rp-scelta-intro">Come vuoi compilare il rapporto?</p>
        <div className="rp-scelta">
          <button type="button" className="rp-scelta-card is-ai" onClick={() => { setType(SERVICE_TYPE); setOrigine("assistente"); setModo("assistente"); }}>
            <span className="rp-scelta-tag">Beta</span>
            <span className="rp-scelta-icona">
              <GeminiStar size={28} />
            </span>
            <strong>Genera con il sistema</strong>
            <span>Scegli il reparto, tocca le frasi rapide e il rapporto si scrive da solo, con orari e anteprima in tempo reale.</span>
            <ul>
              <li>Frasi pronte per ogni reparto</li>
              <li>Orari di inizio e fine automatici</li>
              <li>Modificabile prima dell'invio</li>
            </ul>
            <span className="rp-scelta-footer">
              <span className="rp-scelta-anello">
                <img src={`${BASE}/dragonfire.png`} alt="DragonFire" width={24} height={24} />
              </span>
              <small className="rp-scelta-firma">Sistema di Automazione Rapporti by DragonFire</small>
            </span>
          </button>
          <button type="button" className="rp-scelta-card" onClick={() => { setOrigine("manuale"); setModo("manuale"); }}>
            <span className="rp-scelta-icona">
              <FilePen size={22} strokeWidth={1.8} />
            </span>
            <strong>Da zero</strong>
            <span>Scrivi tutto a mano, senza aiuti: tipo, titolo, luogo e testo del rapporto.</span>
            <ul>
              <li>Qualsiasi tipo di rapporto</li>
              <li>Pieno controllo del testo</li>
            </ul>
          </button>
        </div>
        <div className="rp-uso">
          {uso && uso.tot >= 5 ? (
            <>
              <div className="rp-uso-titolo">Come vengono compilati i rapporti</div>
              <div className="rp-uso-barra" role="img" aria-label={`Con il sistema ${uso.pctAuto}%, da zero ${100 - uso.pctAuto}%`}>
                <span style={{ width: `${uso.pctAuto}%` }} />
              </div>
              <div className="rp-uso-legenda">
                <span>
                  <i className="is-auto" /> Con il sistema <b>{uso.pctAuto}%</b>
                </span>
                <span>
                  <i /> Da zero <b>{100 - uso.pctAuto}%</b>
                </span>
                <em>su {uso.tot} rapporti</em>
              </div>
            </>
          ) : (
            <div className="rp-uso-titolo">Le percentuali di utilizzo compariranno dopo i primi rapporti.</div>
          )}
        </div>
      </Dialog>
    );
  }

  const testoRapporto = (
<RichText
          label={isService ? "Elenco e descrizione dettagliata degli eventi" : "Descrizione dei fatti"}
          value={body}
          onChange={setBody}
          rows={ampio ? 7 : editing ? 20 : 12}
          max={12000}
          placeholder={
            isService
              ? "[16:46] Entro in servizio\n[16:57] Apro il desk\n[17:41] Esco dal servizio"
              : "Ricostruisci i fatti in ordine: orario, persone, azioni svolte, esito."
          }
        />
  );

  const azioni = (
    <>
      <Status status={status} />
      <div className="hr-actions">
        <button type="button" className="btn-ghost" onClick={() => onClose()}>
          Annulla
        </button>
        <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
          <FileText size={14} strokeWidth={2} />
          {editing ? "Invia correzione" : "Invia in revisione"}
        </button>
      </div>
    </>
  );

  return (
    <Dialog title={editing ? `Correggi ${reportCode(report)}` : "Nuovo rapporto"} kicker="Rapporto di Servizio" onClose={() => onClose()} wide xwide={ampio ? true : editing ? "m" : false}>
      <div className={`hr-card is-plain${colonne ? " rp-ed" : ""}`}>
        {editing && report.reviewNote ? <p className="rec-card-note">Nota del revisore: “{report.reviewNote}”</p> : null}
        <div className="rp-ed-meta">
        <div className="grid-2">
          <Field label="Tipo">
            <select value={type} onChange={(e) => setType(e.target.value)}>
              {REPORT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Field>
          <Field label={isService ? "Data del servizio" : "Data dei fatti"}>
            <input type="date" value={date} max={isoDay()} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        {isService ? (
          <div className="grid-3">
            <Field label="Inizio servizio">
              <input type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Fine servizio">
              <input type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
            <Field label={`Fascia servizio desk${deskItem?.required ? "" : " (facoltativa)"}`}>
              {deskItem?.choices?.length ? (
                <select value={desk} onChange={(e) => setDesk(e.target.value)}>
                  <option value="">Nessuna</option>
                  {deskItem.choices.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              ) : (
                <input maxLength={60} placeholder="es. 16:57–17:41" value={desk} onChange={(e) => setDesk(e.target.value)} />
              )}
            </Field>
          </div>
        ) : null}
        {isService && !editing ? (
          <p className="hr-hint">
            {formUrl
              ? "Quando lo invii, il rapporto va anche nel Modulo Rapporto di Servizio con nome, matricola e qualifica presi dal foglio del personale."
              : "Il collegamento al Modulo Rapporto di Servizio non è ancora attivo: il rapporto resta nella dashboard."}
          </p>
        ) : null}
        <Field label={isService ? "Titolo (facoltativo)" : "Titolo"}>
          <input
            maxLength={120}
            placeholder={isService ? `Servizio del ${fmtDay(date)}` : "es. Arresto per rapina in via Roma"}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </Field>
        <Field label="Luogo">
          <input maxLength={120} value={place} onChange={(e) => setPlace(e.target.value)} />
        </Field>
        <Field label="Agenti coinvolti">
          <AgentMultiPicker roster={(roster || []).filter((a) => a.id !== profile.discordId)} value={involved} onChange={setInvolved} />
        </Field>
        {colonne ? azioni : null}
        </div>
        <div className="rp-ed-main">
        {isService && modo === "assistente" ? (
          <details className="ar-dettagli" open>
            <summary>Genera gli eventi con l'Assistente Rapporti</summary>
            <AssistenteRapporti
              embedded
              extraRight={testoRapporto}
              onApply={(r) => {
                setBody(r.body);
                if (r.start) setStart(r.start);
                if (r.end) setEnd(r.end);
                if (r.desk) setDesk(r.desk);
              }}
            />
          </details>
        ) : null}
        {ampio ? null : testoRapporto}
        {colonne ? null : azioni}
        </div>
      </div>
    </Dialog>
  );
}

function Detail({ report: r, profile, reviewer, nameOf, batchVoci, onClose, onEdit }) {
  const me = profile.discordId;
  const st = REPORT_STATUS[r.status] || REPORT_STATUS.submitted;
  const [status, setStatus] = useState(null);
  const formConfig = useReportForm();
  const formUrl = formConfig?.webAppUrl || "";

  async function review(rating, note) {
    setStatus({ kind: "busy", text: "Salvataggio…" });
    let discordUrl = "";
    let warn = "";
    if (r.type === SERVICE_TYPE && formUrl) {
      setStatus({ kind: "busy", text: "Pubblicazione della revisione su Discord…" });
      const res = await callSheet(formUrl, profile.accessToken, {
        action: "revisione",
        valutazione: rating.key,
        note,
        match: { discordId: r.by, data: r.date, inizio: r.start, fine: r.end },
      });
      if (!res.ok && REVIEW_BLOCKING.includes(res.error)) return setStatus({ kind: "error", text: `Revisione non inviata: ${FORM_ERRORS[res.error] || res.error}.` });
      if (res.ok) discordUrl = res.url || "";
      else warn = FORM_ERRORS[res.error] || res.error || "errore";
    }
    try {
      await updateDoc(doc(db, "reports", r.id), {
        status: rating.status,
        rating: rating.key,
        reviewedBy: me,
        reviewedNome: profile.nome,
        reviewNote: note.slice(0, 1000),
        discordUrl: discordUrl.slice(0, 200),
        reviewEdits: 0,
        reviewedAt: serverTimestamp(),
      });
      logAction(profile, "rapporti", `Rapporto ${reportCode(r)} di ${r.nome}: ${rating.label}`, { detail: r.title, view: "rapporti", param: r.id });
      sendMail(
        profile,
        [r.by],
        `Rapporto ${reportCode(r)}: ${rating.label}`,
        `Il tuo rapporto **${r.title}** (${r.type}) è stato revisionato: ${rating.emoji} **${rating.label}**.${note ? `\n\n> ${note}` : ""}${
          rating.status === "revise" ? "\n\nAprilo in *Rapporto di Servizio* per correggerlo e inviarlo di nuovo." : ""
        }`
      );
      onClose(warn ? `Revisione salvata, ma la risposta su Discord non è partita: ${warn}.` : discordUrl ? "Revisione salvata e pubblicata su Discord." : "Revisione salvata.");
    } catch {
      setStatus({ kind: "error", text: "Operazione non riuscita." });
    }
  }

  const [editingReview, setEditingReview] = useState(false);
  const match = { discordId: r.by, data: r.date, inizio: r.start, fine: r.end };
  const onDiscord = r.type === SERVICE_TYPE && formUrl;

  async function editReview(rating, note) {
    setStatus({ kind: "busy", text: "Salvataggio della modifica…" });
    let discordUrl = r.discordUrl || "";
    let warn = "";
    if (onDiscord) {
      const lista = r.batch ? batchVoci(r.batch).map((v) => (v.key === r.id ? { ...v, valutazione: rating.key, note, modificata: true } : v)) : null;
      const res = await callSheet(formUrl, profile.accessToken, { action: "revisione", modifica: true, reviewDoc: `reports/${r.id}`, messageId: msgIdOf(r.discordUrl), valutazione: rating.key, note, match, lista });
      if (!res.ok && REVIEW_BLOCKING.includes(res.error)) return setStatus({ kind: "error", text: `Modifica non salvata: ${FORM_ERRORS[res.error] || res.error}.` });
      if (res.ok) discordUrl = res.url || discordUrl;
      else warn = FORM_ERRORS[res.error] || res.error || "errore";
    }
    try {
      await updateDoc(doc(db, "reports", r.id), {
        status: rating.status,
        rating: rating.key,
        reviewNote: note.slice(0, 1000),
        discordUrl: discordUrl.slice(0, 200),
        reviewEdits: 1,
        reviewEditedBy: me,
        reviewEditedAt: serverTimestamp(),
      });
      logAction(profile, "rapporti", `Modificata la valutazione di ${reportCode(r)}: ${rating.label}`, { detail: r.title, view: "rapporti", param: r.id });
      onClose(warn ? `Valutazione modificata, ma su Discord non è stata aggiornata: ${warn}.` : "Valutazione modificata.");
    } catch {
      setStatus({ kind: "error", text: "Modifica non riuscita: è possibile una sola volta entro 15 minuti." });
    }
  }

  async function annulReview() {
    if (!window.confirm("Annullare la valutazione? Il rapporto torna da revisionare.")) return;
    setStatus({ kind: "busy", text: "Annullamento…" });
    let warn = "";
    if (onDiscord) {
      const rimanenti = r.batch ? batchVoci(r.batch).filter((v) => v.key !== r.id) : [];
      const res = await callSheet(formUrl, profile.accessToken, { action: "annullaRevisione", messageId: msgIdOf(r.discordUrl), match, rimanenti, revisore: r.reviewedBy });
      if (!res.ok && REVIEW_BLOCKING.includes(res.error)) return setStatus({ kind: "error", text: `Annullamento non riuscito: ${FORM_ERRORS[res.error] || res.error}.` });
      if (!res.ok) warn = FORM_ERRORS[res.error] || res.error || "errore";
    }
    try {
      await updateDoc(doc(db, "reports", r.id), {
        status: "submitted",
        rating: "",
        reviewNote: "",
        discordUrl: "",
        reviewEdits: 0,
        annulledBy: me,
        annulledAt: serverTimestamp(),
      });
      logAction(profile, "rapporti", `Annullata la valutazione di ${reportCode(r)}`, { detail: r.title, view: "rapporti", param: r.id });
      onClose(warn ? `Valutazione annullata, ma su Discord non è stato possibile: ${warn}.` : "Valutazione annullata: il rapporto è di nuovo da revisionare.");
    } catch {
      setStatus({ kind: "error", text: "Annullamento non riuscito." });
    }
  }

  const reviewed = REVIEWED.includes(r.status);
  const annulled = r.status === "submitted" && tsMs(r.annulledAt) >= tsMs(r.reviewedAt) && tsMs(r.annulledAt) > 0;

  return (
    <Dialog title={r.title} kicker={`${reportCode(r)} · ${r.type}`} onClose={onClose} wide>
      <div className="report">
        <div className="report-meta">
          {statusBadge(r.status, r.rating)}
          <span>
            <FileText size={13} strokeWidth={1.9} /> {r.nome} · {rankLabel(r.qualifica)}
          </span>
          <span>{fmtDay(r.date, { weekday: true })}</span>
          {r.place ? (
            <span>
              <MapPin size={13} strokeWidth={1.9} /> {r.place}
            </span>
          ) : null}
          {r.revision > 1 ? <span>Revisione n. {r.revision}</span> : null}
        </div>
        {r.involved?.length ? (
          <p className="report-involved">
            <Users size={13} strokeWidth={1.9} /> Coinvolti: {r.involved.map(nameOf).join(", ")}
          </p>
        ) : null}
        {r.type === SERVICE_TYPE ? <ServiceEmbed {...reportProps(r)} /> : <Markdown className="report-body" text={r.body} />}
        {r.reviewedNome && !annulled ? (
          <ReviewNote
            by={r.reviewedNome}
            at={r.reviewedAt}
            rating={r.rating}
            note={r.reviewNote}
            url={r.discordUrl}
            edited={r.reviewEdits > 0}
            canEdit={reviewed && r.reviewedBy === me && !(r.reviewEdits > 0) && !editingReview}
            canAnnul={reviewed && isOwnerId(me)}
            busy={status?.kind === "busy"}
            onEdit={() => setEditingReview(true)}
            onAnnul={annulReview}
          />
        ) : null}
        {editingReview ? (
          <ReviewPanel busy={status?.kind === "busy"} initial={{ rating: r.rating, note: r.reviewNote }} onCancel={() => setEditingReview(false)} onSubmit={editReview} />
        ) : null}
        {reviewer && r.status === "submitted" && r.by !== me ? <ReviewPanel busy={status?.kind === "busy"} onSubmit={review} /> : null}
        <div className="hr-actions">
          <button
            type="button"
            className="btn-ghost is-small"
            onClick={() =>
              printHtml(
                `${reportCode(r)} ${r.title}`,
                `<p class="meta"><span>Polizia di Stato · IPRP XI</span><span>${esc(reportCode(r))}</span><span>${esc(r.type)}</span></p><h1>${esc(r.title)}</h1><p class="meta"><span>Redatto da ${esc(
                  r.nome
                )} (${esc(r.matricola)}, ${esc(rankLabel(r.qualifica))})</span><span>Fatti del ${esc(fmtDay(r.date))}</span>${r.place ? `<span>${esc(r.place)}</span>` : ""}<span>Stato: ${esc(
                  st.label
                )}</span></p>${r.involved?.length ? `<p><b>Agenti coinvolti:</b> ${esc(r.involved.map(nameOf).join(", "))}</p>` : ""}<div class="box">${md(r.body)}</div>${
                  r.reviewedNome ? `<p class="meta"><span>Revisionato da ${esc(r.reviewedNome)} il ${esc(fmtTimestamp(r.reviewedAt))}</span></p>${r.reviewNote ? `<p><i>${esc(r.reviewNote)}</i></p>` : ""}` : ""
                }`
              )
            }
          >
            <Printer size={13} strokeWidth={2} />
            Stampa / PDF
          </button>
        </div>
        {r.by === me && r.status === "revise" ? (
          <div className="hr-actions">
            <button type="button" className="btn-accent" onClick={() => onEdit(r)}>
              <FilePen size={14} strokeWidth={2} />
              Correggi e invia di nuovo
            </button>
          </div>
        ) : null}
        <Status status={status} />
      </div>
    </Dialog>
  );
}


const FORM_EDIT_URL = "https://docs.google.com/forms/d/1CGcFvVOVO2gfpik25VdGyqe6jqvm-c3HVMlVfBWDeSI/edit";

// Solo il responsabile: URL dell'app web dello script del modulo.
function FormConnect({ profile, current }) {
  const [url, setUrl] = useState(current || "");
  const [status, setStatus] = useState(null);
  const [copied, setCopied] = useState(false);

  async function copyScript() {
    try {
      const text = await (await fetch(`${BASE}/apps-script-modulo-rapporti.txt`, { cache: "no-store" })).text();
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setStatus({ kind: "error", text: "Copia non riuscita: il codice è nel file apps-script/ModuloRapporti.gs del progetto." });
    }
  }

  async function save() {
    const clean = url.trim();
    if (!WEBAPP_RE.test(clean))
      return setStatus({ kind: "error", text: "Incolla l'URL dell'app web: inizia con https://script.google.com/macros/s/ e finisce con /exec." });
    setStatus({ kind: "busy", text: "Verifica del collegamento…" });
    const res = await callSheet(clean, profile.accessToken, { action: "schemaRapporto" });
    if (!res.ok && /auth\/forms|autorizzazion|authorization/i.test(res.error || ""))
      return setStatus({
        kind: "error",
        text: "Lo script non ha ancora il permesso di usare il modulo: nell'editor di script esegui provaDashboard e, nella schermata di Google, spunta “Seleziona tutto” prima di Continua. Poi riprova.",
      });
    if (!res.ok) return setStatus({ kind: "error", text: `Il modulo ha risposto: ${FORM_ERRORS[res.error] || res.error}` });
    try {
      await setDoc(doc(db, "reportConfig", "main"), { webAppUrl: clean, updatedBy: profile.discordId, updatedAt: serverTimestamp() });
      logAction(profile, "impostazioni", "Collegato il Modulo Rapporto di Servizio");
      setStatus({ kind: "ok", text: `Collegato: ${res.items.length} domande del modulo riconosciute.` });
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <section className="hr-card promo-connect">
      <h3>
        <Link2 size={16} strokeWidth={1.9} />
        Collegamento al Modulo Rapporto di Servizio
      </h3>
      <ol className="promo-steps">
        <li>
          Apri il{" "}
          <a href={FORM_EDIT_URL} target="_blank" rel="noreferrer">
            modulo in modifica
          </a>{" "}
          → <b>⋮ › Editor di script</b>.
        </li>
        <li>
          Aggiungi un file (<b>+ › Script</b>) chiamato “Dashboard” e incolla il codice{" "}
          <button type="button" className="link-btn promo-copy" onClick={copyScript}>
            <Copy size={12} strokeWidth={2} />
            {copied ? "copiato!" : "copia il codice"}
          </button>
          , senza toccare quello già presente (sendToDiscord resta com&apos;è). Salva.
        </li>
        <li>
          Scegli la funzione <b>provaDashboard</b>, premi <b>Esegui</b> e autorizza.
        </li>
        <li>
          <b>Esegui il deployment › Nuovo deployment › App web</b>: esegui come <b>Me</b>, accesso <b>Chiunque</b>. Copia l&apos;URL che
          finisce con <code>/exec</code>.
        </li>
      </ol>
      <Field label="URL dell'app web del modulo">
        <input placeholder="https://script.google.com/macros/s/…/exec" value={url} onChange={(e) => setUrl(e.target.value)} />
      </Field>
      <Status status={status} />
      <div className="hr-actions">
        <button type="button" className="btn-accent" onClick={save} disabled={status?.kind === "busy"}>
          <Check size={14} strokeWidth={2.2} />
          Verifica e collega
        </button>
      </div>
    </section>
  );
}


const reportProps = (r) => ({
  nome: r.nome,
  matricola: r.matricola,
  qualifica: r.qualifica,
  discordId: r.by,
  data: r.date,
  inizio: r.start,
  fine: r.end,
  desk: r.desk,
  eventi: r.body,
  at: r.updatedAt?.toMillis?.() || null,
});

const formProps = (f) => ({
  nome: f.nome,
  matricola: f.matricola,
  qualifica: f.qualifica,
  discordId: f.discordId,
  data: f.data,
  inizio: f.inizio,
  fine: f.fine,
  desk: f.desk,
  eventi: f.eventi,
  at: Date.parse(f.at) || null,
});

// Elenco unico: rapporti della dashboard e risposte del modulo. I rapporti
// di servizio hanno la grafica dell'embed di Discord.
function Feed({ items, onOpen, showAuthor = true, select = null }) {
  return (
    <ul className="rec-list rec-grid">
      {items.map((it) => {
        const badge = statusBadge(it.status, it.kind === "form" ? it.review?.rating : it.r.rating);
        if (it.kind === "form" || it.r.type === SERVICE_TYPE) {
          const can = select && select.can(it);
          const on = can && select.selected.has(it.id);
          return (
            <li
              key={it.id}
              className={`sr-item${select ? (can ? " is-selectable" : " is-dim") : ""}${on ? " is-selected" : ""}`}
              onClick={() => (select ? can && select.toggle(it.id) : onOpen(it.id))}
            >
              {select && can ? (
                <span className="sel-box" aria-hidden="true">
                  {on ? <Check size={14} strokeWidth={3} /> : null}
                </span>
              ) : null}
              <ServiceEmbed compact number={it.n || null} {...(it.kind === "form" ? formProps(it.f) : reportProps(it.r))} aside={badge} />
            </li>
          );
        }
        const r = it.r;
        return (
          <li key={it.id} className="rec-card is-clickable" onClick={() => onOpen(it.id)}>
            <div className="rec-card-head">
              <div>
                <span className="rec-code">
                  {reportCode(r)} · {r.type}
                </span>
                <strong>{r.title}</strong>
              </div>
              {badge}
            </div>
            <div className="rec-card-meta">
              {showAuthor ? <span>{r.nome}</span> : null}
              <span>{fmtDay(r.date)}</span>
              {r.place ? <span>{r.place}</span> : null}
              {r.involved?.length ? <span>+{r.involved.length} coinvolti</span> : null}
              <span>Aggiornato il {fmtTimestamp(r.updatedAt)}</span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Correzione multipla: valutazione e note per ogni rapporto scelto, poi un
// solo embed su Discord con le correzioni separate da una linea.
const DIVIDER = "━━━━━━━━━━━━━━━━━━━━━━";
const itemInfo = (it) => (it.kind === "form" ? formProps(it.f) : reportProps(it.r));
const itemVoce = (it, valutazione, note) =>
  it.kind === "form"
    ? { responseId: it.f.id, valutazione, note }
    : { match: { discordId: it.r.by, data: it.r.date, inizio: it.r.start, fine: it.r.end }, valutazione, note };
const servizioText = (p) => `Servizio del ${dataServizio(p.data)}${p.inizio || p.fine ? ` · ${p.inizio || "?"} – ${p.fine || "?"} · ${oreTotali(p.inizio, p.fine)}` : ""}`;

function listEmbed(me, rows) {
  const blocks = rows.map(({ it, rating, note }) => {
    const p = itemInfo(it);
    const r = ratingOf(rating);
    return [
      `**📄 Rapporto ${it.n ? `N° ${it.n}` : ""}** · ${p.discordId ? `<@${p.discordId}>` : p.nome || "—"}`,
      `**Servizio:** ${servizioText(p).replace(/^Servizio del /, "del ")}`,
      `**Valutazione:** ${r ? `${r.emoji}   -  ${r.label}` : "—"}`,
      `**Note Aggiuntive:** ${note.trim().slice(0, 300) || "Nessuna"}`,
    ].join("\n");
  });
  const ids = rows.map(({ it }) => (it.n ? `N° ${it.n}` : "")).filter(Boolean);
  return {
    color: 0x3498db,
    author: { name: "Rapporto di Servizio - IPRP XI", icon_url: CREST_ICON },
    title: "REVISIONE RAPPORTI DI SERVIZIO",
    description: `**Revisionato Da:** <@${me}>\n${DIVIDER}\n${blocks.join(`\n${DIVIDER}\n`)}`,
    thumbnail: { url: CREST_ICON },
    footer: { text: `${rows.length === 1 ? "1 rapporto revisionato" : `${rows.length} rapporti revisionati`}${ids.length ? `  │  ${ids.join(", ")}` : ""}` },
    timestamp: new Date().toISOString(),
  };
}

function BatchDialog({ items, profile, formUrl, inRoster, names, onClose }) {
  const me = profile.discordId;
  const [rows, setRows] = useState(() => items.map((it) => ({ it, rating: "", note: "" })));
  const [status, setStatus] = useState(null);
  const set = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const ready = rows.length > 0 && rows.every((r) => r.rating);
  const embed = listEmbed(me, rows);

  async function send() {
    if (!ready) return setStatus({ kind: "error", text: "Scegli una valutazione per ogni rapporto." });
    setStatus({ kind: "busy", text: "Pubblicazione su Discord…" });
    const batch = `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const res = await callSheet(formUrl, profile.accessToken, { action: "revisioneMultipla", lista: rows.map((r) => itemVoce(r.it, r.rating, r.note.trim().slice(0, 300))) });
    if (!res.ok && REVIEW_BLOCKING.includes(res.error)) return setStatus({ kind: "error", text: `Correzione non inviata: ${FORM_ERRORS[res.error] || res.error}.` });
    const warn = res.ok ? "" : FORM_ERRORS[res.error] || res.error || "errore";
    const discordUrl = String((res.ok && res.url) || "").slice(0, 200);
    try {
      for (const { it, rating, note } of rows) {
        const r = ratingOf(rating);
        const base = { status: r.status, rating: r.key, reviewedBy: me, reviewedNome: profile.nome, reviewNote: note.trim().slice(0, 300), discordUrl, batch, reviewedAt: serverTimestamp() };
        const p = itemInfo(it);
        if (it.kind === "form") await setDoc(doc(db, "formReviews", it.f.id), { ...base, author: it.f.discordId || "" });
        else await updateDoc(doc(db, "reports", it.r.id), { ...base, reviewEdits: 0 });
        if (p.discordId && inRoster(p.discordId)) {
          sendMail(profile, [p.discordId], `Rapporto di servizio: ${r.label}`, `Il tuo rapporto di servizio del **${dataServizio(p.data)}** è stato revisionato: ${r.emoji} **${r.label}**.${note.trim() ? `\n\n> ${note.trim()}` : ""}`);
        }
      }
      logAction(profile, "rapporti", `Correzione multipla di ${rows.length} rapporti di servizio`, { view: "rapporti" });
      onClose(warn ? `Correzioni salvate, ma su Discord non sono partite: ${warn}.` : `${rows.length} correzioni salvate e pubblicate su Discord in un unico messaggio.`);
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito per uno o più rapporti." });
    }
  }

  return (
    <Dialog title="Correzione multipla" kicker={`${rows.length} rapporti di servizio`} onClose={() => onClose()} wide>
      <div className="batch">
        <div className="batch-list">
          {rows.map((row, i) => {
            const p = itemInfo(row.it);
            return (
              <div key={row.it.id} className="batch-row">
                <p className="batch-head">
                  <b>{row.it.n ? `N° ${row.it.n}` : "Rapporto"}</b> · {p.nome || "—"}
                  <small>{servizioText(p)}</small>
                </p>
                <div className="batch-ratings" role="radiogroup" aria-label={`Valutazione ${p.nome}`}>
                  {RATINGS.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      role="radio"
                      aria-checked={row.rating === r.key}
                      title={r.label}
                      className={`rv-option tone-${r.tone}${row.rating === r.key ? " is-on" : ""}`}
                      onClick={() => set(i, { rating: r.key })}
                    >
                      <span aria-hidden="true">{r.emoji}</span>
                      {r.label.replace(/^Rapporto /, "")}
                    </button>
                  ))}
                </div>
                <input maxLength={300} placeholder="Note aggiuntive (facoltative)" value={row.note} onChange={(e) => set(i, { note: e.target.value })} />
              </div>
            );
          })}
        </div>
        <aside className="batch-preview">
          <p className="hr-preview-title">Anteprima su Discord</p>
          <div className="hr-preview-canvas">
            <div className="dc-msg-head">
              <img src={CREST_ICON} alt="" />
              <strong>Polizia di Stato [Rapporti]</strong>
              <span className="dc-app">APP</span>
            </div>
            <p className="st-content">
              {[...new Set(rows.map((r) => itemInfo(r.it).discordId).filter(Boolean))].map((id) => (
                <span key={id} className="dc-mention">
                  @{names[id] || id}{" "}
                </span>
              ))}
            </p>
            <EmbedPreview embed={embed} names={names} />
          </div>
        </aside>
      </div>
      <Status status={status} />
      <div className="hr-actions">
        <button type="button" className="btn-ghost" onClick={() => onClose()}>
          Annulla
        </button>
        <button type="button" className="btn-accent" onClick={send} disabled={!ready || status?.kind === "busy"}>
          <Check size={14} strokeWidth={2.2} />
          Invia {rows.length} correzioni
        </button>
      </div>
    </Dialog>
  );
}

// Risposta del modulo (anche compilata a mano su Google Moduli): la
// revisione resta nella dashboard (formReviews/{id della risposta}).
function FormDetail({ item, profile, reviewer, inRoster, formUrl, batchVoci, onClose, onRedo }) {
  const { f, review } = item;
  const me = profile.discordId;
  const [status, setStatus] = useState(null);
  const st = REPORT_STATUS[item.status] || REPORT_STATUS.submitted;

  async function decide(rating, note) {
    setStatus({ kind: "busy", text: "Pubblicazione della revisione su Discord…" });
    const res = await callSheet(formUrl, profile.accessToken, { action: "revisione", responseId: f.id, valutazione: rating.key, note });
    if (!res.ok && REVIEW_BLOCKING.includes(res.error)) return setStatus({ kind: "error", text: `Revisione non inviata: ${FORM_ERRORS[res.error] || res.error}.` });
    const warn = res.ok ? "" : FORM_ERRORS[res.error] || res.error || "errore";
    try {
      await setDoc(doc(db, "formReviews", f.id), {
        status: rating.status,
        rating: rating.key,
        author: f.discordId || "",
        reviewedBy: me,
        reviewedNome: profile.nome,
        reviewNote: note.slice(0, 1000),
        discordUrl: res.ok ? String(res.url || "").slice(0, 200) : "",
        reviewedAt: serverTimestamp(),
      });
      logAction(profile, "rapporti", `Rapporto di servizio (modulo) di ${f.nome || "?"}: ${rating.label}`, { detail: `Servizio del ${dataServizio(f.data)}`, view: "rapporti" });
      if (f.discordId && inRoster(f.discordId)) {
        sendMail(
          profile,
          [f.discordId],
          `Rapporto di servizio: ${rating.label}`,
          `Il tuo rapporto di servizio del **${dataServizio(f.data)}** è stato revisionato: ${rating.emoji} **${rating.label}**.${note ? `\n\n> ${note}` : ""}${
            rating.status === "revise" ? "\n\nAprilo in *Rapporto di Servizio* e usa “Compila di nuovo” per inviarlo corretto." : ""
          }`
        );
      }
      onClose(warn ? `Revisione salvata, ma la risposta su Discord non è partita: ${warn}.` : "Revisione salvata e pubblicata nel canale dei rapporti su Discord.");
    } catch {
      setStatus({ kind: "error", text: "Operazione non riuscita." });
    }
  }

  const [editingReview, setEditingReview] = useState(false);

  async function editReview(rating, note) {
    setStatus({ kind: "busy", text: "Salvataggio della modifica…" });
    const res = await callSheet(formUrl, profile.accessToken, {
      action: "revisione",
      modifica: true,
      responseId: f.id,
      reviewDoc: `formReviews/${f.id}`,
      messageId: msgIdOf(review.discordUrl),
      valutazione: rating.key,
      note,
      lista: review.batch ? batchVoci(review.batch).map((v) => (v.key === item.id ? { ...v, valutazione: rating.key, note, modificata: true } : v)) : null,
    });
    if (!res.ok && REVIEW_BLOCKING.includes(res.error)) return setStatus({ kind: "error", text: `Modifica non salvata: ${FORM_ERRORS[res.error] || res.error}.` });
    const warn = res.ok ? "" : FORM_ERRORS[res.error] || res.error || "errore";
    try {
      await setDoc(doc(db, "formReviews", f.id), {
        status: rating.status,
        rating: rating.key,
        author: review.author || "",
        reviewedBy: review.reviewedBy,
        reviewedNome: review.reviewedNome,
        reviewNote: note.slice(0, 1000),
        discordUrl: String((res.ok && res.url) || review.discordUrl || "").slice(0, 200),
        ...(review.batch ? { batch: review.batch } : {}),
        reviewedAt: review.reviewedAt,
        edits: 1,
        editedAt: serverTimestamp(),
      });
      logAction(profile, "rapporti", `Modificata la valutazione del rapporto di ${f.nome || "?"}: ${rating.label}`, { detail: `Servizio del ${dataServizio(f.data)}`, view: "rapporti" });
      onClose(warn ? `Valutazione modificata, ma su Discord non è stata aggiornata: ${warn}.` : "Valutazione modificata anche su Discord.");
    } catch {
      setStatus({ kind: "error", text: "Modifica non riuscita: è possibile una sola volta entro 15 minuti." });
    }
  }

  async function annulReview() {
    if (!window.confirm("Annullare la valutazione? Il rapporto torna da revisionare.")) return;
    setStatus({ kind: "busy", text: "Annullamento…" });
    const res = await callSheet(formUrl, profile.accessToken, {
      action: "annullaRevisione",
      responseId: f.id,
      messageId: msgIdOf(review.discordUrl),
      rimanenti: review.batch ? batchVoci(review.batch).filter((v) => v.key !== item.id) : [],
      revisore: review.reviewedBy,
    });
    if (!res.ok && REVIEW_BLOCKING.includes(res.error)) return setStatus({ kind: "error", text: `Annullamento non riuscito: ${FORM_ERRORS[res.error] || res.error}.` });
    const warn = res.ok ? "" : FORM_ERRORS[res.error] || res.error || "errore";
    try {
      await setDoc(doc(db, "formReviews", f.id), { status: "annulled", author: review.author || "", annulledBy: me, annulledAt: serverTimestamp() });
      logAction(profile, "rapporti", `Annullata la valutazione del rapporto di ${f.nome || "?"}`, { detail: `Servizio del ${dataServizio(f.data)}`, view: "rapporti" });
      onClose(warn ? `Valutazione annullata, ma su Discord non è stato possibile: ${warn}.` : "Valutazione annullata: il rapporto è di nuovo da revisionare.");
    } catch {
      setStatus({ kind: "error", text: "Annullamento non riuscito." });
    }
  }

  return (
    <Dialog title={`Rapporto di servizio · ${f.nome || "—"}`} kicker="Modulo Rapporto di Servizio" onClose={onClose} wide>
      <div className="report">
        <div className="report-meta">
          {statusBadge(item.status, review?.rating)}
          <span>Inviato il {new Date(f.at).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}</span>
        </div>
        <ServiceEmbed {...formProps(f)} number={f.n || null} />
        {review ? (
          <ReviewNote
            by={review.reviewedNome}
            at={review.reviewedAt}
            rating={review.rating}
            note={review.reviewNote}
            url={review.discordUrl}
            edited={review.edits > 0}
            canEdit={review.reviewedBy === me && !(review.edits > 0) && !editingReview}
            canAnnul={isOwnerId(me)}
            busy={status?.kind === "busy"}
            onEdit={() => setEditingReview(true)}
            onAnnul={annulReview}
          />
        ) : null}
        {editingReview && review ? (
          <ReviewPanel busy={status?.kind === "busy"} initial={{ rating: review.rating, note: review.reviewNote }} onCancel={() => setEditingReview(false)} onSubmit={editReview} />
        ) : null}
        {reviewer && item.status === "submitted" && f.discordId !== me ? <ReviewPanel busy={status?.kind === "busy"} onSubmit={decide} /> : null}
        <div className="hr-actions">
          <button
            type="button"
            className="btn-ghost is-small"
            onClick={() =>
              printHtml(
                `Rapporto di servizio ${f.nome || ""} ${dataServizio(f.data)}`,
                `<p class="meta"><span>Polizia di Stato · IPRP XI</span><span>Modulo Rapporto di Servizio</span></p><h1>Rapporto di servizio</h1><p class="meta"><span>Redatto da ${esc(f.nome || "—")}${
                  f.matricola ? ` (${esc(f.matricola)}${f.qualifica ? `, ${esc(f.qualifica)}` : ""})` : ""
                }</span><span>Servizio del ${esc(dataServizio(f.data))}</span><span>${esc(f.inizio || "?")}–${esc(f.fine || "?")} · ${esc(oreTotali(f.inizio, f.fine))}</span><span>Desk: ${esc(
                  deskLabel(f.desk)
                )}</span><span>Stato: ${esc(st.label)}</span></p><div class="box" style="white-space:pre-wrap">${esc(f.eventi || "")}</div>${
                  review ? `<p class="meta"><span>Revisionato da ${esc(review.reviewedNome)} il ${esc(fmtTimestamp(review.reviewedAt))}</span></p>${review.reviewNote ? `<p><i>${esc(review.reviewNote)}</i></p>` : ""}` : ""
                }`
              )
            }
          >
            <Printer size={13} strokeWidth={2} />
            Stampa / PDF
          </button>
        </div>
        {f.discordId === me && item.status === "revise" ? (
          <div className="hr-actions">
            <button type="button" className="btn-accent" onClick={() => onRedo(f)}>
              <FilePen size={14} strokeWidth={2} />
              Compila di nuovo
            </button>
          </div>
        ) : null}
        <Status status={status} />
      </div>
    </Dialog>
  );
}

const millis = (t) => t?.toMillis?.() || 0;

export default function ReportsView({ profile, roster, param }) {
  const me = profile.discordId;
  const owner = isOwnerId(me);
  // revisionano solo Addetti e Funzionari; la dirigenza vede comunque tutto
  const reviewer = useAccess("staffAccess", profile).allowed === true;
  const manager = isManager(profile) || reviewer;
  const [tab, setTab] = useState(manager ? "queue" : "mine");
  useEffect(() => {
    if (manager) setTab((t) => (t === "mine" ? "queue" : t));
  }, [manager]);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);
  const [editor, setEditor] = useState(null);
  // bozza arrivata dall'Assistente Rapporti: apre subito il modulo già compilato
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("iprp_assistente_prefill");
      if (!raw) return;
      sessionStorage.removeItem("iprp_assistente_prefill");
      setEditor({ prefill: JSON.parse(raw) });
    } catch {
      /* niente bozza */
    }
  }, []);
  const [flash, setFlash] = useState(null);
  // correzione multipla: selezione dei rapporti e finestra di invio
  const [multi, setMulti] = useState(false);
  const [sel, setSel] = useState(() => new Set());
  const [batchOpen, setBatchOpen] = useState(false);

  useEffect(() => {
    if (param) setOpenId(param);
  }, [param]);

  const mine = useCollection("reports", [where("by", "==", me)], [me], { sort: "updatedAt" });
  const all = useCollection("reports", [], [], { enabled: manager, sort: "updatedAt" });
  const reviews = useCollection("formReviews", [], [], { sort: null });
  const form = useFormReports(profile);

  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  const nameOf = (id) => byId.get(id)?.nome || "Agente";

  // numero progressivo del modulo anche per i rapporti scritti in dashboard
  const formNumber = useMemo(() => {
    const m = new Map();
    for (const f of form.rows || []) if (f.n) m.set(`${f.discordId}|${String(f.data || "").slice(0, 10)}|${f.inizio}|${f.fine}`, f.n);
    return m;
  }, [form.rows]);
  const dbItem = (r) => ({
    kind: "db",
    id: r.id,
    r,
    status: r.status,
    by: r.by,
    at: millis(r.createdAt) || millis(r.updatedAt),
    n: r.type === SERVICE_TYPE ? formNumber.get(`${r.by}|${r.date}|${r.start}|${r.end}`) || null : null,
  });
  // I rapporti di servizio scritti nella dashboard finiscono anche nel modulo:
  // lì si riconoscono da agente, giorno e orari e non si mostrano due volte.
  const formItems = useMemo(() => {
    const known = new Set(
      [...(all || []), ...(mine || [])].filter((r) => r.type === SERVICE_TYPE).map((r) => `${r.by}|${r.date}|${r.start}|${r.end}`)
    );
    const rev = new Map((reviews || []).map((r) => [r.id, r]));
    return (form.rows || [])
      .filter((f) => !known.has(`${f.discordId}|${String(f.data || "").slice(0, 10)}|${f.inizio}|${f.fine}`))
      .map((f) => {
        const raw = rev.get(f.id) || null;
        const review = raw && raw.status !== "annulled" ? raw : null;
        return { kind: "form", id: `f_${f.id}`, f, review, status: review?.status || "submitted", by: f.discordId, at: Date.parse(f.at) || 0, n: f.n || null };
      });
  }, [form.rows, reviews, all, mine]);

  const sources = {
    queue: all && [...all.filter((r) => r.status === "submitted" && r.by !== me).map(dbItem), ...formItems.filter((i) => i.status === "submitted" && i.by !== me)],
    mine: mine && [...mine.map(dbItem), ...formItems.filter((i) => i.by === me)],
    // archivio: solo i rapporti già revisionati
    archive: all && [...all.filter((r) => r.status !== "submitted").map(dbItem), ...formItems.filter((i) => i.status !== "submitted")],
  };
  const source = sources[tab];
  const list = useMemo(() => {
    if (!source) return null;
    const t = q.trim().toLowerCase();
    const text = (it) =>
      it.kind === "form"
        ? `${it.f.nome} ${it.f.matricola} ${it.f.qualifica} ${it.f.eventi} ${it.f.data} rapporto di servizio`
        : `${it.r.title} ${it.r.nome} ${it.r.type} ${it.r.place} ${reportCode(it.r)} ${it.r.type === SERVICE_TYPE ? it.r.body : ""}`;
    // dal più recente al più vecchio (il numero del modulo segue l'invio)
    const order = (x, y) => y.at - x.at || (y.n || 0) - (x.n || 0);
    return source.filter((it) => !t || text(it).toLowerCase().includes(t)).sort(order);
  }, [source, q]);

  const current = [...(all || []), ...(mine || [])].find((r) => r.id === openId);
  const currentForm = formItems.find((i) => i.id === openId);
  const queueCount = (sources.queue || []).length;
  // chi revisiona: Da revisionare + Archivio; gli altri vedono solo i propri
  const tabs = manager
    ? [
        { key: "queue", label: "Da revisionare", Icon: Inbox, count: reviewer ? queueCount : 0 },
        { key: "archive", label: "Archivio", Icon: Library },
      ]
    : [];
  const withForm = true;
  const formPending = withForm && form.configured && !form.rows && !form.error;
  const canBatch = reviewer && tab === "queue" && Boolean(form.url);
  const selectable = (it) => it.status === "submitted" && it.by !== me && (it.kind === "form" || it.r.type === SERVICE_TYPE);
  const toggleSel = (id) =>
    setSel((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else if (next.size < MAX_LIST) next.add(id);
      return next;
    });
  const selectedItems = (list || []).filter((it) => sel.has(it.id));
  const names = useMemo(() => Object.fromEntries((roster || []).map((a) => [a.id, a.nome])), [roster]);
  // altre valutazioni della stessa correzione multipla (per aggiornare il
  // messaggio su Discord quando una viene modificata o annullata)
  const batchVoci = (batch) => {
    const out = [];
    for (const i of formItems) {
      if (i.review?.batch === batch) out.push({ key: i.id, n: i.n || 0, responseId: i.f.id, valutazione: i.review.rating, note: i.review.reviewNote || "", modificata: i.review.edits > 0 });
    }
    for (const r of all || []) {
      if (r.batch === batch && REVIEWED.includes(r.status)) {
        out.push({ key: r.id, n: formNumber.get(`${r.by}|${r.date}|${r.start}|${r.end}`) || 0, match: { discordId: r.by, data: r.date, inizio: r.start, fine: r.end }, valutazione: r.rating, note: r.reviewNote || "", modificata: r.reviewEdits > 0 });
      }
    }
    return out.sort((a, b) => a.n - b.n);
  };

  return (
    <div className="section">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {!tabs.length ? (
            <span className="tab is-active">
              <FileText size={13} strokeWidth={2} />
              I tuoi rapporti
            </span>
          ) : null}
          {tabs.map(({ key, label, Icon, count }) => (
            <button key={key} className={`tab${tab === key ? " is-active" : ""}`} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
              <Icon size={13} strokeWidth={2} />
              {label} {count ? <span>{count}</span> : null}
            </button>
          ))}
        </div>
        <div className="toolbar-actions">
          {canBatch ? (
            <button
              type="button"
              className={multi ? "btn-ghost is-active" : "btn-ghost"}
              onClick={() => {
                setMulti((m) => !m);
                setSel(new Set());
              }}
            >
              <ListChecks size={15} strokeWidth={2} />
              {multi ? "Esci dalla selezione" : "Correzione multipla"}
            </button>
          ) : null}
          <button type="button" className="btn-accent" onClick={() => setEditor({})}>
            <Plus size={15} strokeWidth={2} />
            Nuovo rapporto
          </button>
          <span className="beta-badge" title="Sezione in prova">BETA</span>
        </div>
      </div>
      {multi && canBatch ? (
        <div className="batch-bar">
          <span>
            Tocca i rapporti da correggere insieme · <b>{sel.size}</b> / {MAX_LIST} selezionati
          </span>
          <button type="button" className="btn-accent is-small" disabled={!sel.size} onClick={() => setBatchOpen(true)}>
            <ListChecks size={14} strokeWidth={2} />
            Correggi selezionati
          </button>
        </div>
      ) : null}
      {flash ? <p className="hr-status is-ok">{flash}</p> : null}
      <label className="search-box is-wide">
        <Search size={14} strokeWidth={1.9} />
        <input type="search" placeholder="Cerca per agente, matricola, testo, luogo o codice" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {owner && form.rows && !form.stale && form.version !== FORM_SCRIPT_VERSION ? (
        <p className="hr-status is-warn">
          Lo script del Modulo Rapporto di Servizio non è aggiornato ({form.version ? `versione ${form.version}` : "versione vecchia"}, serve la {FORM_SCRIPT_VERSION}): incolla l&apos;ultimo
          Codice-completo.gs in Codice.gs e fai Gestisci deployment › Nuova versione.
        </p>
      ) : null}
      {withForm && form.configured ? (
        <div className="form-sync">
          <ClipboardList size={13} strokeWidth={2} />
          <span>
            {form.loading && !form.rows
              ? "Lettura del Modulo Rapporto di Servizio…"
              : form.error
                ? `Modulo Rapporto di Servizio non raggiungibile: ${FORM_ERRORS[form.error] || form.error}.`
                : form.loading
                  ? "Aggiornamento delle risposte del Modulo Rapporto di Servizio…"
                  : `Comprese tutte le risposte del Modulo Rapporto di Servizio${manager && form.rows ? ` (${form.total})` : ""}.`}
          </span>
          <button type="button" className="link-btn" onClick={form.reload} disabled={form.loading}>
            <RefreshCw size={12} strokeWidth={2} className={form.loading ? "is-spinning" : undefined} />
            Aggiorna
          </button>
        </div>
      ) : null}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} {...stepSwap}>
          {list === null || (list.length === 0 && formPending) ? (
            <p className="tb-empty">{formPending ? "Lettura del Modulo Rapporto di Servizio… la prima volta può richiedere qualche secondo." : "Caricamento…"}</p>
          ) : list.length === 0 ? (
            <EmptyState
              icon={tab === "queue" ? Check : FileText}
              title={q ? "Nessun risultato" : tab === "queue" ? "Nessun rapporto da revisionare" : "Nessun rapporto"}
              text={tab === "mine" && !q ? "Scrivi il primo con “Nuovo rapporto”." : undefined}
            />
          ) : (
            <Feed
              items={list}
              onOpen={setOpenId}
              showAuthor={tab !== "mine"}
              select={multi && canBatch ? { can: selectable, selected: sel, toggle: toggleSel } : null}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {owner && form.configured !== null ? (
        <details className="form-connect-wrap" open={!form.configured}>
          <summary>
            <Link2 size={13} strokeWidth={2} />
            Collegamento al Modulo Rapporto di Servizio
          </summary>
          <FormConnect profile={profile} current={form.url} />
        </details>
      ) : null}

      <AnimatePresence>
        {current ? (
          <Detail
            key="detail"
            report={current}
            profile={profile}
            reviewer={reviewer}
            nameOf={nameOf}
            batchVoci={batchVoci}
            onClose={(msg) => {
              setOpenId(null);
              if (typeof msg === "string") setFlash(msg);
            }}
            onEdit={(r) => {
              setOpenId(null);
              setEditor({ report: r });
            }}
          />
        ) : null}
        {currentForm ? (
          <FormDetail
            key="form-detail"
            item={currentForm}
            profile={profile}
            reviewer={reviewer}
            formUrl={form.url}
            batchVoci={batchVoci}
            inRoster={(id) => byId.has(id)}
            onClose={(msg) => {
              setOpenId(null);
              if (typeof msg === "string") setFlash(msg);
              if (typeof msg === "string") form.reload();
            }}
            onRedo={(f) => {
              setOpenId(null);
              setEditor({ prefill: { type: SERVICE_TYPE, date: String(f.data || "").slice(0, 10), start: f.inizio, end: f.fine, desk: f.desk, body: f.eventi } });
            }}
          />
        ) : null}
        {batchOpen && selectedItems.length ? (
          <BatchDialog
            key="batch"
            items={selectedItems}
            profile={profile}
            formUrl={form.url}
            inRoster={(id) => byId.has(id)}
            names={names}
            onClose={(msg) => {
              setBatchOpen(false);
              if (typeof msg === "string") {
                setFlash(msg);
                setMulti(false);
                setSel(new Set());
                form.reload();
              }
            }}
          />
        ) : null}
        {editor ? (
          <Editor
            key="editor"
            profile={profile}
            roster={roster}
            report={editor.report}
            prefill={editor.prefill}
            onClose={(msg) => {
              setEditor(null);
              if (msg) {
                setFlash(msg);
                setTab(manager ? "archive" : "mine");
                form.reload();
              }
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { Check, ClipboardList, Copy, FilePen, Link2, Printer, FileText, Inbox, Library, MapPin, Plus, RefreshCw, RotateCcw, Search, Users, X } from "lucide-react";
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
import { HR_OWNER_ID } from "@/lib/hr";
import { SHEET_ERRORS, WEBAPP_RE, callSheet } from "../promotions/useSheet";
import { useReportForm } from "./useReportForm";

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

function Editor({ profile, roster, report, onClose }) {
  const editing = Boolean(report);
  const [type, setType] = useState(report?.type || REPORT_TYPES[0]);
  const [title, setTitle] = useState(report?.title || "");
  const [date, setDate] = useState(report?.date || isoDay());
  const [place, setPlace] = useState(report?.place || "");
  const [involved, setInvolved] = useState(report?.involved || []);
  const [body, setBody] = useState(report?.body || "");
  const [start, setStart] = useState(report?.start || "");
  const [end, setEnd] = useState(report?.end || "");
  const [desk, setDesk] = useState(report?.desk || "");
  const [status, setStatus] = useState(null);
  const [schema, setSchema] = useState(null);
  const formConfig = useReportForm();
  const formUrl = formConfig?.webAppUrl || "";
  const isService = type === SERVICE_TYPE;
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

  return (
    <Dialog title={editing ? `Correggi ${reportCode(report)}` : "Nuovo rapporto"} kicker="Revisione Rapporti" onClose={() => onClose()} wide>
      <div className="hr-card is-plain">
        {editing && report.reviewNote ? <p className="rec-card-note">Nota del revisore: “{report.reviewNote}”</p> : null}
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
        <RichText
          label={isService ? "Elenco e descrizione dettagliata degli eventi" : "Descrizione dei fatti"}
          value={body}
          onChange={setBody}
          rows={12}
          max={12000}
          placeholder={
            isService
              ? "[16:46] Entro in servizio\n[16:57] Apro il desk\n[17:41] Esco dal servizio"
              : "Ricostruisci i fatti in ordine: orario, persone, azioni svolte, esito."
          }
        />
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
      </div>
    </Dialog>
  );
}

function Detail({ report: r, profile, manager, nameOf, onClose, onEdit }) {
  const me = profile.discordId;
  const [note, setNote] = useState("");
  const [status, setStatus] = useState(null);
  const st = REPORT_STATUS[r.status] || REPORT_STATUS.submitted;

  async function review(next) {
    if (next !== "approved" && !note.trim()) return setStatus({ kind: "error", text: "Scrivi una nota per spiegare cosa correggere." });
    setStatus({ kind: "busy", text: "Salvataggio…" });
    try {
      await updateDoc(doc(db, "reports", r.id), {
        status: next,
        reviewedBy: me,
        reviewedNome: profile.nome,
        reviewNote: note.trim().slice(0, 1000),
        reviewedAt: serverTimestamp(),
      });
      const label = { approved: "approvato", revise: "da correggere", rejected: "respinto" }[next];
      logAction(profile, "rapporti", `Rapporto ${reportCode(r)} di ${r.nome}: ${label}`, { detail: r.title, view: "rapporti", param: r.id });
      sendMail(
        profile,
        [r.by],
        `Rapporto ${reportCode(r)} ${label}`,
        `Il tuo rapporto **${r.title}** (${r.type}) è stato **${label}**.${note.trim() ? `\n\n> ${note.trim()}` : ""}${
          next === "revise" ? "\n\nAprilo in *Revisione Rapporti* per correggerlo e inviarlo di nuovo." : ""
        }`
      );
      onClose();
    } catch {
      setStatus({ kind: "error", text: "Operazione non riuscita." });
    }
  }

  return (
    <Dialog title={r.title} kicker={`${reportCode(r)} · ${r.type}`} onClose={onClose} wide>
      <div className="report">
        <div className="report-meta">
          <Badge tone={st.tone}>{st.label}</Badge>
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
        <Markdown className="report-body" text={r.body} />
        {r.reviewedNome ? (
          <div className="rec-card-note">
            <strong>{r.reviewedNome}</strong> · {fmtTimestamp(r.reviewedAt)}
            {r.reviewNote ? <p>{r.reviewNote}</p> : null}
          </div>
        ) : null}

        {manager && r.status === "submitted" && r.by !== me ? (
          <div className="rec-review">
            <input placeholder="Nota per l'autore (obbligatoria se respingi o chiedi correzioni)" maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            <button type="button" className="btn-ghost is-danger" disabled={status?.kind === "busy"} onClick={() => review("rejected")}>
              <X size={14} strokeWidth={2.2} />
              Respingi
            </button>
            <button type="button" className="btn-ghost" disabled={status?.kind === "busy"} onClick={() => review("revise")}>
              <RotateCcw size={14} strokeWidth={2.2} />
              Da correggere
            </button>
            <button type="button" className="btn-accent" disabled={status?.kind === "busy"} onClick={() => review("approved")}>
              <Check size={14} strokeWidth={2.2} />
              Approva
            </button>
          </div>
        ) : null}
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

function ReportList({ list, nameOf, onOpen, showAuthor = true }) {
  return (
    <ul className="rec-list">
      {list.map((r) => {
        const st = REPORT_STATUS[r.status] || REPORT_STATUS.submitted;
        return (
          <li key={r.id} className="rec-card is-clickable" onClick={() => onOpen(r.id)}>
            <div className="rec-card-head">
              <div>
                <span className="rec-code">
                  {reportCode(r)} · {r.type}
                </span>
                <strong>{r.title}</strong>
              </div>
              <Badge tone={st.tone}>{st.label}</Badge>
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

const FORM_EDIT_URL = "https://docs.google.com/forms/d/1CGcFvVOVO2gfpik25VdGyqe6jqvm-c3HVMlVfBWDeSI/edit";

// Solo il responsabile: URL dell'app web dello script del modulo.
function FormConnect({ profile, current }) {
  const [url, setUrl] = useState(current || "");
  const [status, setStatus] = useState(null);
  const [copied, setCopied] = useState(false);

  async function copyScript() {
    try {
      const text = await (await fetch("/apps-script-modulo-rapporti.txt", { cache: "no-store" })).text();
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

// Risposte del MODULO RAPPORTO DI SERVIZIO, anche quelle compilate
// direttamente su Google Moduli (lette dallo script del modulo).
function FormResponses({ profile, manager, q }) {
  const config = useReportForm();
  const url = config?.webAppUrl || "";
  const [state, setState] = useState({ loading: true, rows: null, error: null, total: 0 });
  const [open, setOpen] = useState(null);

  const load = () => {
    if (!url || !profile.accessToken) return setState({ loading: false, rows: null, error: url ? "unauthorized" : "not_configured", total: 0 });
    setState((s) => ({ ...s, loading: true }));
    callSheet(url, profile.accessToken, { action: "risposteRapporti" }).then((r) =>
      setState(r.ok ? { loading: false, rows: r.rows, error: null, total: r.total } : { loading: false, rows: null, error: r.error || "network", total: 0 })
    );
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [url, profile.accessToken]);

  const owner = profile.discordId === HR_OWNER_ID;
  if (config === null) return <p className="tb-empty">Caricamento…</p>;
  if (state.error === "not_configured") {
    return owner ? (
      <FormConnect profile={profile} current="" />
    ) : (
      <EmptyState icon={ClipboardList} title="Modulo non collegato" text="Il responsabile deve ancora collegare il Modulo Rapporto di Servizio alla dashboard." />
    );
  }
  const t = q.trim().toLowerCase();
  const rows = (state.rows || []).filter((r) => !t || `${r.nome} ${r.matricola} ${r.eventi} ${r.data}`.toLowerCase().includes(t));

  return (
    <div className="form-responses">
      {owner ? (
        <details className="form-connect-wrap">
          <summary>
            <Link2 size={13} strokeWidth={2} />
            Collegamento modulo
          </summary>
          <FormConnect profile={profile} current={url} />
        </details>
      ) : null}
      <div className="form-responses-head">
        <p className="hr-hint">
          {state.loading
            ? "Lettura delle risposte del Modulo Rapporto di Servizio…"
            : state.error
              ? `Il modulo non risponde: ${FORM_ERRORS[state.error] || state.error}.`
              : `${manager ? "Tutte le risposte" : "Le tue risposte"} al Modulo Rapporto di Servizio, comprese quelle compilate direttamente su Google Moduli${manager ? ` (${state.total} in totale)` : ""}.`}
        </p>
        <button type="button" className="btn-ghost is-small" onClick={load} disabled={state.loading}>
          <RefreshCw size={13} strokeWidth={2} />
          Aggiorna
        </button>
      </div>
      {state.rows && !rows.length ? <EmptyState icon={ClipboardList} title={q ? "Nessun risultato" : "Nessuna risposta"} /> : null}
      <ul className="rec-list">
        {rows.map((r) => (
          <li key={r.id} className="rec-card is-clickable" onClick={() => setOpen(open === r.id ? null : r.id)}>
            <div className="rec-card-head">
              <div>
                <span className="rec-code">Modulo Rapporto di Servizio</span>
                <strong>
                  {r.nome || "—"}
                  {r.matricola ? ` · ${r.matricola}` : ""}
                </strong>
              </div>
              <Badge tone="info">Modulo Google</Badge>
            </div>
            <div className="rec-card-meta">
              <span>Servizio del {r.data ? fmtDay(r.data.slice(0, 10)) : "—"}</span>
              {r.inizio || r.fine ? <span>{`${r.inizio || "?"}–${r.fine || "?"}`}</span> : null}
              {r.desk ? <span>Desk {r.desk}</span> : null}
              {r.qualifica ? <span>{r.qualifica}</span> : null}
              <span>Inviato il {new Date(r.at).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}</span>
            </div>
            {open === r.id ? <pre className="form-response-body">{r.eventi || "—"}</pre> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ReportsView({ profile, roster, param }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const [tab, setTab] = useState(manager ? "queue" : "mine");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);
  const [editor, setEditor] = useState(null);
  const [flash, setFlash] = useState(null);

  useEffect(() => {
    if (param) setOpenId(param);
  }, [param]);

  const mine = useCollection("reports", [where("by", "==", me)], [me], { sort: "updatedAt" });
  const involved = useCollection("reports", [where("involved", "array-contains", me)], [me], { sort: "updatedAt" });
  const all = useCollection("reports", [], [], { enabled: manager, sort: "updatedAt" });

  const byId = useMemo(() => new Map((roster || []).map((a) => [a.id, a])), [roster]);
  const nameOf = (id) => byId.get(id)?.nome || "Agente";
  const queue = (all || []).filter((r) => r.status === "submitted" && r.by !== me);
  const source = { mine, involved, queue: all && queue, archive: all }[tab];
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!source) return null;
    return source.filter((r) => !t || `${r.title} ${r.nome} ${r.type} ${r.place} ${reportCode(r)}`.toLowerCase().includes(t));
  }, [source, q]);
  const current = [...(all || []), ...(mine || []), ...(involved || [])].find((r) => r.id === openId);

  const tabs = [
    ...(manager ? [{ key: "queue", label: "Da revisionare", Icon: Inbox, count: queue.length }] : []),
    { key: "mine", label: "I miei rapporti", Icon: FileText, count: (mine || []).filter((r) => r.status === "revise").length },
    { key: "involved", label: "Mi coinvolgono", Icon: Users },
    { key: "modulo", label: "Modulo Google", Icon: ClipboardList },
    ...(manager ? [{ key: "archive", label: "Archivio", Icon: Library }] : []),
  ];

  return (
    <div className="section">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {tabs.map(({ key, label, Icon, count }) => (
            <button key={key} className={`tab${tab === key ? " is-active" : ""}`} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
              <Icon size={13} strokeWidth={2} />
              {label} {count ? <span>{count}</span> : null}
            </button>
          ))}
        </div>
        <button type="button" className="btn-accent" onClick={() => setEditor({})}>
          <Plus size={15} strokeWidth={2} />
          Nuovo rapporto
        </button>
      </div>
      {flash ? <p className="hr-status is-ok">{flash}</p> : null}
      <label className="search-box is-wide">
        <Search size={14} strokeWidth={1.9} />
        <input type="search" placeholder="Cerca per titolo, agente, luogo o codice" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={tab} {...stepSwap}>
          {tab === "modulo" ? (
            <FormResponses profile={profile} manager={manager} q={q} />
          ) : list === null ? (
            <p className="tb-empty">Caricamento…</p>
          ) : list.length === 0 ? (
            <EmptyState
              icon={tab === "queue" ? Check : FileText}
              title={q ? "Nessun risultato" : tab === "queue" ? "Nessun rapporto da revisionare" : "Nessun rapporto"}
              text={tab === "mine" && !q ? "Scrivi il primo con “Nuovo rapporto”." : undefined}
            />
          ) : (
            <ReportList list={list} nameOf={nameOf} onOpen={setOpenId} showAuthor={tab !== "mine"} />
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {current ? (
          <Detail
            key="detail"
            report={current}
            profile={profile}
            manager={manager}
            nameOf={nameOf}
            onClose={() => setOpenId(null)}
            onEdit={(r) => {
              setOpenId(null);
              setEditor({ report: r });
            }}
          />
        ) : null}
        {editor ? (
          <Editor
            key="editor"
            profile={profile}
            roster={roster}
            report={editor.report}
            onClose={(msg) => {
              setEditor(null);
              if (msg) {
                setFlash(msg);
                setTab("mine");
              }
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

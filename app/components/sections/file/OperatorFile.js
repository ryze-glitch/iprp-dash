"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { addDoc, collection, doc, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { Award, CalendarDays, ChevronDown, ChevronRight, Printer, TrendingUp, ClipboardList, FileText, Gavel, Mail, Medal, Package, ShieldAlert, StickyNote, Undo2 } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { daysBetween, fmtDay, fmtTimestamp, isoDay } from "@/lib/dates";
import { euro } from "@/lib/hr";
import { initials } from "@/lib/initials";
import { isManager } from "@/lib/perm";
import { rankLabel } from "@/lib/ranks";
import { AgentSearch } from "../../ui/AgentSearch";
import { Badge, EmptyState, Status } from "../../ui/Kit";
import { useCollection } from "../../ui/useCollection";
import { useAgentPhoto } from "../../useLiveDoc";
import { RankLine } from "../../Rank";
import { openView } from "../../useView";
import { sendMail } from "../mail/useMail";
import { esc, printHtml } from "@/lib/print";
import { REPORT_STATUS, reportCode } from "../reports/ReportsView";
import { LEAVE_STATUS } from "../leave/LeaveView";
import { SHEET_ERRORS, useSheetBoard } from "../promotions/useSheet";

export const NOTE_KINDS = {
  Encomio: { tone: "ok", Icon: Medal },
  Richiamo: { tone: "danger", Icon: ShieldAlert },
  Nota: { tone: "info", Icon: StickyNote },
};

function NoteForm({ profile, agent }) {
  const [kind, setKind] = useState("Encomio");
  const [text, setText] = useState("");
  const [status, setStatus] = useState(null);

  async function add() {
    if (!text.trim()) return;
    setStatus({ kind: "busy", text: "Salvataggio…" });
    try {
      await addDoc(collection(db, "personnelNotes"), {
        agentId: agent.id,
        kind,
        text: text.trim().slice(0, 2000),
        by: profile.discordId,
        byNome: profile.nome,
        revoked: false,
        createdAt: serverTimestamp(),
      });
      sendMail(profile, [agent.id], `${kind} nel tuo fascicolo`, `È stato registrato un **${kind.toLowerCase()}** nel tuo Fascicolo Operatore:\n\n> ${text.trim()}`);
      logAction(profile, "fascicolo", `${kind} a ${agent.nome}`, { detail: text.trim().slice(0, 200), view: "fascicolo", param: agent.id });
      setText("");
      setStatus({ kind: "ok", text: `${kind} registrato.` });
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <div className="file-note-form">
      <div className="seg">
        {Object.keys(NOTE_KINDS).map((k) => (
          <button key={k} type="button" className={kind === k ? "is-active" : ""} onClick={() => setKind(k)}>
            {k}
          </button>
        ))}
      </div>
      <textarea rows={3} maxLength={2000} placeholder={`Motivazione (${kind.toLowerCase()})`} value={text} onChange={(e) => setText(e.target.value)} />
      <Status status={status} />
      <div className="hr-actions">
        <button type="button" className="btn-accent is-small" disabled={!text.trim() || status?.kind === "busy"} onClick={add}>
          Registra
        </button>
      </div>
    </div>
  );
}

export default function OperatorFile({ profile, roster, param }) {
  const me = profile.discordId;
  const manager = isManager(profile);
  const id = manager && param ? param : me;
  const fromRoster = (roster || []).find((a) => a.id === id);
  const agent = fromRoster || (id === me ? { id: me, nome: profile.nome, matricola: profile.matricola, qualifica: profile.qualifica } : null);
  const photo = useAgentPhoto(id);
  const today = isoDay();
  const year = today.slice(0, 4);

  const shifts = useCollection("shifts", [where("members", "array-contains", id)], [id], { sort: null });
  const reports = useCollection("reports", [where("by", "==", id)], [id], { sort: "updatedAt" });
  const hearings = useCollection("hearings", [where("convocati", "array-contains", id)], [id], { sort: null });
  const certs = useCollection("courses", [where("certified", "array-contains", id)], [id], { sort: null });
  const leave = useCollection("leaveRequests", [where("by", "==", id)], [id]);
  const notes = useCollection("personnelNotes", [where("agentId", "==", id)], [id]);
  const equipmentAll = useCollection("hrEquipment", [where("destinatario.discordId", "==", id)], [id]);
  const equipment = equipmentAll && equipmentAll.filter((e) => !e.deleted);
  // Vaglio promozioni dal foglio: la dirigenza vede tutti, l'agente sé stesso.
  const sheet = useSheetBoard(profile, { action: manager ? "list" : "mine" });
  const promo = (sheet.data?.rows || []).find((r) => r.discordId === id) || null;

  const doneShifts = (shifts || []).filter((s) => !s.cancelled && s.date < today).length;
  const approvedReports = (reports || []).filter((r) => r.status === "approved").length;
  const leaveDays = (leave || [])
    .filter((r) => r.status === "approved" && r.from.startsWith(year))
    .reduce((n, r) => n + daysBetween(r.from, r.to), 0);
  const activeNotes = (notes || []).filter((n) => !n.revoked);
  const encomi = activeNotes.filter((n) => n.kind === "Encomio").length;
  const richiami = activeNotes.filter((n) => n.kind === "Richiamo").length;

  const kpis = [
    [doneShifts, "Turni svolti"],
    [`${approvedReports}/${(reports || []).length}`, "Rapporti approvati"],
    [(hearings || []).length, "Convocazioni in udienza"],
    [(certs || []).length, "Certificazioni"],
    [leaveDays, `Giorni di permesso ${year}`],
    [`${encomi} / ${richiami}`, "Encomi / Richiami"],
  ];

  function printFile() {
    const rows = (list, cols) =>
      list.length
        ? `<table><tr>${cols.map(([h]) => `<th>${esc(h)}</th>`).join("")}</tr>${list
            .map((x) => `<tr>${cols.map(([, f]) => `<td>${esc(f(x))}</td>`).join("")}</tr>`)
            .join("")}</table>`
        : `<p class="meta">Nessun dato.</p>`;
    printHtml(
      `Fascicolo ${agent.nome}`,
      `<p class="meta"><span>Polizia di Stato · IPRP XI</span><span>Fascicolo Operatore</span></p><h1>${esc(agent.nome)}</h1>
      <p class="meta"><span>Matricola ${esc(agent.matricola || "—")}</span><span>${esc(rankLabel(agent.qualifica))}</span><span>ID Discord ${esc(agent.id)}</span></p>
      <table><tr>${kpis.map(([, l]) => `<th>${esc(l)}</th>`).join("")}</tr><tr>${kpis.map(([v]) => `<td>${esc(v)}</td>`).join("")}</tr></table>
      <h2>Note di servizio</h2>${rows(notes || [], [
        ["Tipo", (n) => n.kind + (n.revoked ? " (revocato)" : "")],
        ["Motivazione", (n) => n.text],
        ["Da", (n) => `${n.byNome}, ${fmtTimestamp(n.createdAt)}`],
      ])}
      <h2>Promozioni</h2>${
        promo
          ? `<p>Ultima promozione: <b>${esc(promo.ultima || "—")}</b> · giorni passati: <b>${esc(promo.giorni)}</b> · stato: ${esc(promo.stato)}</p><p class="meta">${Object.entries(promo.ticks)
              .map(([k, v]) => `${esc(k)}: ${v ? "sì" : "no"}`)
              .join(" · ")}</p>${promo.vaglio ? `<p><i>${esc(promo.vaglio)}</i></p>` : ""}`
          : `<p class="meta">Nessun dato dal foglio.</p>`
      }
      <h2>Certificazioni</h2>${rows(certs || [], [
        ["Corso", (c) => c.title],
        ["Categoria", (c) => c.category],
        ["Data", (c) => fmtDay(c.date)],
      ])}
      <h2>Rapporti</h2>${rows(reports || [], [
        ["Codice", (r) => reportCode(r)],
        ["Titolo", (r) => r.title],
        ["Data", (r) => fmtDay(r.date)],
        ["Stato", (r) => (REPORT_STATUS[r.status] || REPORT_STATUS.submitted).label],
      ])}
      <h2>Udienze</h2>${rows(hearings || [], [
        ["Udienza", (h) => `${h.type} · ${h.defendant}`],
        ["Data", (h) => fmtDay(h.date)],
      ])}
      <h2>Permessi</h2>${rows(leave || [], [
        ["Tipo", (r) => r.type],
        ["Periodo", (r) => `${fmtDay(r.from)} → ${fmtDay(r.to)}`],
        ["Stato", (r) => (LEAVE_STATUS[r.status] || LEAVE_STATUS.pending).label],
      ])}`
    );
  }

  const revoke = (n) =>
    updateDoc(doc(db, "personnelNotes", n.id), { revoked: true, revokedBy: me, revokedAt: serverTimestamp() })
      .then(() => logAction(profile, "fascicolo", `Revocato ${n.kind.toLowerCase()} a ${agent?.nome || "agente"}`, { detail: n.text.slice(0, 200), view: "fascicolo", param: id }))
      .catch(() => {});

  if (!agent) {
    return <EmptyState icon={FileText} title="Agente non trovato" text="Non risulta nell'organico attuale." />;
  }

  const nextShift = (shifts || [])
    .filter((x) => !x.cancelled && x.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start || "").localeCompare(b.start || ""))[0];
  const own = id === me;

  const noteList = notes && notes.length ? (
    <ul className="file-list">
      {notes.map((n) => {
        const k = NOTE_KINDS[n.kind] || NOTE_KINDS.Nota;
        return (
          <li key={n.id} className={n.revoked ? "is-revoked" : undefined}>
            <div className="file-list-head">
              <Badge tone={n.revoked ? "muted" : k.tone}>
                <k.Icon size={11} strokeWidth={2.2} />
                {n.kind}
                {n.revoked ? " · revocato" : ""}
              </Badge>
              <small>
                {n.byNome} · {fmtTimestamp(n.createdAt)}
              </small>
              {manager && !n.revoked && !own ? (
                <button type="button" className="link-btn" onClick={() => revoke(n)}>
                  <Undo2 size={12} strokeWidth={2} />
                  Revoca
                </button>
              ) : null}
            </div>
            <p>{n.text}</p>
          </li>
        );
      })}
    </ul>
  ) : (
    <p className="hr-hint">Nessuna nota di servizio.</p>
  );

  const rows = [
    {
      key: "rapporti",
      Icon: FileText,
      label: "Rapporti",
      right: `${approvedReports}/${(reports || []).length} approvati`,
      body:
        reports && reports.length ? (
          <ul className="file-list">
            {reports.slice(0, 8).map((r) => {
              const st = REPORT_STATUS[r.status] || REPORT_STATUS.submitted;
              return (
                <li key={r.id}>
                  <div className="file-list-head">
                    <strong>{r.title}</strong>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <small>
                    {reportCode(r)} · {r.type} · {fmtDay(r.date)}
                  </small>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="hr-hint">Nessun rapporto.</p>
        ),
    },
    {
      key: "turni",
      Icon: CalendarDays,
      label: "Ultimi turni",
      right: `${doneShifts} svolti`,
      body:
        shifts && shifts.length ? (
          <ul className="file-list">
            {shifts
              .filter((x) => !x.cancelled)
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 8)
              .map((x) => (
                <li key={x.id}>
                  <strong>
                    {x.type}
                    {x.title ? ` · ${x.title}` : ""}
                  </strong>
                  <small>
                    {fmtDay(x.date, { weekday: true })} · {x.start}–{x.end}
                  </small>
                </li>
              ))}
          </ul>
        ) : (
          <p className="hr-hint">Nessun turno.</p>
        ),
    },
    {
      key: "udienze",
      Icon: Gavel,
      label: "Udienze",
      right: `${(hearings || []).length}`,
      body:
        hearings && hearings.length ? (
          <ul className="file-list">
            {hearings
              .slice()
              .sort((a, b) => b.date.localeCompare(a.date))
              .slice(0, 8)
              .map((h) => (
                <li key={h.id}>
                  <strong>
                    {h.type} · {h.defendant}
                  </strong>
                  <small>
                    {fmtDay(h.date)} · {h.status === "held" ? "conclusa" : h.status === "cancelled" ? "annullata" : "in programma"}
                    {(h.confirmed || []).includes(id) ? " · presenza confermata" : ""}
                  </small>
                </li>
              ))}
          </ul>
        ) : (
          <p className="hr-hint">Nessuna convocazione.</p>
        ),
    },
    {
      key: "cert",
      Icon: Award,
      label: "Certificazioni",
      right: `${(certs || []).length}`,
      body:
        certs && certs.length ? (
          <ul className="file-list">
            {certs.map((c) => (
              <li key={c.id}>
                <strong>{c.title}</strong>
                <small>
                  {c.category} · {fmtDay(c.date)} · Istruttore {c.instructorNome}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hr-hint">Nessuna certificazione conseguita.</p>
        ),
    },
    {
      key: "permessi",
      Icon: ClipboardList,
      label: "Permessi",
      right: `${leaveDays} giorni nel ${year}`,
      body:
        leave && leave.length ? (
          <ul className="file-list">
            {leave.slice(0, 8).map((r) => {
              const st = LEAVE_STATUS[r.status] || LEAVE_STATUS.pending;
              return (
                <li key={r.id}>
                  <div className="file-list-head">
                    <strong>{r.type}</strong>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <small>
                    {fmtDay(r.from)} → {fmtDay(r.to)}
                  </small>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="hr-hint">Nessuna richiesta.</p>
        ),
    },
    {
      key: "equip",
      Icon: Package,
      label: "Equipaggiamento ricevuto",
      right: `${(equipment || []).length}`,
      body:
        equipment && equipment.length ? (
          <ul className="file-list">
            {equipment.slice(0, 8).map((e) => (
              <li key={e.id}>
                <div className="file-list-head">
                  <strong>Consegna #{e.number}</strong>
                  <small>{euro(e.totale || 0)}</small>
                </div>
                <small>
                  {fmtTimestamp(e.createdAt)}
                  {e.categoria ? ` · ${e.categoria}` : ""} · {(e.items || []).map((it) => `${it.quantita}× ${it.oggetto}`).join(", ") || "—"}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hr-hint">Nessuna consegna registrata.</p>
        ),
    },
    {
      key: "promo",
      Icon: TrendingUp,
      label: "Promozioni",
      right: promo ? `${Object.values(promo.ticks || {}).filter(Boolean).length}/${Object.keys(promo.ticks || {}).length}` : "",
      body: !sheet.configured ? (
        <p className="hr-hint">Foglio del personale non ancora collegato.</p>
      ) : promo ? (
        <div className="file-promo">
          <dl>
            <div>
              <dt>Ultima promozione</dt>
              <dd>{promo.ultima || "—"}</dd>
            </div>
            <div>
              <dt>Giorni passati</dt>
              <dd>{promo.giorni}</dd>
            </div>
            <div>
              <dt>Stato</dt>
              <dd>{promo.stato || "—"}</dd>
            </div>
          </dl>
          <div className="file-promo-ticks">
            {Object.entries(promo.ticks).map(([k, v]) => (
              <Badge key={k} tone={v ? "ok" : "muted"}>
                {v ? "✓ " : ""}
                {k}
              </Badge>
            ))}
          </div>
          {promo.vaglio ? <p className="rec-card-note">{promo.vaglio}</p> : null}
        </div>
      ) : sheet.error ? (
        <p className="hr-hint">{SHEET_ERRORS[sheet.error] || "Foglio non raggiungibile."}</p>
      ) : sheet.data ? (
        <p className="hr-hint">Non presente nel Vaglio Promozioni.</p>
      ) : (
        <p className="hr-hint">Lettura del foglio…</p>
      ),
    },
  ];

  return (
    <div className="section fv2">
      {manager ? (
        <div className="section-toolbar file-search">
          <AgentSearch roster={roster} placeholder="Apri il fascicolo di un altro agente" onPick={(a) => openView("fascicolo", a.id)} />
          {!own ? (
            <button type="button" className="btn-ghost is-small" onClick={() => openView("fascicolo")}>
              Torna al mio fascicolo
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="fv2-grid">
        <div className="fv2-col">
          <header className="fv2-head">
            <span className={`fv2-portrait${photo ? " has-photo" : ""}`}>{photo ? <img src={photo} alt="" /> : initials(agent.nome)}</span>
            <div className="fv2-id">
              <div className="fv2-name">
                <h2>{agent.nome}</h2>
                <RankLine qualifica={agent.qualifica} className="fv2-badge" />
              </div>
              <small>
                {agent.matricola || "—"} · ID {agent.id}
              </small>
            </div>
            <button type="button" className="fv2-outline" onClick={printFile}>
              <Printer size={16} strokeWidth={1.9} />
              Stampa
            </button>
          </header>

          <section className="fv2-dark">
            <div>
              <small>Turni svolti</small>
              <strong>{shifts === null ? "…" : doneShifts}</strong>
              <span>
                {nextShift
                  ? `Prossimo turno ${fmtDay(nextShift.date, { weekday: true })} alle ${nextShift.start}`
                  : own
                    ? "Nessun turno in programma"
                    : "Nessun turno in programma per questo agente"}
              </span>
            </div>
            {own ? (
              <button type="button" onClick={() => openView("turni")}>
                Turni <ChevronRight size={16} strokeWidth={2.2} />
              </button>
            ) : (
              <button type="button" onClick={() => openView("posta", `to:${agent.id}`)}>
                <Mail size={15} strokeWidth={2.2} /> Scrivi
              </button>
            )}
          </section>

          <div className="fv2-stats">
            <div>
              <strong>{reports === null ? "…" : approvedReports}</strong>
              <span>Rapporti approvati</span>
            </div>
            <div>
              <strong>{(certs || []).length}</strong>
              <span>Certificazioni</span>
            </div>
            <div>
              <strong>
                {encomi}
                <em>/</em>
                {richiami}
              </strong>
              <span>Encomi / Richiami</span>
            </div>
          </div>

          <p className="fv2-label">Note di servizio</p>
          <section className="fv2-box fv2-notes">
            {manager && !own ? <NoteForm profile={profile} agent={agent} /> : null}
            {noteList}
          </section>
        </div>

        <div className="fv2-col">
          <p className="fv2-label">Il fascicolo</p>
          <FileRows rows={rows} />
        </div>
      </div>
    </div>
  );
}

// Elenco a righe come nel profilo: icona, voce, valore a destra; la riga
// si apre e mostra il dettaglio.
function FileRows({ rows }) {
  const [open, setOpen] = useState(null);
  return (
    <ul className="fv2-box fv2-rows">
      {rows.map(({ key, Icon, label, right, body }) => {
        const isOpen = open === key;
        return (
          <li key={key} className={isOpen ? "is-open" : undefined}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)}>
              <Icon size={20} strokeWidth={1.8} />
              <span className="fv2-row-label">{label}</span>
              {right ? <span className="fv2-row-right">{right}</span> : null}
              <ChevronDown size={17} strokeWidth={2} className="fv2-chev" />
            </button>
            <AnimatePresence initial={false}>
              {isOpen ? (
                <motion.div
                  className="fv2-row-body"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                >
                  <div>{body}</div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}

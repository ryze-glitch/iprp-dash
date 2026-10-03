"use client";

import { useState } from "react";
import { addDoc, collection, doc, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { Award, CalendarDays, Printer, TrendingUp, ClipboardList, FileText, Gavel, Medal, Package, ShieldAlert, StickyNote, Undo2 } from "lucide-react";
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

function Card({ Icon, title, count, children }) {
  return (
    <section className="hr-card file-card">
      <h3>
        <Icon size={16} strokeWidth={1.9} />
        {title}
        {count !== undefined ? <span className="count-pill">{count}</span> : null}
      </h3>
      {children}
    </section>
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

  return (
    <div className="section">
      {manager ? (
        <div className="section-toolbar file-search">
          <AgentSearch roster={roster} placeholder="Apri il fascicolo di un altro agente" onPick={(a) => openView("fascicolo", a.id)} />
          {id !== me ? (
            <button type="button" className="btn-ghost is-small" onClick={() => openView("fascicolo")}>
              Torna al mio fascicolo
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="file-head">
        <button type="button" className="btn-ghost is-small file-print" onClick={printFile}>
          <Printer size={13} strokeWidth={2} />
          Stampa / PDF
        </button>
        <div className="file-portrait">{photo ? <img src={photo} alt="" /> : <span>{initials(agent.nome)}</span>}</div>
        <div className="file-id">
          <span className="rec-code">Fascicolo Operatore</span>
          <h2>{agent.nome}</h2>
          <RankLine qualifica={agent.qualifica} />
          <dl>
            <div>
              <dt>Matricola</dt>
              <dd>{agent.matricola || "—"}</dd>
            </div>
            <div>
              <dt>Qualifica</dt>
              <dd>{rankLabel(agent.qualifica)}</dd>
            </div>
            <div>
              <dt>ID Discord</dt>
              <dd className="mono">{agent.id}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="stat-grid file-stats">
        {kpis.map(([value, label]) => (
          <div className="stat-tile" key={label}>
            <div className="stat-tile-value">{value}</div>
            <div className="stat-tile-label">{label}</div>
          </div>
        ))}
      </div>

      <div className="file-grid">
        <Card Icon={Medal} title="Note di servizio" count={activeNotes.length}>
          {manager && id !== me ? <NoteForm profile={profile} agent={agent} /> : null}
          {notes && notes.length ? (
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
                      {manager && !n.revoked && id !== me ? (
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
          )}
        </Card>

        <Card Icon={TrendingUp} title="Promozioni">
          {!sheet.configured ? (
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
          )}
        </Card>

        <Card Icon={Award} title="Certificazioni" count={(certs || []).length}>
          {certs && certs.length ? (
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
          )}
        </Card>

        <Card Icon={FileText} title="Rapporti" count={(reports || []).length}>
          {reports && reports.length ? (
            <ul className="file-list">
              {reports.slice(0, 6).map((r) => {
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
          )}
        </Card>

        <Card Icon={Gavel} title="Udienze" count={(hearings || []).length}>
          {hearings && hearings.length ? (
            <ul className="file-list">
              {hearings
                .slice()
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 6)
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
          )}
        </Card>

        <Card Icon={ClipboardList} title="Permessi" count={(leave || []).length}>
          {leave && leave.length ? (
            <ul className="file-list">
              {leave.slice(0, 6).map((r) => {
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
          )}
        </Card>

        <Card Icon={Package} title="Equipaggiamento ricevuto" count={(equipment || []).length}>
          {equipment && equipment.length ? (
            <ul className="file-list">
              {equipment.slice(0, 6).map((e) => (
                <li key={e.id}>
                  <div className="file-list-head">
                    <strong>Consegna #{e.number}</strong>
                    <small>{euro(e.totale || 0)}</small>
                  </div>
                  <small>
                    {fmtTimestamp(e.createdAt)}{e.categoria ? ` · ${e.categoria}` : ""} · {(e.items || []).map((it) => `${it.quantita}× ${it.oggetto}`).join(", ") || "—"}
                  </small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hr-hint">Nessuna consegna registrata.</p>
          )}
        </Card>

        <Card Icon={CalendarDays} title="Ultimi turni" count={doneShifts}>
          {shifts && shifts.length ? (
            <ul className="file-list">
              {shifts
                .filter((s) => !s.cancelled)
                .sort((a, b) => b.date.localeCompare(a.date))
                .slice(0, 6)
                .map((s) => (
                  <li key={s.id}>
                    <strong>
                      {s.type}
                      {s.title ? ` · ${s.title}` : ""}
                    </strong>
                    <small>
                      {fmtDay(s.date, { weekday: true })} · {s.start}–{s.end}
                    </small>
                  </li>
                ))}
            </ul>
          ) : (
            <p className="hr-hint">Nessun turno.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

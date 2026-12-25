"use client";

import { BASE } from "@/lib/base";
import { useMemo, useState } from "react";
import { doc, serverTimestamp, setDoc } from "@/lib/db";
import { Check, Copy, ExternalLink, Link2, Lock, RefreshCw, Search, Sheet, TrendingUp } from "lucide-react";
import { db } from "@/lib/firebaseClient";
import { logAction } from "@/lib/audit";
import { isOwnerId } from "@/lib/hr";
import { isManager } from "@/lib/perm";
import { rankInfo } from "@/lib/ranks";
import { Badge, EmptyState, Field, Status } from "../../ui/Kit";
import { RankLine } from "../../Rank";
import { openView } from "../../useView";
import { SHEET_ERRORS, WEBAPP_RE, callSheet, useSheetBoard } from "./useSheet";

const SHEET_URL = "https://docs.google.com/spreadsheets/d/1h8b2jJyiu2hNlXdrKhtvbv_CQmvHh8nFxC7aqX_2Rps/edit";

function Connect({ profile, current }) {
  const [url, setUrl] = useState(current || "");
  const [status, setStatus] = useState(null);
  const [copied, setCopied] = useState(false);

  async function copyScript() {
    try {
      const text = await (await fetch(`${BASE}/apps-script-dashboard.txt`, { cache: "no-store" })).text();
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setStatus({ kind: "error", text: "Copia non riuscita: il codice è nel file apps-script/Dashboard.gs del progetto." });
    }
  }

  async function save() {
    const clean = url.trim();
    if (!WEBAPP_RE.test(clean))
      return setStatus({
        kind: "error",
        text: "Incolla l'URL dell'app web: inizia con https://script.google.com/macros/s/ e finisce con /exec.",
      });
    setStatus({ kind: "busy", text: "Verifica del collegamento…" });
    const res = await callSheet(clean, profile.accessToken, { action: "list" });
    if (!res.ok) return setStatus({ kind: "error", text: SHEET_ERRORS[res.error] || `Il foglio ha risposto: ${res.error}` });
    try {
      await setDoc(doc(db, "promoConfig", "main"), { webAppUrl: clean, updatedBy: profile.discordId, updatedAt: serverTimestamp() });
      logAction(profile, "impostazioni", "Collegato il foglio PDS - Gestione Personale");
      setStatus({ kind: "ok", text: `Collegato: ${res.rows.length} agenti nel Vaglio Promozioni.` });
    } catch {
      setStatus({ kind: "error", text: "Salvataggio non riuscito." });
    }
  }

  return (
    <section className="hr-card promo-connect">
      <h3>
        <Link2 size={16} strokeWidth={1.9} />
        Collegamento al foglio
      </h3>
      <ol className="promo-steps">
        <li>
          Apri il foglio{" "}
          <a href={SHEET_URL} target="_blank" rel="noreferrer">
            PDS - GESTIONE PERSONALE <ExternalLink size={11} />
          </a>{" "}
          → <b>Estensioni › Apps Script</b>.
        </li>
        <li>
          Aggiungi un file (<b>+ › Script</b>) chiamato “Dashboard” e incolla il codice{" "}
          <button type="button" className="link-btn promo-copy" onClick={copyScript}>
            <Copy size={12} strokeWidth={2} />
            {copied ? "copiato!" : "copia il codice"}
          </button>
          , senza toccare quello già presente. Salva.
        </li>
        <li>
          Scegli la funzione <b>prova</b>, premi <b>Esegui</b> e autorizza.
        </li>
        <li>
          <b>Esegui il deployment › Nuovo deployment › App web</b>: esegui come <b>Me</b>, accesso <b>Chiunque</b>. Copia l&apos;URL che
          finisce con <code>/exec</code>.
        </li>
      </ol>
      <Field label="URL dell'app web">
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

function TickBox({ checked, disabled, busy, label, onChange }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      title={label}
      className={`tick${checked ? " is-on" : ""}${busy ? " is-busy" : ""}`}
      disabled={disabled || busy}
      onClick={() => onChange(!checked)}
    >
      {checked ? <Check size={13} strokeWidth={3} /> : null}
    </button>
  );
}

export default function PromotionsView({ profile }) {
  const manager = isManager(profile);
  const owner = isOwnerId(profile.discordId);
  const board = useSheetBoard(profile, { enabled: manager });
  const [q, setQ] = useState("");
  const [stato, setStato] = useState("tutti");
  const [onlyVaglio, setOnlyVaglio] = useState(false);
  const [sort, setSort] = useState("grado");
  const [busy, setBusy] = useState({});
  const [error, setError] = useState(null);
  const [showConnect, setShowConnect] = useState(false);

  const data = board.data;
  const ticks = data?.ticks || ["Prima", "Seconda", "Terza", "Quarta"];
  const maxDays = Math.max(1, ...(data?.rows || []).map((r) => r.giorni));

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    let list = (data?.rows || [])
      .filter((r) => stato === "tutti" || r.stato.toUpperCase() === stato)
      .filter((r) => !onlyVaglio || r.vaglio || Object.values(r.ticks).some(Boolean))
      .filter((r) => !t || `${r.nome} ${r.grado} ${r.matricola}`.toLowerCase().includes(t));
    if (sort === "giorni") list = list.slice().sort((a, b) => b.giorni - a.giorni);
    if (sort === "nome") list = list.slice().sort((a, b) => a.nome.localeCompare(b.nome));
    // gerarchia dal Dirigente Generale all'Allievo Agente; a parità di grado
    // prima chi aspetta da più giorni, poi per nome
    if (sort === "grado")
      list = list
        .slice()
        .sort(
          (a, b) => (rankInfo(a.grado)?.pos ?? 99) - (rankInfo(b.grado)?.pos ?? 99) || b.giorni - a.giorni || a.nome.localeCompare(b.nome),
        );
    return list;
  }, [data, q, stato, onlyVaglio, sort]);

  async function toggle(r, col, value) {
    const key = `${r.row}-${col}`;
    setBusy((b) => ({ ...b, [key]: true }));
    setError(null);
    const set = (v) =>
      board.patch((d) => ({ ...d, rows: d.rows.map((x) => (x.row === r.row ? { ...x, ticks: { ...x.ticks, [col]: v } } : x)) }));
    set(value);
    const res = await callSheet(board.url, profile.accessToken, { action: "tick", row: r.row, nome: r.nome, col, value });
    if (res.ok) {
      logAction(profile, "promozioni", `${value ? "Spuntata" : "Tolta"} “${col}” per ${r.nome}`, { detail: r.grado, view: "promozioni" });
    } else {
      set(!value);
      setError(SHEET_ERRORS[res.error] || `Il foglio ha risposto: ${res.error}`);
      if (res.error === "row_moved") board.reload();
      if (res.error === "funzione_off") board.patch((d) => ({ ...d, funzione: false }));
    }
    setBusy((b) => ({ ...b, [key]: false }));
  }

  async function toggleFunzione(value) {
    setError(null);
    board.patch((d) => ({ ...d, funzione: value }));
    const res = await callSheet(board.url, profile.accessToken, { action: "funzione", value });
    if (res.ok) logAction(profile, "promozioni", `Attiva Funzione: ${value ? "sì" : "no"}`, { view: "promozioni" });
    else {
      board.patch((d) => ({ ...d, funzione: !value }));
      setError(SHEET_ERRORS[res.error] || `Il foglio ha risposto: ${res.error}`);
    }
  }

  if (!manager) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>Il vaglio delle promozioni è gestito dalla dirigenza.</p>
      </div>
    );
  }

  if (board.configLoading) return <p className="tb-empty">Caricamento…</p>;

  if (!board.configured) {
    return owner ? (
      <Connect profile={profile} />
    ) : (
      <EmptyState
        icon={Sheet}
        title="Foglio non ancora collegato"
        text="Il responsabile deve collegare il foglio PDS - Gestione Personale."
      />
    );
  }

  const counts = (data?.rows || []).reduce(
    (m, r) => {
      m[r.stato.toUpperCase() === "OPERATIVO" ? "op" : "in"] += 1;
      if (r.vaglio || Object.values(r.ticks).some(Boolean)) m.vaglio += 1;
      return m;
    },
    { op: 0, in: 0, vaglio: 0 },
  );

  return (
    <div className="section">
      <div className="promo-bar">
        <span className="promo-source">
          <Sheet size={14} strokeWidth={1.9} />
          Dal foglio <b>Vaglio Promozioni</b>
          {data ? ` · aggiornato alle ${new Date(data.updatedAt).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}` : ""}
        </span>
        {data && data.funzione !== null ? (
          <span className={`promo-funzione${data.funzione ? " is-on" : ""}`}>
            <TickBox checked={data.funzione} label="Attiva Funzione" onChange={toggleFunzione} />
            Attiva Funzione
            <small>{data.funzione ? "modifiche abilitate · si spegne dopo 5 min senza attività" : "attivala per spuntare"}</small>
          </span>
        ) : null}
        <button type="button" className="btn-ghost is-small" onClick={board.reload} disabled={board.loading}>
          <RefreshCw size={13} strokeWidth={2} className={board.loading ? "spin" : undefined} />
          Aggiorna
        </button>
        {owner ? (
          <button type="button" className="btn-ghost is-small" onClick={() => setShowConnect((v) => !v)}>
            <Link2 size={13} strokeWidth={2} />
            Collegamento
          </button>
        ) : null}
        <a className="btn-ghost is-small" href={SHEET_URL} target="_blank" rel="noreferrer">
          <ExternalLink size={13} strokeWidth={2} />
          Apri il foglio
        </a>
      </div>

      {showConnect && owner ? <Connect profile={profile} current={board.url} /> : null}

      <div className="stat-grid promo-kpi">
        <div className="stat-tile">
          <div className="stat-tile-value">{data ? data.rows.length : "…"}</div>
          <div className="stat-tile-label">Agenti nel vaglio</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value is-online">{data ? counts.op : "…"}</div>
          <div className="stat-tile-label">Operativi</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{data ? counts.in : "…"}</div>
          <div className="stat-tile-label">Inattivi</div>
        </div>
        <div className="stat-tile">
          <div className="stat-tile-value">{data ? counts.vaglio : "…"}</div>
          <div className="stat-tile-label">Con valutazioni in corso</div>
        </div>
      </div>

      <div className="audit-filters">
        <label className="search-box">
          <Search size={14} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca per nome, grado o matricola" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="select-box" value={stato} onChange={(e) => setStato(e.target.value)} aria-label="Stato">
          <option value="tutti">Tutti gli stati</option>
          <option value="OPERATIVO">Operativi</option>
          <option value="INATTIVO">Inattivi</option>
        </select>
        <select className="select-box" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordina">
          <option value="grado">Ordine di grado</option>
          <option value="giorni">Più giorni dall&apos;ultima promozione</option>
          <option value="foglio">Ordine del foglio</option>
          <option value="nome">Nome</option>
        </select>
        <label className="check-row promo-only">
          <input type="checkbox" checked={onlyVaglio} onChange={(e) => setOnlyVaglio(e.target.checked)} />
          <span>Solo valutazioni in corso</span>
        </label>
      </div>

      {board.error ? <p className="hr-status is-error">{SHEET_ERRORS[board.error] || `Il foglio ha risposto: ${board.error}`}</p> : null}
      {error ? <p className="hr-status is-error">{error}</p> : null}

      {!data ? (
        board.loading || !board.error ? (
          <p className="tb-empty">Lettura del foglio…</p>
        ) : null
      ) : rows.length === 0 ? (
        <EmptyState icon={TrendingUp} title="Nessun agente" text="Prova a cambiare i filtri." />
      ) : (
        <div className="promo-table-wrap">
          <table className="promo-table">
            <thead>
              <tr>
                <th>Agente</th>
                <th>Ultima promozione</th>
                <th>Stato</th>
                <th>Giorni passati</th>
                {ticks.map((t) => (
                  <th key={t} className="is-tick">
                    {t}
                  </th>
                ))}
                <th>Promozioni al vaglio</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const tier = rankInfo(r.grado);
                const prev = i > 0 ? rankInfo(rows[i - 1].grado) : null;
                const groupHead =
                  sort === "grado" && (i === 0 || tier?.tier !== prev?.tier) ? (
                    <tr key={`g-${r.row}`} className={`promo-group tier-${tier?.tier || "none"}`}>
                      <td colSpan={5 + ticks.length}>
                        <span className="promo-group-dot" aria-hidden="true" />
                        {tier?.tierName || "Altri gradi"}
                        <small>{rows.filter((x) => rankInfo(x.grado)?.tier === tier?.tier).length}</small>
                      </td>
                    </tr>
                  ) : null;
                return [
                  groupHead,
                  <tr key={r.row}>
                    <td data-label="Agente">
                      {r.discordId ? (
                        <button type="button" className="promo-name" onClick={() => openView("fascicolo", r.discordId)}>
                          {r.nome}
                        </button>
                      ) : (
                        <span className="promo-name">{r.nome}</span>
                      )}
                      <RankLine qualifica={r.grado} />
                    </td>
                    <td data-label="Ultima promozione">{r.ultima || "—"}</td>
                    <td data-label="Stato">
                      <Badge tone={r.stato.toUpperCase() === "OPERATIVO" ? "ok" : "warn"}>{r.stato || "—"}</Badge>
                    </td>
                    <td data-label="Giorni passati">
                      <span className="promo-days">
                        <span className="promo-days-track">
                          <i style={{ width: `${Math.max(3, (r.giorni / maxDays) * 100)}%` }} />
                        </span>
                        <b>{r.giorni}</b>
                      </span>
                    </td>
                    {ticks.map((t) => (
                      <td key={t} className="is-tick" data-label={t}>
                        <TickBox
                          checked={Boolean(r.ticks[t])}
                          busy={busy[`${r.row}-${t}`]}
                          disabled={data.funzione === false}
                          label={data.funzione === false ? `${t} · attiva la funzione per modificare` : `${t} · ${r.nome}`}
                          onChange={(v) => toggle(r, t, v)}
                        />
                      </td>
                    ))}
                    <td data-label="Al vaglio" className="promo-vaglio">
                      {r.vaglio || <span className="hr-hint">—</span>}
                    </td>
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

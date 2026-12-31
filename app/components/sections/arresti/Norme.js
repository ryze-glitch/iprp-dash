"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Check, ExternalLink, PenLine, RefreshCw, Search, X } from "lucide-react";
import { logAction } from "@/lib/audit";
import { api } from "@/lib/db";
import { fmtTimestamp } from "@/lib/dates";
import { dataIt } from "@/lib/arresti/lettura";
import { euro } from "@/lib/arresti/motore";
import { NOMI_REGOLE, controllaModifica, descriviModifica } from "@/lib/arresti/norme";
import { Badge, Dialog, Field, Status } from "../../ui/Kit";

const chiama = (azione, dati = {}) => api("/api/arresti", { azione, ...dati });
const intero = (t) => (/^\d+$/.test(String(t).trim()) ? Number(t) : NaN);

const FONTE = {
  invariata: ["Invariata", "ok"],
  prima: ["Controllata", "ok"],
  cambiata: ["Cambiata", "warn"],
  differenze: ["Differenze", "warn"],
  irraggiungibile: ["Non raggiungibile", "danger"],
};

function Proponi({ norme, modifiche: iniziali, onClose, onFatto }) {
  const [mods, setMods] = useState(iniziali);
  const [motivo, setMotivo] = useState("");
  const [status, setStatus] = useState(null);
  const errori = mods.map((m) => controllaModifica(m, norme)).filter(Boolean);
  async function invia(e) {
    e.preventDefault();
    setStatus({ kind: "busy", text: "Invio la proposta…" });
    try {
      await chiama("proponi", { modifiche: mods, motivo: motivo.trim() });
      onFatto();
    } catch (x) {
      setStatus({ kind: "error", text: x.message || "Proposta non inviata: riprova." });
    }
  }
  return (
    <Dialog title="Proponi la modifica" kicker="Norme" onClose={onClose}>
      <form className="hr-card is-plain" onSubmit={invia}>
        <ul className="va-modifiche">
          {mods.map((m, i) => (
            <li key={i}>
              {descriviModifica(m, norme)}
              {mods.length > 1 ? (
                <button type="button" onClick={() => setMods(mods.filter((_, j) => j !== i))} aria-label="Togli questa modifica">
                  <X size={13} strokeWidth={2.2} />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <Field label="Motivo o direttiva di riferimento">
          <textarea rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} autoFocus />
        </Field>
        <p className="hr-hint">Le norme in uso non cambiano finché la Dirigenza non approva.</p>
        <Status status={errori.length ? { kind: "error", text: errori[0] } : status} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="submit" className="btn-accent" disabled={!motivo.trim() || errori.length > 0 || status?.kind === "busy"}>
            Invia la proposta
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function ModificaVoce({ dove, voce, norme, onClose, onProponi }) {
  const [mesi, setMesi] = useState(String(voce.mesi));
  const [multa, setMulta] = useState(String(voce.multa));
  const mods = [["mesi", mesi], ["multa", multa]].filter(([k, t]) => intero(t) !== voce[k]).map(([campo, t]) => ({ dove, id: voce.id, campo, da: voce[campo], a: intero(t) }));
  const no = mods.map((m) => controllaModifica(m, norme)).find(Boolean);
  return (
    <Dialog title={voce.nome} kicker={voce.art} onClose={onClose}>
      <div className="hr-card is-plain">
        <p className="hr-hint">{voce.testo}</p>
        <div className="va-due">
          <Field label="Mesi di reclusione">
            <input inputMode="numeric" value={mesi} onChange={(e) => setMesi(e.target.value)} />
          </Field>
          <Field label="Sanzione (€)">
            <input inputMode="numeric" value={multa} onChange={(e) => setMulta(e.target.value)} />
          </Field>
        </div>
        <Status status={no ? { kind: "error", text: no } : null} />
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="button" className="btn-accent" disabled={!mods.length || Boolean(no)} onClick={() => onProponi(mods)}>
            Prosegui
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export default function Norme({ norme, info, profile, onCambia }) {
  const [q, setQ] = useState("");
  const [voce, setVoce] = useState(null);
  const [mods, setMods] = useState(null);
  const [status, setStatus] = useState(null);
  const [controlla, setControlla] = useState("");
  const [foglio, setFoglio] = useState(null);
  const fonti = info?.fonti || {};
  const t = q.trim().toLowerCase();
  const filtra = (l) => l.filter((r) => !t || `${r.art} ${r.nome}`.toLowerCase().includes(t));

  async function controllaFonte(id) {
    setControlla(id);
    setStatus(null);
    try {
      const r = await chiama("fonte", { id });
      if (id === "codice") setFoglio(r.foglio || null);
      await onCambia();
    } catch (e) {
      setStatus({ kind: "error", text: e.message || "Controllo non riuscito." });
    }
    setControlla("");
  }
  async function decidi(p, esito) {
    setStatus({ kind: "busy", text: "Salvo…" });
    try {
      await chiama("decidi", { id: p.id, esito });
      logAction(profile, "arresti", esito === "approvata" ? "Norme aggiornate" : "Proposta sulle norme respinta", { detail: p.modifiche.map((m) => descriviModifica(m, norme)).join("; "), view: "arresti" });
      setStatus({ kind: "ok", text: esito === "approvata" ? "Norme aggiornate: valgono dalle prossime analisi." : "Proposta respinta." });
      setFoglio(null);
      await onCambia();
    } catch (e) {
      setStatus({ kind: "error", text: e.message || "Non salvato: riprova." });
    }
  }
  const righe = (dove, l) =>
    filtra(l).map((r) => (
      <tr key={r.id}>
        <td data-l="Articolo">
          <strong>{r.art}</strong>
          <span>{r.nome}</span>
        </td>
        <td data-l="Mesi" className="is-num">
          {r.mesi}
        </td>
        <td data-l="Sanzione" className="is-num">
          {euro(r.multa)}
        </td>
        <td className="is-num">
          <button type="button" className="btn-ghost is-small" onClick={() => setVoce({ dove, voce: r })}>
            <PenLine size={12} strokeWidth={2} />
            Modifica
          </button>
        </td>
      </tr>
    ));

  return (
    <div className="va-norme">
      <Status status={status} />
      <section className="hr-card">
        <div className="hr-card-head">
          <h3>Fonti ufficiali</h3>
          <span className="hr-hint">
            Versione {norme.versione}, aggiornata il {dataIt(norme.aggiornata)}
          </span>
        </div>
        <ul className="va-fonti">
          {norme.fonti.map((f) => {
            const s = fonti[f.id];
            const [nome, tono] = FONTE[s?.esito] || ["Mai controllata", "muted"];
            return (
              <li key={f.id}>
                <a href={f.url} target="_blank" rel="noreferrer">
                  {f.nome}
                  <ExternalLink size={12} strokeWidth={2} aria-label="si apre in un'altra scheda" />
                </a>
                <span className="hr-hint">{s ? `Controllo del ${fmtTimestamp(s.at)}` : "Si usa la versione salvata"}</span>
                <Badge tone={tono}>{nome}</Badge>
                <button type="button" className="btn-ghost is-small" onClick={() => controllaFonte(f.id)} disabled={Boolean(controlla)}>
                  <RefreshCw size={12} strokeWidth={2} className={controlla === f.id ? "spin" : undefined} />
                  Controlla
                </button>
              </li>
            );
          })}
        </ul>
        {Object.values(fonti).some((s) => s.esito === "irraggiungibile") ? <p className="hr-status is-warn">Una fonte non è raggiungibile: si continua con l&apos;ultima versione verificata, che potrebbe non essere aggiornata.</p> : null}
        {Object.entries(fonti).some(([k, s]) => k !== "codice" && s.esito === "cambiata") ? <p className="hr-status is-warn">Una fonte è cambiata dall&apos;ultimo controllo: rileggila e proponi le modifiche necessarie.</p> : null}
        {foglio ? (
          <div className="va-foglio">
            {foglio.modifiche.length ? (
              <>
                <p className="hr-status is-warn">Il foglio ufficiale è diverso dalle norme in uso in {foglio.modifiche.length} punti.</p>
                <ul className="va-modifiche">
                  {foglio.modifiche.map((m) => (
                    <li key={`${m.id}-${m.campo}`}>{descriviModifica(m, norme)}</li>
                  ))}
                </ul>
                <button type="button" className="btn-accent" onClick={() => setMods(foglio.modifiche)}>
                  Proponi l&apos;aggiornamento
                </button>
              </>
            ) : (
              <p className="hr-status is-ok">Mesi e sanzioni coincidono con il foglio ufficiale.</p>
            )}
            {[["Articoli nuovi nel foglio", foglio.nuovi], ["Non più nel foglio", foglio.mancanti], ["Da controllare a mano", foglio.dubbi]].map(([n, l]) => (l.length ? <p key={n} className="hr-hint">{n}: {l.join("; ")}</p> : null))}
          </div>
        ) : null}
      </section>

      {info?.inAttesa?.length ? (
        <section className="hr-card">
          <h3>
            Proposte da approvare <span className="count-pill">{info.inAttesa.length}</span>
          </h3>
          <ul className="va-proposte">
            {info.inAttesa.map((p) => (
              <li key={p.id}>
                <div>
                  <ul className="va-modifiche">
                    {p.modifiche.map((m, i) => (
                      <li key={i}>{descriviModifica(m, norme)}</li>
                    ))}
                  </ul>
                  <p>{p.motivo}</p>
                  <small>
                    Proposta di {p.byNome}, {fmtTimestamp(p.at)}
                  </small>
                </div>
                {info.admin ? (
                  <div className="rg-tasti">
                    <button type="button" className="rg-btn is-approvata" onClick={() => decidi(p, "approvata")}>
                      <Check size={15} strokeWidth={2.4} />
                      Approva
                    </button>
                    <button type="button" className="rg-btn is-respinta" onClick={() => decidi(p, "respinta")}>
                      <X size={15} strokeWidth={2.4} />
                      Respingi
                    </button>
                  </div>
                ) : (
                  <Badge tone="info">In attesa della Dirigenza</Badge>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="hr-card">
        <h3>Limiti e numerazioni</h3>
        <dl className="va-regole">
          {Object.entries(NOMI_REGOLE).map(([k, n]) => (
            <div key={k}>
              <dt>{n}</dt>
              <dd>
                {String(norme.regole[k]).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}
                <button
                  type="button"
                  className="hr-icon-btn"
                  aria-label={`Modifica ${n}`}
                  onClick={() => {
                    const a = intero(window.prompt(`${n}: nuovo valore`, norme.regole[k]) ?? "");
                    if (Number.isInteger(a) && a !== norme.regole[k]) setMods([{ dove: "regole", id: k, da: norme.regole[k], a }]);
                  }}
                >
                  <PenLine size={12} strokeWidth={2} />
                </button>
              </dd>
            </div>
          ))}
          {Object.entries(norme.regole.armadietti).map(([c, [da, a]]) => (
            <div key={c}>
              <dt>Armadietti {c}</dt>
              <dd>
                {da}–{a}
                <button
                  type="button"
                  className="hr-icon-btn"
                  aria-label={`Modifica armadietti ${c}`}
                  onClick={() => {
                    const m = /^\s*(\d+)\D+(\d+)\s*$/.exec(window.prompt(`Armadietti ${c}: dal numero al numero`, `${da}-${a}`) || "");
                    if (m) setMods([{ dove: "armadietti", id: c, da: [da, a], a: [Number(m[1]), Number(m[2])] }]);
                  }}
                >
                  <PenLine size={12} strokeWidth={2} />
                </button>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="hr-card">
        <div className="hr-card-head">
          <h3>Vademecum</h3>
          <label className="search-box">
            <Search size={14} strokeWidth={1.9} />
            <input type="search" placeholder="Cerca articolo o reato" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
        </div>
        <div className="va-scorri">
          <table className="va-tabella is-norme">
            <thead>
              <tr>
                <th>Articolo</th>
                <th className="is-num">Mesi</th>
                <th className="is-num">Sanzione</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {righe("reati", norme.reati)}
              {righe("cds", norme.cds)}
            </tbody>
          </table>
        </div>
      </section>

      <AnimatePresence>
        {voce ? (
          <ModificaVoce
            key="v"
            {...voce}
            norme={norme}
            onClose={() => setVoce(null)}
            onProponi={(m) => {
              setVoce(null);
              setMods(m);
            }}
          />
        ) : null}
        {mods ? (
          <Proponi
            key="p"
            norme={norme}
            modifiche={mods}
            onClose={() => setMods(null)}
            onFatto={() => {
              setMods(null);
              setStatus({ kind: "ok", text: "Proposta inviata: ora la valuta la Dirigenza." });
              onCambia();
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

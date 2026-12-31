"use client";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle2, Copy, FileText, HelpCircle, MinusCircle, RotateCcw, XCircle } from "lucide-react";
import { dataIt } from "@/lib/arresti/lettura";
import { euro } from "@/lib/arresti/motore";
import { ETICHETTE, richiestaCorrezione, testoReport } from "@/lib/arresti/testi";
import { Badge, Dialog, Field } from "../../ui/Kit";

export const TONO = { corretto: "ok", materiale: "warn", verificare: "warn", sostanziale: "danger", assente: "muted" };
export const TONO_ESITO = { CORRETTO: "ok", "DA CORREGGERE": "warn", IRREGOLARE: "danger" };
export const ESITO = { CORRETTO: "Corretto", "DA CORREGGERE": "Da correggere", IRREGOLARE: "Irregolare" };
const ICONA = { corretto: CheckCircle2, materiale: AlertTriangle, verificare: HelpCircle, sostanziale: XCircle, assente: MinusCircle };
const GRUPPI = [
  ["sostanziale", "Errori sostanziali"],
  ["materiale", "Errori materiali"],
  ["verificare", "Da verificare"],
];
const voto = (n) => String(n).replace(".", ",");
const mesi = (n) => (n === null || n === undefined ? "Non letto" : `${n} ${n === 1 ? "mese" : "mesi"}`);

export function Stato({ esito }) {
  const I = ICONA[esito];
  return (
    <span className={`va-stato is-${TONO[esito]}`}>
      <I size={14} strokeWidth={2} aria-hidden="true" />
      {ETICHETTE[esito]}
    </span>
  );
}

function Rilievo({ r, onEscludi, onRipristina }) {
  const I = ICONA[r.tipo];
  const escluso = r.escluso !== undefined;
  return (
    <li className={`va-rilievo is-${TONO[r.tipo]}${escluso ? " is-escluso" : ""}`}>
      <I size={17} strokeWidth={2} aria-hidden="true" />
      <div>
        <strong>{r.titolo}</strong>
        <p>{r.testo}</p>
        {r.correzione && !escluso ? <p className="va-correzione">{r.correzione}</p> : null}
        <small>{escluso ? `Escluso: ${r.escluso}` : r.fonte}</small>
      </div>
      {onEscludi ? (
        <button type="button" className="btn-ghost is-small" onClick={() => (escluso ? onRipristina(r) : onEscludi(r))}>
          {escluso ? "Ripristina" : "Escludi"}
        </button>
      ) : null}
    </li>
  );
}

function TestoDaCopiare({ titolo, nota, testo, onClose, onCopia }) {
  const [t, setT] = useState(testo);
  return (
    <Dialog title={titolo} kicker="Verbali d'arresto" onClose={onClose} wide>
      <div className="hr-card is-plain">
        <textarea rows={16} value={t} onChange={(e) => setT(e.target.value)} aria-label={titolo} />
        <p className="hr-hint">{nota}</p>
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Chiudi
          </button>
          <button type="button" className="btn-accent" onClick={() => onCopia(t)}>
            <Copy size={14} strokeWidth={2} />
            Copia testo
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function Esclusione({ r, onClose, onConferma }) {
  const [t, setT] = useState("");
  return (
    <Dialog title="Escludi il rilievo" kicker={r.titolo} onClose={onClose}>
      <form
        className="hr-card is-plain"
        onSubmit={(e) => {
          e.preventDefault();
          if (t.trim()) onConferma(t.trim());
        }}
      >
        <p className="hr-hint">Il rilievo resta visibile ma non conta più per esito e valutazione. Resta scritto chi lo ha escluso e perché.</p>
        <Field label="Motivo">
          <textarea rows={3} maxLength={300} value={t} onChange={(e) => setT(e.target.value)} autoFocus />
        </Field>
        <div className="hr-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Annulla
          </button>
          <button type="submit" className="btn-accent" disabled={!t.trim()}>
            Escludi
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export default function Report({ v, r, motore, confronto = [], correzioni = [], onEscludi, onRipristina, onDati, onCopiato }) {
  const [finestra, setFinestra] = useState(null);
  const p = r.pene;
  const attivi = r.rilievi.filter((x) => x.escluso === undefined);
  const esclusi = r.rilievi.filter((x) => x.escluso !== undefined);
  const corretta = correzioni.reduce((t, c) => t.split(c.errato).join(c.corretto), v.descrizione);
  async function copia(t) {
    try {
      await navigator.clipboard.writeText(t);
      onCopiato("Testo copiato.");
    } catch {
      onCopiato("Copia non riuscita: seleziona il testo a mano.");
    }
  }
  const differenza = (previsto, riportato, f) => (riportato === null ? "Nel modulo non è leggibile" : previsto === riportato ? "Come nel modulo" : `Nel modulo: ${f(riportato)}`);
  const CIFRE = [
    ["Reclusione prevista", mesi(p.applicabile), differenza(p.applicabile, p.mesiRiportati, mesi), p.mesiRiportati !== null && p.mesiRiportati !== p.applicabile],
    ["Somma dei reati", mesi(p.teorica), p.teorica > p.applicabile ? `Si applica il massimo di ${p.applicabile}` : "Sotto il massimo", false],
    ["Sanzione prevista", euro(p.multa), p.amministrative ? `Più ${euro(p.amministrative)} di illeciti stradali` : differenza(p.multa, p.multaRiportata, euro), !p.amministrative && p.multaRiportata !== null && p.multaRiportata !== p.multa],
    ["Mesi cumulativi", p.cumulativi === undefined ? "Non calcolati" : mesi(p.cumulativi), p.cumulativi === undefined ? "Fedina non controllata" : p.cumulativi > p.soglia ? "Oltre la soglia di ergastolo" : "Sotto la soglia di ergastolo", p.cumulativi > p.soglia],
  ];
  return (
    <article className="va-report">
      <section className={`hr-card va-testata is-${TONO_ESITO[r.esito]}`}>
        <div className="va-voto" aria-label={`Valutazione ${voto(r.voto)} su 10`}>
          <strong>{voto(r.voto)}</strong>
          <span>su 10</span>
        </div>
        <div className="va-chi">
          <h2>Verifica arresto – {v.nome || "nome non letto"}</h2>
          <div className="rec-card-meta">
            <Badge tone={TONO_ESITO[r.esito]}>{ESITO[r.esito]}</Badge>
            {v.nascita ? <span>Nascita {dataIt(v.nascita)}</span> : null}
            {v.arresto ? <span>Arresto {dataIt(v.arresto)}</span> : null}
            {v.corpi.length ? <span>{v.corpi.join(", ")}</span> : null}
          </div>
        </div>
        <div className="va-tasti">
          {onDati ? (
            <button type="button" className="btn-ghost" onClick={onDati}>
              <RotateCcw size={14} strokeWidth={2} />
              Correggi i dati
            </button>
          ) : null}
          <button type="button" className="btn-ghost" onClick={() => copia(testoReport(v, r))}>
            <Copy size={14} strokeWidth={2} />
            Copia report
          </button>
          {attivi.length ? (
            <button type="button" className="btn-accent" onClick={() => setFinestra("richiesta")}>
              <FileText size={14} strokeWidth={2} />
              Richiesta di correzione
            </button>
          ) : null}
        </div>
      </section>

      {!r.analizzata ? <p className="hr-status is-warn">La descrizione non è stata analizzata dall&apos;AI: il report contiene solo i controlli automatici su dati, pene e procedura.</p> : null}

      <div className="va-cifre">
        {CIFRE.map(([k, val, nota, male]) => (
          <div key={k} className="hr-card">
            <span className="va-label">{k}</span>
            <strong>{val}</strong>
            <small className={male ? "is-male" : undefined}>{nota}</small>
          </div>
        ))}
      </div>

      {GRUPPI.map(([tipo, titolo]) => {
        const l = attivi.filter((x) => x.tipo === tipo);
        return l.length ? (
          <section key={tipo} className="hr-card">
            <h3>
              {titolo} <span className="count-pill">{l.length}</span>
            </h3>
            <ul className="va-rilievi">
              {l.map((x) => (
                <Rilievo key={x.id} r={x} onEscludi={onEscludi ? (y) => setFinestra(y) : null} onRipristina={onRipristina} />
              ))}
            </ul>
          </section>
        ) : null;
      })}

      {confronto.length ? (
        <section className="hr-card">
          <h3>
            Confronto con gli altri verbali <span className="count-pill">{confronto.length}</span>
          </h3>
          <ul className="va-rilievi">
            {confronto.map((x) => (
              <Rilievo key={x.id} r={{ ...x, fonte: "Dati dei verbali caricati insieme" }} />
            ))}
          </ul>
        </section>
      ) : null}

      <section className="hr-card">
        <h3>Reati contestati</h3>
        {r.reati.length || r.cds.length ? (
          <div className="va-scorri">
            <table className="va-tabella">
              <thead>
                <tr>
                  <th>Reato</th>
                  <th>Esito</th>
                  <th>Motivo</th>
                  <th className="is-num">Mesi</th>
                  <th className="is-num">Sanzione</th>
                </tr>
              </thead>
              <tbody>
                {r.reati.map((x) => (
                  <tr key={x.id}>
                    <td data-l="Reato">
                      <strong>{x.art}</strong>
                      <span>{x.nome}</span>
                    </td>
                    <td data-l="Esito">
                      <Stato esito={x.esito} />
                    </td>
                    <td data-l="Motivo">
                      {x.motivo}
                      {x.citazione ? <q>{x.citazione}</q> : null}
                      <small>{x.fonte}</small>
                    </td>
                    <td data-l="Mesi" className="is-num">
                      {x.mesi}
                    </td>
                    <td data-l="Sanzione" className="is-num">
                      {euro(x.multa)}
                    </td>
                  </tr>
                ))}
                {r.cds.map((x) => (
                  <tr key={x.id}>
                    <td data-l="Illecito">
                      <strong>{x.art}</strong>
                      <span>{x.nome}</span>
                    </td>
                    <td data-l="Esito">
                      <span className="va-stato is-muted">Illecito stradale</span>
                    </td>
                    <td data-l="Accessori">{[x.accessoria, x.punti].filter(Boolean).join(", ") || "Nessuna sanzione accessoria"}</td>
                    <td data-l="Mesi" className="is-num">
                      {x.mesi}
                    </td>
                    <td data-l="Sanzione" className="is-num">
                      {euro(x.multa)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="hr-hint">Nessun reato indicato.</p>
        )}
      </section>

      <section className="hr-card">
        <h3>Controllo procedurale</h3>
        <ul className="va-controlli">
          {r.controlli.map((c) => (
            <li key={c.voce}>
              <span>{c.nome}</span>
              <span>{c.testo}</span>
              <Stato esito={c.esito} />
            </li>
          ))}
        </ul>
      </section>

      {r.avvisi.length ? (
        <section className="hr-card">
          <h3>Promemoria</h3>
          <ul className="va-avvisi">
            {r.avvisi.map((a) => (
              <li key={a.titolo}>
                <strong>{a.titolo}</strong>
                <p>{a.testo}</p>
                <small>{a.fonte}</small>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {correzioni.length ? (
        <section className="hr-card">
          <div className="hr-card-head">
            <h3>Descrizione corretta</h3>
            <button type="button" className="btn-ghost is-small" onClick={() => copia(corretta)}>
              <Copy size={13} strokeWidth={2} />
              Copia
            </button>
          </div>
          <p className="va-corretta">{corretta}</p>
          <p className="hr-hint">Cambiano solo le parole segnalate come errori di scrittura: la dinamica resta quella dell&apos;operatore.</p>
        </section>
      ) : null}

      {esclusi.length ? (
        <section className="hr-card">
          <h3>Esclusi da un superiore</h3>
          <ul className="va-rilievi">
            {esclusi.map((x) => (
              <Rilievo key={x.id} r={x} onEscludi={onEscludi ? () => {} : null} onRipristina={onRipristina} />
            ))}
          </ul>
        </section>
      ) : null}

      <p className="hr-hint">
        Norme versione {r.norme.versione}, aggiornate il {dataIt(r.norme.aggiornata)}
        {motore ? `. Descrizione letta da ${motore}` : ""}. Il report è un supporto: ogni decisione spetta a un superiore.
      </p>

      <AnimatePresence>
        {finestra === "richiesta" ? (
          <TestoDaCopiare key="r" titolo="Richiesta di correzione" nota="Non viene inviata a nessuno: copiala e mandala tu all'operatore." testo={richiestaCorrezione(v, r)} onClose={() => setFinestra(null)} onCopia={copia} />
        ) : finestra ? (
          <Esclusione
            key="e"
            r={finestra}
            onClose={() => setFinestra(null)}
            onConferma={(motivo) => {
              onEscludi(finestra, motivo);
              setFinestra(null);
            }}
          />
        ) : null}
      </AnimatePresence>
    </article>
  );
}

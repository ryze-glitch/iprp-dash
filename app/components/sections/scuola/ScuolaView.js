"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpenCheck, Check, CheckCircle2, ChevronRight, RotateCcw, Search, XCircle } from "lucide-react";
import { CASI, DECISIONI } from "@/lib/arresti/casi";
import { correggi, MODULO_VUOTO, PAGINE } from "@/lib/arresti/esercizio";
import { dataIt } from "@/lib/arresti/lettura";
import { euro } from "@/lib/arresti/motore";
import { CORPI, NORME } from "@/lib/arresti/regole";
import { Badge, Dialog, Field } from "../../ui/Kit";

// Scuola Allievi: si legge un caso inventato, si decide come procedere e si compila il modulo arresti di prova.
// La correzione la fa lib/arresti/esercizio.js nel browser: niente viene inviato, il voto migliore resta su questo dispositivo.
const CHIAVE = "iprp_scuola_arresti";
const LIVELLI = { Base: "ok", Medio: "info", Difficile: "warn" };
const ICONA = { corretto: CheckCircle2, incompleto: AlertTriangle, sbagliato: XCircle };
const TONO = { corretto: "ok", incompleto: "warn", sbagliato: "danger" };
const virgola = (n) => String(n).replace(".", ",");
const cerca = (l, q) => {
  const t = q.trim().toLowerCase();
  return t ? l.filter((r) => `${r.art} ${r.nome} ${r.testo || ""}`.toLowerCase().includes(t)) : l;
};

function leggiVoti() {
  try {
    return JSON.parse(localStorage.getItem(CHIAVE)) || {};
  } catch {
    return {};
  }
}

function Cerca({ q, onQ, testo }) {
  return (
    <label className="search-box sa-cerca">
      <Search size={15} strokeWidth={2} aria-hidden="true" />
      <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={testo} aria-label={testo} />
    </label>
  );
}

function CodicePenale({ onClose }) {
  const [q, setQ] = useState("");
  const l = cerca(NORME.reati, q);
  return (
    <Dialog title="Codice Penale" kicker="Mesi e sanzioni" onClose={onClose} wide>
      <div className="hr-card is-plain">
        <Cerca q={q} onQ={setQ} testo="Cerca un articolo o una parola" />
        <ul className="sa-codice">
          {l.map((r) => (
            <li key={r.id}>
              <div>
                <strong>{r.art}</strong> {r.nome}
                {r.testo ? <p>{r.testo}</p> : null}
                {r.note && r.note !== "/" ? <p>Nota: {r.note}</p> : null}
              </div>
              <span>
                {r.mesi} {r.mesi === 1 ? "mese" : "mesi"}
                <br />
                {euro(r.multa)}
              </span>
            </li>
          ))}
        </ul>
        {l.length ? null : <p className="hr-hint">Nessun reato trovato.</p>}
      </div>
    </Dialog>
  );
}

function Caso({ c }) {
  return (
    <section className="hr-card sa-caso">
      <div className="rec-card-meta">
        <Badge tone={LIVELLI[c.livello]}>{c.livello}</Badge>
        <span>Caso inventato</span>
      </div>
      <h2>{c.titolo}</h2>
      {c.racconto.map((t) => (
        <p key={t}>{t}</p>
      ))}
      <dl>
        {c.scheda.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Elenco({ voti, onApri }) {
  const fatti = CASI.filter((c) => voti[c.id] !== undefined);
  const media = fatti.length ? Math.round((fatti.reduce((t, c) => t + voti[c.id], 0) / fatti.length) * 10) / 10 : null;
  return (
    <div className="va-corpo">
      <div className="va-cifre sa-cifre">
        <div className="hr-card">
          <span className="va-label">Casi svolti</span>
          <strong>
            {fatti.length} su {CASI.length}
          </strong>
        </div>
        <div className="hr-card">
          <span className="va-label">Media dei voti migliori</span>
          <strong>{media === null ? "Nessun voto" : `${virgola(media)} su 10`}</strong>
        </div>
      </div>
      <ul className="sa-elenco">
        {CASI.map((c) => (
          <li key={c.id}>
            <button type="button" className="hr-card" onClick={() => onApri(c)}>
              <span className="sa-riga">
                <Badge tone={LIVELLI[c.livello]}>{c.livello}</Badge>
                {voti[c.id] === undefined ? <small>Da fare</small> : <small className="is-fatto">Voto migliore {virgola(voti[c.id])}</small>}
              </span>
              <strong>{c.titolo}</strong>
              <span className="sa-inizio">{c.racconto[0]}</span>
              <span className="sa-apri">
                {voti[c.id] === undefined ? "Inizia" : "Riprova"} <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="hr-hint">I voti restano solo su questo dispositivo. Le pene sono quelle del Codice Penale di IPRP, aggiornato il {dataIt(NORME.aggiornata)}.</p>
    </div>
  );
}

function Decisione({ onScegli }) {
  return (
    <section className="hr-card">
      <h3>Come procedi?</h3>
      <p className="hr-hint">Prima di compilare il modulo bisogna capire se spetta a voi condannare.</p>
      <div className="sa-scelte">
        {Object.entries(DECISIONI).map(([k, t]) => (
          <button key={k} type="button" className="btn-ghost" onClick={() => onScegli(k)}>
            {t}
            <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
}

function Riscontro({ c, scelta, onModulo, onRiprova, onProssimo, onElenco }) {
  const ok = scelta === c.decisione;
  const I = ok ? CheckCircle2 : XCircle;
  return (
    <section className="hr-card">
      <div className={`va-rilievo is-${ok ? "ok" : "danger"} sa-riscontro`} role="status">
        <I size={19} strokeWidth={2} aria-hidden="true" />
        <div>
          <strong>{ok ? "Decisione corretta" : "Decisione sbagliata"}</strong>
          {ok ? null : <p>La risposta giusta è: {DECISIONI[c.decisione].toLowerCase()}.</p>}
          <p>{c.perche}</p>
        </div>
      </div>
      <div className="hr-actions">
        {c.decisione === "arresto" ? (
          <button type="button" className="btn-accent" onClick={onModulo}>
            Compila il modulo <ArrowRight size={15} strokeWidth={2} />
          </button>
        ) : (
          <>
            <button type="button" className="btn-ghost" onClick={ok ? onElenco : onRiprova}>
              {ok ? "Torna ai casi" : "Riprova"}
            </button>
            <button type="button" className="btn-accent" onClick={onProssimo}>
              Prossimo caso <ArrowRight size={15} strokeWidth={2} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}

function Reati({ scelti, onChange }) {
  const [q, setQ] = useState("");
  const l = cerca(NORME.reati.map(({ id, art, nome }) => ({ id, art, nome })), q);
  return (
    <fieldset className="sa-reati">
      <legend className="va-label">Reati e capi d&apos;accusa</legend>
      <Cerca q={q} onQ={setQ} testo="Cerca tra i reati" />
      <div className="sa-spunte" tabIndex={0} role="group" aria-label="Elenco dei reati">
        {l.map((r) => (
          <label key={r.id} className={`va-spunta${scelti.includes(r.id) ? " is-scelto" : ""}`}>
            <input type="checkbox" checked={scelti.includes(r.id)} onChange={(e) => onChange(e.target.checked ? [...scelti, r.id] : scelti.filter((x) => x !== r.id))} />
            <span>
              <strong>{r.art}</strong> {r.nome}
            </span>
          </label>
        ))}
        {l.length ? null : <p className="hr-hint">Nessun reato trovato.</p>}
      </div>
      <p className="hr-hint" aria-live="polite">
        {scelti.length ? `Scelti: ${scelti.map((id) => NORME.reati.find((r) => r.id === id).art).join(", ")}` : "Nessun reato scelto."}
      </p>
    </fieldset>
  );
}

function Modulo({ m, onChange, pagina, onPagina, onCorreggi, onCodice }) {
  const dai = (campo) => (v) => onChange({ ...m, [campo]: v });
  const testo = (campo, label, hint, extra = {}) => (
    <Field label={label} hint={hint}>
      <input value={m[campo]} maxLength={200} autoComplete="off" onChange={(e) => dai(campo)(e.target.value)} {...extra} />
    </Field>
  );
  const area = (campo, label, rows, hint) => (
    <Field label={label} hint={hint}>
      <textarea rows={rows} maxLength={4000} value={m[campo]} onChange={(e) => dai(campo)(e.target.value)} />
    </Field>
  );
  const ora = (campo, label, hint) => (
    <Field label={label} hint={hint}>
      <input type="datetime-local" value={m[campo]} onChange={(e) => dai(campo)(e.target.value.slice(0, 16))} />
    </Field>
  );
  const ultima = pagina === PAGINE.length - 1;
  return (
    <form
      className="hr-card sa-modulo"
      onSubmit={(e) => {
        e.preventDefault();
        ultima ? onCorreggi() : onPagina(pagina + 1);
      }}
    >
      <ol className="va-passi" aria-label="Pagine del modulo">
        {PAGINE.map((t, i) => (
          <li key={t} className={i === pagina ? "is-ora" : i < pagina ? "is-fatto" : undefined} aria-current={i === pagina ? "step" : undefined}>
            {t}
          </li>
        ))}
      </ol>
      {pagina === 0 ? (
        <>
          {testo("nome", "Nome e cognome", "Prima il nome, poi il cognome.")}
          <Field label="Data di nascita">
            <input type="date" value={m.nascita} onChange={(e) => dai("nascita")(e.target.value)} />
          </Field>
        </>
      ) : pagina === 1 ? (
        <Reati scelti={m.reati} onChange={dai("reati")} />
      ) : pagina === 2 ? (
        <>
          <div className="va-due">
            {testo("mesi", "Mesi di reclusione", "Il totale per tutti i reati.", { inputMode: "numeric" })}
            {testo("multa", "Sanzioni pecuniarie (€)", "Il totale per tutti i reati.", { inputMode: "numeric" })}
          </div>
          {area("oggetti", "Oggetti sequestrati", 3, "Se non hai sequestrato nulla scrivi ///")}
          <button type="button" className="btn-ghost sa-codice-tasto" onClick={onCodice}>
            <BookOpenCheck size={15} strokeWidth={2} /> Consulta il Codice Penale
          </button>
        </>
      ) : (
        <>
          {area("descrizione", "Descrizione dell'accaduto", 7, "Cosa è successo, dove, quando e come è stato fermato.")}
          {area("complici", "Complici noti", 2, "Nome, cognome e data di nascita, uno per riga.")}
          <div className="va-due">
            {ora("fatti", "Data e ora dell'accaduto")}
            {ora("arresto", "Data e ora dell'arresto")}
          </div>
          {area("note", "Note", 2, "Se non c'è nulla da segnalare scrivi ///")}
          <div className="va-scelte">
            <span className="va-label" id="sa-corpi">
              Corpo che ha eseguito l&apos;arresto
            </span>
            <div className="va-corpi" role="group" aria-labelledby="sa-corpi">
              {CORPI.map((c) => (
                <button key={c} type="button" className={`tab${m.corpi.includes(c) ? " is-active" : ""}`} aria-pressed={m.corpi.includes(c)} onClick={() => dai("corpi")(m.corpi.includes(c) ? m.corpi.filter((x) => x !== c) : [...m.corpi, c])}>
                  {c}
                </button>
              ))}
            </div>
          </div>
          {area("firme", "Firma operatori", 2, "Grado, nome e cognome, separati da una virgola.")}
          <p className="hr-hint">Nel modulo vero c&apos;è anche il codice di autenticazione: qui non serve e non va scritto.</p>
        </>
      )}
      <div className="hr-actions">
        {pagina ? (
          <button type="button" className="btn-ghost" onClick={() => onPagina(pagina - 1)}>
            <ArrowLeft size={15} strokeWidth={2} /> Indietro
          </button>
        ) : null}
        <button type="submit" className="btn-accent">
          {ultima ? (
            <>
              <Check size={15} strokeWidth={2} /> Correggi
            </>
          ) : (
            <>
              Avanti <ArrowRight size={15} strokeWidth={2} />
            </>
          )}
        </button>
      </div>
    </form>
  );
}

// Come arriva il modulo nel canale Discord degli arresti.
function Messaggio({ m }) {
  const barre = (t) => t || "///";
  const reati = m.reati.map((id) => NORME.reati.find((r) => r.id === id)).map((r) => `● ${r.art} | ${r.nome}`);
  const CAMPI = [
    ["👤Nome e Cognome", m.nome, "codice"],
    ["📅Data di nascita", dataIt(m.nascita), "codice"],
    ["🔪Reati e Capi d'accusa", reati.join("\n"), "largo"],
    ["📆Mesi di reclusione", m.mesi],
    ["📑Sanzioni pecuniarie", m.multa],
    ["🔫Oggetti sequestrati", m.oggetti, "largo"],
    ["📒Descrizione dell'accaduto", m.descrizione, "largo"],
    ["👥Complici noti", m.complici, "largo"],
    ["📅Data e ora dell'accaduto", dataIt(m.fatti)],
    ["📅Data e ora dell'arresto", dataIt(m.arresto)],
    ["📓Note", m.note, "largo"],
    ["📃Corpo che ha eseguito l'arresto", m.corpi.join(", "), "largo"],
    ["✍Firma Operatori:", m.firme, "largo"],
  ];
  return (
    <div className="sa-embed">
      <strong className="sa-embed-titolo">📃 MODULO ARRESTI 📃</strong>
      <dl>
        {CAMPI.map(([k, v, tipo]) => (
          <div key={k} className={tipo === "largo" ? "is-largo" : undefined}>
            <dt>{k}</dt>
            <dd className={tipo === "codice" ? "is-codice" : undefined}>{barre(v)}</dd>
          </div>
        ))}
      </dl>
      <small>Esercitazione: non è stato inviato nulla</small>
    </div>
  );
}

function Correzione({ c, m, r, onRifai, onElenco, onProssimo }) {
  const tono = r.voto >= 8 ? "ok" : r.voto >= 6 ? "warn" : "danger";
  const errori = r.voci.filter((x) => x.esito !== "corretto");
  const bene = r.voci.filter((x) => x.esito === "corretto");
  const STATI = { corretto: ["ok", CheckCircle2, "Giusto"], mancante: ["danger", XCircle, "Mancava"], "in più": ["danger", XCircle, "Non andava messo"] };
  return (
    <article className="va-report">
      <section className={`hr-card va-testata is-${tono}`}>
        <div className="va-voto" aria-label={`Voto ${virgola(r.voto)} su 10`}>
          <strong>{virgola(r.voto)}</strong>
          <span>su 10</span>
        </div>
        <div className="va-chi">
          <h2 tabIndex={-1}>{r.voto === 10 ? "Modulo perfetto" : r.voto >= 8 ? "Buon lavoro" : r.voto >= 6 ? "Ci sei quasi" : "Da ripassare"}</h2>
          <div className="rec-card-meta">
            <span>{c.titolo}</span>
            <span>
              {r.giuste} campi giusti su {r.voci.length}
            </span>
          </div>
        </div>
        <div className="va-tasti">
          <button type="button" className="btn-ghost" onClick={onElenco}>
            Torna ai casi
          </button>
          <button type="button" className="btn-ghost" onClick={onRifai}>
            <RotateCcw size={14} strokeWidth={2} /> Rifai
          </button>
          <button type="button" className="btn-accent" onClick={onProssimo}>
            Prossimo caso <ArrowRight size={15} strokeWidth={2} />
          </button>
        </div>
      </section>

      {errori.length ? (
        <section className="hr-card">
          <h3>
            Da correggere <span className="count-pill">{errori.length}</span>
          </h3>
          <ul className="va-rilievi">
            {errori.map((x) => {
              const I = ICONA[x.esito];
              return (
                <li key={x.campo} className={`va-rilievo is-${TONO[x.esito]}`}>
                  <I size={17} strokeWidth={2} aria-hidden="true" />
                  <div>
                    <strong>{x.nome}</strong>
                    <p>Hai scritto: {String(x.tua || "").trim() || "niente"}</p>
                    {x.giusta ? <p className="va-correzione">Risposta giusta: {x.giusta}</p> : null}
                    {x.testo ? <p>{x.testo}</p> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="hr-card">
        <h3>I reati, uno per uno</h3>
        <ul className="va-rilievi">
          {r.reati.map((x) => {
            const [t, I, nome] = STATI[x.esito];
            return (
              <li key={x.id} className={`va-rilievo is-${t}`}>
                <I size={17} strokeWidth={2} aria-hidden="true" />
                <div>
                  <strong>
                    {x.art} {x.nome}
                  </strong>
                  <p>{x.testo}</p>
                </div>
                <span className={`va-stato is-${t}`}>{nome}</span>
              </li>
            );
          })}
        </ul>
      </section>

      {bene.length ? (
        <section className="hr-card">
          <h3>
            Compilati bene <span className="count-pill">{bene.length}</span>
          </h3>
          <p className="sa-bene">{bene.map((x) => x.nome).join(", ")}</p>
        </section>
      ) : null}

      <div className="va-due sa-confronto">
        <section className="hr-card">
          <h3>Il tuo modulo su Discord</h3>
          <Messaggio m={m} />
        </section>
        <section className="hr-card">
          <h3>Un esempio di descrizione</h3>
          <p className="va-corretta">{c.soluzione.descrizione}</p>
          <p className="hr-hint">Non devi scriverla uguale: contano luogo, orario, condotta e come è stato fermato il soggetto.</p>
        </section>
      </div>
    </article>
  );
}

export default function ScuolaView() {
  const [voti, setVoti] = useState({});
  const [caso, setCaso] = useState(null);
  const [scelta, setScelta] = useState(null);
  const [fase, setFase] = useState("caso"); // caso, modulo, esito
  const [pagina, setPagina] = useState(0);
  const [m, setM] = useState(MODULO_VUOTO);
  const [codice, setCodice] = useState(false);
  const cima = useRef(null);
  const primo = useRef(true);

  useEffect(() => setVoti(leggiVoti()), []);
  // a ogni passaggio si riparte dall'alto
  useEffect(() => {
    if (primo.current) {
      primo.current = false;
      return;
    }
    cima.current?.scrollIntoView({ block: "start" });
  }, [caso, fase, pagina]);

  const segna = (id, voto) =>
    setVoti((v) => {
      const n = { ...v, [id]: Math.max(v[id] ?? 0, voto) };
      try {
        localStorage.setItem(CHIAVE, JSON.stringify(n));
      } catch {
        /* senza memoria del browser il voto resta fino alla chiusura della pagina */
      }
      return n;
    });
  const apri = (c) => {
    setCaso(c);
    setScelta(null);
    setFase("caso");
    setPagina(0);
    setM(MODULO_VUOTO);
  };
  const prossimo = () => {
    const dopo = [...CASI.slice(CASI.indexOf(caso) + 1), ...CASI.slice(0, CASI.indexOf(caso))];
    apri(dopo.find((c) => voti[c.id] === undefined) || dopo[0]);
  };
  const scegli = (k) => {
    setScelta(k);
    if (caso.decisione !== "arresto") segna(caso.id, k === caso.decisione ? 10 : 0);
  };
  const esito = caso && fase === "esito" ? correggi(caso, m, NORME, scelta) : null;

  return (
    <div className="sa" ref={cima}>
      {!caso ? (
        <Elenco voti={voti} onApri={apri} />
      ) : esito ? (
        <Correzione c={caso} m={m} r={esito} onRifai={() => apri(caso)} onElenco={() => setCaso(null)} onProssimo={prossimo} />
      ) : (
        <>
          <button type="button" className="btn-ghost is-small sa-indietro" onClick={() => setCaso(null)}>
            <ArrowLeft size={14} strokeWidth={2} /> Tutti i casi
          </button>
          <div className="sa-lavoro">
            <Caso c={caso} />
            {fase === "modulo" ? (
              <Modulo
                m={m}
                onChange={setM}
                pagina={pagina}
                onPagina={setPagina}
                onCodice={() => setCodice(true)}
                onCorreggi={() => {
                  segna(caso.id, correggi(caso, m, NORME, scelta).voto);
                  setFase("esito");
                }}
              />
            ) : scelta ? (
              <Riscontro c={caso} scelta={scelta} onModulo={() => setFase("modulo")} onRiprova={() => setScelta(null)} onProssimo={prossimo} onElenco={() => setCaso(null)} />
            ) : (
              <Decisione onScegli={scegli} />
            )}
          </div>
        </>
      )}
      <AnimatePresence>{codice ? <CodicePenale key="codice" onClose={() => setCodice(false)} /> : null}</AnimatePresence>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, FileSearch, FileText, ImagePlus, Loader2, Lock, Merge, PenLine, Play, Search, Trash2 } from "lucide-react";
import { api } from "@/lib/db";
import { logAction } from "@/lib/audit";
import { fmtTimestamp } from "@/lib/dates";
import { isManager } from "@/lib/perm";
import { confronta, verifica } from "@/lib/arresti/motore";
import { NORME } from "@/lib/arresti/regole";
import { VERBALE_VUOTO } from "@/lib/arresti/verbale";
import { Badge, EmptyState, Status } from "../../ui/Kit";
import Dati from "./Dati";
import { immagineValida, preparaImmagine } from "./immagine";
import Norme from "./Norme";
import Report, { ESITO, TONO_ESITO } from "./Report";

// Correttore dei verbali d'arresto. Lo screenshot viene letto dal server, i dati si controllano qui, le norme
// le applica lib/arresti/motore.js. I verbali non vengono mai modificati né inviati.
const MAX_FILE = 12;
const MAX_IMMAGINI = 4;
export const chiama = (azione, dati = {}) => api("/api/arresti", { azione, ...dati });
const nuovoId = () => Math.random().toString(36).slice(2, 10);
const messaggio = (e, altro) => (e?.message && !/^Errore \d|errore del server/i.test(e.message) ? e.message : altro);

const STATO = {
  attesa: ["In coda", "muted"],
  lettura: ["Lettura", "info"],
  dati: ["Da controllare", "info"],
  analisi: ["Analisi", "info"],
  errore: ["Non letto", "danger"],
};

function Passi({ stato }) {
  const n = { attesa: 0, lettura: 0, errore: 1, dati: 1, analisi: 2, fatto: 3 }[stato];
  return (
    <ol className="va-passi" aria-label="Avanzamento">
      {["Lettura", "Controllo dati", "Analisi", "Report"].map((t, i) => (
        <li key={t} className={i < n || stato === "fatto" ? "is-fatto" : i === n ? "is-ora" : undefined} aria-current={i === n ? "step" : undefined}>
          {t}
        </li>
      ))}
    </ol>
  );
}

function Carica({ onFile, onMano, piccolo }) {
  const input = useRef(null);
  const [sopra, setSopra] = useState(false);
  return (
    <div
      className={`va-carica${sopra ? " is-sopra" : ""}${piccolo ? " is-piccolo" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setSopra(true);
      }}
      onDragLeave={() => setSopra(false)}
      onDrop={(e) => {
        e.preventDefault();
        setSopra(false);
        onFile([...e.dataTransfer.files]);
      }}
    >
      {piccolo ? null : (
        <>
          <ImagePlus size={28} strokeWidth={1.6} aria-hidden="true" />
          <strong>Trascina qui gli screenshot dei verbali</strong>
          <p>Uno per verbale, anche più insieme. Puoi anche incollarli con Ctrl+V. Ritaglia il codice di autenticazione, se si vede.</p>
        </>
      )}
      <div className="va-carica-tasti">
        <button type="button" className={piccolo ? "btn-ghost is-small" : "btn-accent"} onClick={() => input.current.click()}>
          <ImagePlus size={14} strokeWidth={2} />
          {piccolo ? "Aggiungi" : "Scegli gli screenshot"}
        </button>
        <button type="button" className={`btn-ghost${piccolo ? " is-small" : ""}`} onClick={onMano}>
          <PenLine size={14} strokeWidth={2} />
          {piccolo ? "A mano" : "Scrivi a mano"}
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        hidden
        onChange={(e) => {
          onFile([...e.target.files]);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function Storico({ onApri }) {
  const [voci, setVoci] = useState(null);
  const [q, setQ] = useState("");
  const [esito, setEsito] = useState("");
  const [errore, setErrore] = useState("");
  useEffect(() => {
    let vivo = true;
    chiama("storico").then(
      (r) => vivo && setVoci(r.voci),
      () => vivo && setErrore("Storico non raggiungibile: riprova tra poco.")
    );
    return () => {
      vivo = false;
    };
  }, []);
  const t = q.trim().toLowerCase();
  const visibili = (voci || []).filter((x) => (!esito || x.esito === esito) && (!t || `${x.nome} ${x.byNome}`.toLowerCase().includes(t)));
  if (errore) return <Status status={{ kind: "error", text: errore }} />;
  if (!voci) return <p className="tb-empty">Caricamento…</p>;
  return (
    <>
      <div className="audit-filters">
        <label className="search-box">
          <Search size={14} strokeWidth={1.9} />
          <input type="search" placeholder="Cerca per arrestato o per chi ha verificato" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <select className="select-box" value={esito} onChange={(e) => setEsito(e.target.value)} aria-label="Esito">
          <option value="">Tutti gli esiti</option>
          {Object.entries(ESITO).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </select>
      </div>
      {visibili.length ? (
        <ul className="rec-list">
          {visibili.map((x) => (
            <li key={x.id}>
              <button type="button" className="rec-card is-clickable va-voce" onClick={() => onApri(x)}>
                <span className="va-voce-voto">{String(x.voto).replace(".", ",")}</span>
                <span className="va-voce-chi">
                  <strong>{x.nome || "Nome non letto"}</strong>
                  <span className="rec-card-meta">
                    <span>{fmtTimestamp(x.at)}</span>
                    <span>Verificato da {x.byNome}</span>
                  </span>
                </span>
                <Badge tone={TONO_ESITO[x.esito]}>{ESITO[x.esito]}</Badge>
                <ChevronRight size={16} strokeWidth={2} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={FileSearch} title={voci.length ? "Nessun risultato" : "Nessun verbale verificato"} text={voci.length ? "Cambia la ricerca o l'esito." : "Le verifiche concluse restano qui, visibili solo a chi può usare questa sezione."} />
      )}
    </>
  );
}

export default function ArrestiView({ profile, staff }) {
  const puo = staff || isManager(profile);
  const [tab, setTab] = useState("verifica");
  const [info, setInfo] = useState(null);
  const [schede, setSchede] = useState([]);
  const [attiva, setAttiva] = useState("");
  const [avviso, setAvviso] = useState(null);
  const gruppo = useRef(nuovoId());
  const inCorso = useRef(false);
  const norme = info?.norme || NORME;

  const carica = useCallback(() => chiama("stato").then(setInfo, (e) => setAvviso({ kind: "error", text: messaggio(e, "Sezione non raggiungibile: riprova tra poco.") })), []);
  useEffect(() => {
    if (puo) carica();
  }, [puo, carica]);

  const cambia = useCallback((id, dati) => setSchede((l) => l.map((s) => (s.id === id ? { ...s, ...(typeof dati === "function" ? dati(s) : dati) } : s))), []);

  const aggiungi = useCallback(async (file) => {
    const buoni = file.filter(immagineValida).slice(0, MAX_FILE);
    if (buoni.length < file.length) setAvviso({ kind: "warn", text: `Accetto solo immagini PNG, JPG o WebP fino a 15 MB, al massimo ${MAX_FILE} per volta.` });
    else setAvviso(null);
    const nuove = [];
    for (const f of buoni) {
      try {
        nuove.push({ id: nuovoId(), immagini: [await preparaImmagine(f)], stato: "attesa", v: { ...VERBALE_VUOTO }, dubbi: [], esclusi: {} });
      } catch {
        setAvviso({ kind: "error", text: `${f.name}: immagine non leggibile.` });
      }
    }
    if (!nuove.length) return;
    setSchede((l) => [...l, ...nuove]);
    setAttiva((a) => a || nuove[0].id);
  }, []);

  // Una lettura alla volta: parte da sola appena arriva uno screenshot.
  useEffect(() => {
    const s = schede.find((x) => x.stato === "attesa");
    if (!s || inCorso.current) return;
    inCorso.current = true;
    cambia(s.id, { stato: "lettura", errore: "" });
    chiama("leggi", { immagini: s.immagini })
      .then(({ verbali }) => {
        const [primo, ...altri] = verbali;
        const extra = altri.map((x) => ({ id: nuovoId(), immagini: s.immagini, stato: "dati", v: x.verbale, dubbi: x.dubbi, esclusi: {} }));
        inCorso.current = false;
        setSchede((l) => l.flatMap((x) => (x.id === s.id ? [{ ...x, stato: "dati", v: primo.verbale, dubbi: primo.dubbi }, ...extra] : [x])));
      })
      .catch((e) => {
        inCorso.current = false;
        cambia(s.id, { stato: "errore", errore: messaggio(e, "Lettura non riuscita: riprova o compila i dati a mano.") });
      });
  }, [schede, cambia]);

  useEffect(() => {
    if (!puo || tab !== "verifica") return undefined;
    const incolla = (e) => {
      const f = [...(e.clipboardData?.files || [])];
      if (f.length) {
        e.preventDefault();
        aggiungi(f);
      }
    };
    document.addEventListener("paste", incolla);
    return () => document.removeEventListener("paste", incolla);
  }, [puo, tab, aggiungi]);

  const analizza = useCallback(
    async (s) => {
      cambia(s.id, { stato: "analisi", errore: "" });
      try {
        const r = await chiama("analizza", { verbale: s.v, gruppo: gruppo.current, docId: s.docId || "" });
        cambia(s.id, { stato: "fatto", v: r.verbale, analisi: r.analisi, gradi: r.gradi, motore: r.motore, docId: r.id, norme: r.norme, esclusi: {} });
        if (r.avviso) setAvviso({ kind: "warn", text: r.avviso });
      } catch (e) {
        cambia(s.id, { stato: "dati" });
        setAvviso({ kind: "error", text: messaggio(e, "Analisi non riuscita: riprova.") });
      }
    },
    [cambia]
  );

  const report = useMemo(() => Object.fromEntries(schede.filter((s) => s.stato === "fatto").map((s) => [s.id, verifica(s.v, s.norme || norme, s.analisi, { gradi: s.gradi, esclusi: s.esclusi })])), [schede, norme]);
  const fatte = schede.filter((s) => report[s.id]);
  const confronti = useMemo(() => (fatte.length > 1 ? confronta(fatte.map((s) => s.v)) : []), [fatte]);

  if (!puo) {
    return (
      <div className="hr-denied">
        <Lock size={22} strokeWidth={1.8} />
        <h3>Accesso riservato</h3>
        <p>I verbali d&apos;arresto li verificano gli Addetti, i Funzionari e la Dirigenza. Se hai appena ricevuto il ruolo, esci e rientra.</p>
      </div>
    );
  }

  const s = schede.find((x) => x.id === attiva) || schede[0];
  const daAnalizzare = schede.filter((x) => x.stato === "dati");
  const togli = (id) => {
    setSchede((l) => l.filter((x) => x.id !== id));
    if (attiva === id) setAttiva("");
  };
  const unisci = (id) =>
    setSchede((l) => {
      const i = l.findIndex((x) => x.id === id);
      const sopra = l[i - 1];
      if (i < 1 || sopra.immagini.length + l[i].immagini.length > MAX_IMMAGINI) return l;
      const unita = { ...sopra, immagini: [...sopra.immagini, ...l[i].immagini], stato: "attesa" };
      setAttiva(sopra.id);
      return l.flatMap((x, j) => (j === i - 1 ? [unita] : j === i ? [] : [x]));
    });
  const rivedi = async (esclusi) => {
    const prima = s.esclusi;
    cambia(s.id, { esclusi });
    try {
      await chiama("rivedi", { id: s.docId, esclusi });
      logAction(profile, "arresti", `Revisione del verbale di ${s.v.nome}`, { view: "arresti" });
    } catch (e) {
      cambia(s.id, { esclusi: prima });
      setAvviso({ kind: "error", text: messaggio(e, "Revisione non salvata: riprova.") });
    }
  };
  const apri = async (x) => {
    try {
      const { voci } = await chiama("apri", { gruppo: x.gruppo });
      setSchede(voci.map((d) => ({ id: d.id, docId: d.id, immagini: [], stato: "fatto", v: d.verbale, dubbi: [], analisi: d.analisi, gradi: d.gradi, motore: d.motore, esclusi: d.esclusi, norme: d.norme })));
      gruppo.current = x.gruppo;
      setAttiva(x.id);
      setAvviso(null);
      setTab("verifica");
    } catch (e) {
      setAvviso({ kind: "error", text: messaggio(e, "Verifica non trovata.") });
    }
  };
  const ricomincia = () => {
    setSchede([]);
    setAttiva("");
    setAvviso(null);
    gruppo.current = nuovoId();
  };
  const aMano = () => {
    const id = nuovoId();
    setSchede((l) => [...l, { id, immagini: [], stato: "dati", v: { ...VERBALE_VUOTO }, dubbi: [], esclusi: {} }]);
    setAttiva(id);
  };
  const indice = s ? fatte.findIndex((x) => x.id === s.id) : -1;

  return (
    <div className="section va">
      <div className="section-toolbar">
        <div className="tabs" role="tablist">
          {[
            ["verifica", "Verifica"],
            ["storico", "Storico"],
            ["norme", "Norme"],
          ].map(([k, label]) => (
            <button key={k} type="button" className={`tab${tab === k ? " is-active" : ""}`} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {label} {k === "norme" && info?.proposte ? <span>{info.proposte}</span> : null}
            </button>
          ))}
        </div>
        {tab === "verifica" && schede.length ? (
          <div className="va-tasti">
            {daAnalizzare.length > 1 ? (
              <button
                type="button"
                className="btn-accent"
                onClick={async () => {
                  for (const x of daAnalizzare) await analizza(x);
                }}
              >
                <Play size={14} strokeWidth={2} />
                Analizza tutti ({daAnalizzare.length})
              </button>
            ) : null}
            <button type="button" className="btn-ghost" onClick={ricomincia}>
              Nuova verifica
            </button>
          </div>
        ) : null}
      </div>
      <div className="va-avviso" aria-live="polite">
        <Status status={avviso} />
      </div>

      {tab === "storico" ? <Storico onApri={apri} /> : null}
      {tab === "norme" ? <Norme norme={norme} info={info} profile={profile} onCambia={carica} /> : null}
      {tab !== "verifica" ? null : !schede.length ? (
        <>
          <Carica onFile={aggiungi} onMano={aMano} />
          {info ? (
            <p className="hr-hint">
              Norme versione {info.norme.versione}. Oggi hai usato {info.usate} letture e analisi su {info.limite}. Gli screenshot non vengono conservati.
            </p>
          ) : null}
        </>
      ) : (
        <div className="va-lavoro">
          <aside className="va-lista">
            <ul>
              {schede.map((x, i) => {
                const r = report[x.id];
                const [nome, tono] = r ? [ESITO[r.esito], TONO_ESITO[r.esito]] : STATO[x.stato];
                const ferma = ["attesa", "lettura", "analisi"].includes(x.stato);
                return (
                  <li key={x.id} className={x.id === s.id ? "is-attiva" : undefined}>
                    <button type="button" className="va-lista-voce" onClick={() => setAttiva(x.id)} aria-current={x.id === s.id}>
                      {x.immagini[0] ? <img src={x.immagini[0]} alt="" /> : <FileText size={18} strokeWidth={1.7} aria-hidden="true" />}
                      <span>
                        <strong>{x.v.nome || `Verbale ${i + 1}`}</strong>
                        <Badge tone={tono}>{nome}</Badge>
                      </span>
                    </button>
                    {!ferma ? (
                      <span className="va-lista-tasti">
                        {i > 0 && x.immagini.length && schede[i - 1].immagini.length && !["fatto", "lettura", "analisi"].includes(schede[i - 1].stato) ? (
                          <button type="button" onClick={() => unisci(x.id)} title="È il seguito del verbale sopra: uniscili" aria-label="Unisci al verbale sopra">
                            <Merge size={14} strokeWidth={2} />
                          </button>
                        ) : null}
                        <button type="button" onClick={() => togli(x.id)} title="Togli dall'elenco" aria-label="Togli dall'elenco">
                          <Trash2 size={14} strokeWidth={2} />
                        </button>
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <Carica onFile={aggiungi} onMano={aMano} piccolo />
          </aside>

          <div className="va-corpo">
            {s.stato === "fatto" ? (
              <Report
                key={s.id}
                v={s.v}
                r={report[s.id]}
                motore={s.motore}
                correzioni={(s.analisi?.correzioni || []).filter((c) => c.errato && s.v.descrizione.includes(c.errato))}
                confronto={confronti.filter((c) => c.verbali.includes(indice))}
                onEscludi={(x, motivo) => rivedi({ ...s.esclusi, [x.id]: `${motivo} (${profile.nome})` })}
                onRipristina={(x) => rivedi(Object.fromEntries(Object.entries(s.esclusi).filter(([k]) => k !== x.id)))}
                onDati={() => cambia(s.id, { stato: "dati" })}
                onCopiato={(t) => setAvviso({ kind: "ok", text: t })}
              />
            ) : (
              <>
                <Passi stato={s.stato} />
                {s.stato === "attesa" || s.stato === "lettura" || s.stato === "analisi" ? (
                  <div className="empty-state va-attesa" role="status">
                    <Loader2 size={26} strokeWidth={1.8} className="spin" />
                    <strong>{s.stato === "analisi" ? "Confronto il verbale con le norme" : "Leggo lo screenshot"}</strong>
                    <p>{s.stato === "analisi" ? "Di solito bastano pochi secondi." : "Poi potrai controllare e correggere ogni campo."}</p>
                  </div>
                ) : (
                  <>
                    {s.errore ? (
                      <div className="va-errore">
                        <Status status={{ kind: "error", text: s.errore }} />
                        <button type="button" className="btn-ghost is-small" onClick={() => cambia(s.id, { stato: "attesa" })}>
                          Riprova la lettura
                        </button>
                      </div>
                    ) : null}
                    <div className={s.immagini.length ? "va-affianco" : undefined}>
                      {s.immagini.length ? (
                        <div className="va-foto">
                          {s.immagini.map((u, i) => (
                            <a key={i} href={u} onClick={(e) => { e.preventDefault(); window.open()?.document.write(`<body style="margin:0;background:#111"><img src="${u}" style="max-width:100%">`); }} title="Apri a grandezza intera">
                              <img src={u} alt={`Screenshot ${i + 1} del verbale`} />
                            </a>
                          ))}
                        </div>
                      ) : null}
                      <Dati v={s.v} dubbi={s.dubbi} norme={norme} onChange={(v) => cambia(s.id, { v })} />
                    </div>
                    <div className="va-fondo">
                      <p className="hr-hint">Controlla i dati prima di analizzare: il report si basa su quello che c&apos;è scritto qui.</p>
                      <button type="button" className="btn-accent" onClick={() => analizza(s)}>
                        <Play size={14} strokeWidth={2} />
                        Analizza il verbale
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

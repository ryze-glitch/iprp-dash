"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardCopy, Clock, Download, FilePlus2, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { openView } from "../../useView";
import { ALTRO, GRUPPI, SEZIONI, campiDi, costruisciRapporto, ricavaOrari, testoRapido } from "./assistenteData";

const BOZZA = "iprp_assistente_bozza_v1";
export const PREFILL_KEY = "iprp_assistente_prefill";
const due = (n) => String(n).padStart(2, "0");
const adesso = () => {
  const d = new Date();
  return `${due(d.getHours())}:${due(d.getMinutes())}`;
};
const oggi = () => {
  const d = new Date();
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
};

function leggiBozza() {
  try {
    const v = JSON.parse(localStorage.getItem(BOZZA) || "null");
    return Array.isArray(v?.eventi) ? v.eventi : [];
  } catch {
    return [];
  }
}

export default function AssistenteRapporti({ embedded = false, onApply = null }) {
  const [eventi, setEventi] = useState([]);
  const [pronto, setPronto] = useState(false);
  const [sezione, setSezione] = useState("entrata");
  const [ora, setOra] = useState(adesso);
  const [oraManuale, setOraManuale] = useState(false);
  const [testo, setTesto] = useState("");
  const [rapido, setRapido] = useState(null);
  const [campi, setCampi] = useState({});
  const [modifica, setModifica] = useState(null);
  const [avviso, setAvviso] = useState("");

  useEffect(() => {
    const b = leggiBozza();
    setEventi(b);
    if (b.length) setSezione("volante");
    setPronto(true);
  }, []);
  useEffect(() => {
    if (!pronto) return;
    try {
      localStorage.setItem(BOZZA, JSON.stringify({ eventi }));
    } catch {
      /* storage non disponibile */
    }
  }, [eventi, pronto]);
  useEffect(() => {
    const id = setInterval(() => {
      if (!oraManuale && !modifica) setOra(adesso());
    }, 15000);
    return () => clearInterval(id);
  }, [oraManuale, modifica]);

  const finale = rapido ? testoRapido(rapido, campi) : testo;
  const rapporto = useMemo(() => costruisciRapporto(eventi), [eventi]);
  const dice = (m) => {
    setAvviso(m);
    setTimeout(() => setAvviso(""), 2200);
  };

  const azzera = () => {
    setTesto("");
    setRapido(null);
    setCampi({});
    setModifica(null);
    setOraManuale(false);
    setOra(adesso());
  };
  const scegliSezione = (k) => {
    setSezione(k);
    setRapido(null);
    setCampi({});
  };
  const aggiungi = () => {
    const f = finale.trim();
    if (!f || !/^\d{2}:\d{2}$/.test(ora)) return;
    if (modifica) setEventi((l) => l.map((e) => (e.id === modifica ? { ...e, sezione, ora, testo: f } : e)));
    else setEventi((l) => [...l, { id: Date.now().toString(36) + Math.random().toString(36).slice(2), sezione, ora, testo: f }]);
    azzera();
  };
  const modificaEvento = (e) => {
    setSezione(e.sezione);
    setOra(e.ora);
    setTesto(e.testo);
    setRapido(null);
    setModifica(e.id);
    setOraManuale(true);
  };
  const invio = (ev) => ev.key === "Enter" && aggiungi();

  async function copia() {
    try {
      await navigator.clipboard.writeText(rapporto);
      dice("Rapporto copiato negli appunti");
    } catch {
      dice("Copia non riuscita: seleziona il testo a mano");
    }
  }
  function scarica() {
    const url = URL.createObjectURL(new Blob([rapporto], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `rapporto_${oggi()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
  function usaNelModulo() {
    if (!eventi.length) return dice("Aggiungi almeno un evento");
    const o = ricavaOrari(eventi);
    try {
      sessionStorage.setItem(PREFILL_KEY, JSON.stringify({ type: "Rapporto di servizio", date: oggi(), start: o.start, end: o.end, desk: o.desk, body: rapporto }));
    } catch {
      /* storage non disponibile */
    }
    openView("rapporti");
  }
  function inserisci() {
    if (!eventi.length) return dice("Aggiungi almeno un evento");
    const o = ricavaOrari(eventi);
    onApply?.({ body: rapporto, start: o.start, end: o.end, desk: o.desk });
    dice("Eventi inseriti nel rapporto");
  }
  function ricomincia() {
    if (!eventi.length) return;
    if (window.confirm("Vuoi cancellare tutta la compilazione e ricominciare da zero? L'operazione non si può annullare.")) {
      setEventi([]);
      azzera();
      setSezione("entrata");
    }
  }

  const sez = SEZIONI[sezione];
  return (
    <div className={`ar${embedded ? " ar--embedded" : ""}`}>
      {!embedded && (
        <header className="ar-hero">
          <div className="ar-hero-glow" aria-hidden="true" />
          <img className="ar-hero-logo" src="/dragonfire.png" alt="DragonFire" width={88} height={88} />
          <div className="ar-hero-testo">
            <span className="ar-hero-badge">
              <Sparkles size={12} strokeWidth={2.2} />
              Assistente intelligente
            </span>
            <h2>Sistema di Automazione Rapporti</h2>
            <p>
              by <b>DragonFire</b>
            </p>
            <div className="ar-hero-stato">
              <i />
              Pronto: scegli un reparto e genera il rapporto in pochi tocchi
            </div>
          </div>
        </header>
      )}
      {embedded ? (
        <div className="ar-actions">
          <button type="button" className="btn-accent" onClick={inserisci} disabled={!eventi.length}>
            <FilePlus2 size={15} strokeWidth={2} />
            Inserisci nel rapporto
          </button>
          <button type="button" className="btn-ghost" onClick={ricomincia} disabled={!eventi.length}>
            <Trash2 size={15} strokeWidth={2} />
            Ricomincia
          </button>
        </div>
      ) : (
      <div className="ar-bar">
        <p className="ar-intro">Scegli la sezione, tocca una frase rapida e aggiungila. Poi copia il testo o aprilo nel modulo di Revisione Rapporti.</p>
        <div className="ar-actions">
          <button type="button" className="btn-ghost" onClick={ricomincia} disabled={!eventi.length}>
            <Trash2 size={15} strokeWidth={2} />
            Ricomincia
          </button>
          <button type="button" className="btn-ghost" onClick={copia} disabled={!eventi.length}>
            <ClipboardCopy size={15} strokeWidth={2} />
            Copia
          </button>
          <button type="button" className="btn-ghost" onClick={scarica} disabled={!eventi.length}>
            <Download size={15} strokeWidth={2} />
            .txt
          </button>
          <button type="button" className="btn-accent" onClick={usaNelModulo} disabled={!eventi.length}>
            <FilePlus2 size={15} strokeWidth={2} />
            Usa nel rapporto
          </button>
        </div>
      </div>
      )}

      <div className="ar-grid">
        <section className="hr-card ar-compila">
          <h3>
            <Clock size={16} strokeWidth={1.9} />
            Eventi del servizio
            <span className="ar-count">{eventi.length} inseriti</span>
          </h3>

          {GRUPPI.map((g) => (
            <div key={g.titolo} className="ar-gruppo">
              <div className="ar-gtitolo">{g.titolo}</div>
              <div className="ar-tabs">
                {g.sezioni.map((k) => (
                  <button key={k} type="button" className={`ar-tab${k === sezione ? " is-on" : ""}`} onClick={() => scegliSezione(k)}>
                    {SEZIONI[k].emoji} {SEZIONI[k].label}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="ar-chips">
            {sez.rapidi.map((r) => (
              <button
                key={r.label}
                type="button"
                className={`ar-chip${rapido?.label === r.label ? " is-on" : ""}`}
                onClick={() => {
                  setRapido(r);
                  setCampi({});
                  setTesto("");
                  if (!modifica && !oraManuale) setOra(adesso());
                }}
              >
                <Plus size={13} strokeWidth={2.2} />
                {r.label}
              </button>
            ))}
          </div>

          {rapido && campiDi(rapido).length > 0 && (
            <div className="ar-campi">
              {campiDi(rapido).map((c) => (
                <label key={c} className={c === ALTRO ? "is-largo" : undefined}>
                  <span>{c}</span>
                  <input value={campi[c] ?? ""} placeholder="Facoltativo" onKeyDown={invio} onChange={(e) => setCampi({ ...campi, [c]: e.target.value })} />
                </label>
              ))}
            </div>
          )}

          <div className="ar-add">
            <label>
              <span>Orario</span>
              <input
                type="time"
                value={ora}
                onChange={(e) => {
                  setOra(e.target.value);
                  setOraManuale(true);
                }}
              />
            </label>
            <label className="is-grow">
              <span>Descrizione</span>
              <input
                value={finale}
                placeholder="Scrivi o scegli una frase rapida"
                onKeyDown={invio}
                onChange={(e) => {
                  setRapido(null);
                  setTesto(e.target.value);
                }}
              />
            </label>
            <button type="button" className="btn-accent" onClick={aggiungi}>
              {modifica ? <Pencil size={15} strokeWidth={2} /> : <Plus size={15} strokeWidth={2} />}
              {modifica ? "Salva" : "Aggiungi"}
            </button>
          </div>
          {modifica && (
            <button type="button" className="btn-ghost ar-annulla" onClick={azzera}>
              Annulla modifica
            </button>
          )}

          <div className="ar-log">
            {!eventi.length && <div className="ar-vuoto">Nessun evento. Scegli una sezione e tocca una frase rapida.</div>}
            {eventi.map((e) => (
              <div key={e.id} className="ar-riga">
                <time>{e.ora}</time>
                <span>
                  <em>{SEZIONI[e.sezione].emoji}</em>
                  {e.testo}
                </span>
                <button type="button" aria-label="Modifica" onClick={() => modificaEvento(e)}>
                  <Pencil size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Elimina"
                  onClick={() => {
                    setEventi((l) => l.filter((x) => x.id !== e.id));
                    if (modifica === e.id) azzera();
                  }}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="ar-anteprima">
          <div className="ar-live">Anteprima aggiornata in tempo reale</div>
          <div className="ar-carta">
            <div className="ar-carta-titolo">Polizia di Stato · Rapporto di servizio</div>
            <pre>{rapporto || "Il rapporto comparirà qui man mano che aggiungi gli eventi."}</pre>
          </div>
        </section>
      </div>
      {avviso ? <div className="toast" role="status">{avviso}</div> : null}
    </div>
  );
}

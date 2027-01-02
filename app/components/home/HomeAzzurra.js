"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { BASE } from "@/lib/base";
import { api } from "@/lib/db";
import { ICONS } from "../icons";
import InstallApp from "../InstallApp";
import { useCollection } from "../ui/useCollection";
import { openView } from "../useView";

const nomeProprio = (nome) => {
  const w = (nome || "").trim().split(/\s+/)[0] || "";
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
};
const saluto = (h) => (h < 13 ? "Buongiorno" : h < 18 ? "Buon pomeriggio" : "Buonasera");
const grado = (n) => `${BASE}/assets/gradi/${n}-spallina.png`;

// Richieste in attesa di chi le può valutare. null finché non si sa (o se il servizio non risponde).
function useInAttesa(percorso, campo, attivo) {
  const [n, setN] = useState(null);
  useEffect(() => {
    if (!attivo) return undefined;
    let vivo = true;
    const leggi = () =>
      api(percorso, {}).then(
        (out) => vivo && setN((out[campo] || []).filter((x) => x.stato === "attesa").length),
        () => {}
      );
    leggi();
    const t = setInterval(leggi, 60000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [percorso, campo, attivo]);
  return n;
}

// Riquadri grandi, nell'ordine: classe, testo sotto il titolo e disegno.
const GRANDI = {
  rapporti: ["ra", "Consegna i tuoi rapporti e guarda se sono approvati", () => (
    <>
      <span className="hz-foglio hz-a2" />
      <span className="hz-foglio hz-a1"><strong>Rapporto di servizio</strong><s /><s /><s style={{ width: "70%" }} /><s /><i>Approvato</i></span>
    </>
  )],
  assistente: ["as", "Tocchi gli eventi, il testo si scrive da solo", () => (
    <span className="hz-foglio hz-b1">Alle 20:48 la volante <mark>inizia la pattuglia</mark>. Alle 21:05 effettua un <mark>posto di blocco</mark> in centro.</span>
  )],
  pratiche: ["pr", "Quello che inviano i cittadini", () => (
    <>
      <i>Colloqui</i><i>Porto d'armi</i><i>Denunce</i>
    </>
  )],
  prenotazioni: ["pn", "Conferma chi vuole venire", (ora) => (
    <span className="hz-foglio hz-ca">
      <u>{ora.toLocaleDateString("it-IT", { month: "long" }).replace(/^./, (c) => c.toUpperCase())}</u>
      <strong>{ora.getDate()}</strong>
    </span>
  )],
  richieste: ["ri", "Promozioni e giorni liberi", () => (
    <>
      <img src={grado("vice-sovrintendente")} alt="" /><img src={grado("sovrintendente")} alt="" />
    </>
  )],
  gerarchia: ["ge", "I colleghi, grado per grado", () => (
    <>
      <img src={grado("agente-scelto")} alt="" /><img src={grado("ispettore-capo")} alt="" /><img src={grado("primo-dirigente")} alt="" />
    </>
  )],
};
const PICCOLI = { hr: "Consegna l'equipaggiamento", scuola: "Esercitati sui verbali", regolamento: "Cerca una regola", app: "Per il tuo computer" };

export default function HomeAzzurra({ profile, sezioni, restricted }) {
  const ora = new Date();
  const pratiche = useCollection("pratiche", [], [], { sort: null });
  const attesa = {
    pratiche: pratiche ? pratiche.filter((p) => p.stato === "ricevuta").length : null,
    prenotazioni: useInAttesa("/api/prenotazioni", "prenotazioni", restricted.prenotazioni),
    richieste: useInAttesa("/api/gerarchia", "richieste", restricted.richieste),
  };
  const totale = Object.values(attesa).reduce((a, n) => a + (n || 0), 0);
  const chiusa = (s) => (s.view in restricted ? !restricted[s.view] : Boolean(s.locked));
  const grandi = Object.keys(GRANDI).map((v) => sezioni.find((s) => s.view === v)).filter(Boolean);
  const piccoli = sezioni.filter((s) => !GRANDI[s.view]);

  return (
    <div className="hz">
      <h1 aria-label={`${saluto(ora.getHours())}, ${nomeProprio(profile.nome)}.`}>
        {`${saluto(ora.getHours())}, ${nomeProprio(profile.nome)}.`.split(" ").map((parola, i) => (
          <span key={i} className="hz-parola" aria-hidden="true" style={{ "--i": i }}>
            {parola}{" "}
          </span>
        ))}
      </h1>
      <p className="hz-sotto">
        {totale ? (
          <>
            <b>{totale === 1 ? "1 richiesta" : `${totale} richieste`}</b> {totale === 1 ? "aspetta" : "aspettano"} una tua risposta.
          </>
        ) : (
          "Nessuna richiesta in attesa."
        )}
      </p>
      {/* l'installazione dal browser (telefono); il programma per Windows ha il suo riquadro */}
      <InstallApp />
      <nav className="hz-griglia" aria-label="Sezioni">
        {grandi.map((s, i) => {
          const [classe, testo, disegno] = GRANDI[s.view];
          const no = chiusa(s);
          return (
            <button key={s.view} type="button" className={`hz-c hz-${classe}`} style={{ "--i": i }} disabled={no} onClick={() => openView(s.view)}>
              <span className="hz-x">
                <b>{s.title}</b>
                <small>{testo}</small>
                {no ? (
                  <em className="hz-no"><Lock size={12} strokeWidth={2.2} aria-hidden="true" /> Accesso riservato</em>
                ) : attesa[s.view] ? (
                  <em>{attesa[s.view]} in attesa</em>
                ) : null}
              </span>
              <span className="hz-v" aria-hidden="true">{disegno(ora)}</span>
            </button>
          );
        })}
        {piccoli.map((s, i) => {
          const Icona = ICONS[s.icon];
          const no = chiusa(s);
          return (
            <button key={s.view} type="button" className="hz-l" style={{ "--i": grandi.length + i }} disabled={no} onClick={() => openView(s.view)}>
              <span className="hz-q">{no ? <Lock size={22} strokeWidth={1.7} /> : <Icona size={26} strokeWidth={1.6} />}</span>
              <span>
                <b>{s.title}</b>
                <small>{no ? "Accesso riservato" : PICCOLI[s.view] || s.desc}</small>
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

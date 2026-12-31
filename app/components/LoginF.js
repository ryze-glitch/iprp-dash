"use client";

import { useEffect, useState } from "react";
import { BASE } from "@/lib/base";
import { authorizeUrl } from "@/lib/discordAuth";
import { getRememberPref, setRememberChoice } from "@/lib/rememberLogin";
import { DiscordIcon } from "./icons";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Nessuna matricola attiva associata al tuo account Discord. Contatta un superiore per l'abilitazione.",
  error: "Autenticazione Discord non completata. Riprova tra qualche secondo.",
};

function Accesso() {
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const pref = getRememberPref();
    setRemember(pref);
    setRememberChoice(pref);
    const torna = () => setLoading(false); // con «indietro» la pagina torna com'era
    window.addEventListener("pageshow", torna);
    return () => window.removeEventListener("pageshow", torna);
  }, []);

  return (
    <div className="lgf-azioni">
      <a className="lgf-discord" href={authorizeUrl()} onClick={() => setLoading(true)}>
        <DiscordIcon size={28} />
        {loading ? "Apertura di Discord…" : "Accedi con Discord"}
      </a>
      <div className="lgf-sotto">
        <label className="lgf-ricorda">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => {
              setRememberChoice(e.target.checked);
              setRemember(e.target.checked);
            }}
          />
          Resta connesso per 7 giorni
        </label>
        <button type="button" className="lgf-aiuto" aria-expanded={help} aria-controls="lgf-aiuto" onClick={() => setHelp(!help)}>
          Serve aiuto?
        </button>
      </div>
      <p id="lgf-aiuto" className="lgf-aiuto-testo" hidden={!help}>
        L&apos;accesso controlla da solo ruolo e matricola sul server Discord di IPRP XI. Se sei appena entrato in servizio o hai cambiato account, contatta un superiore.
      </p>
    </div>
  );
}

const RIGHE = [62, 48, 70, 55, 64, 44];
const GIORNI = [3, 8, 10, 15, 16, 22, 27];

function Elenco({ titolo, righe = 5, chiara }) {
  return (
    <div className={chiara ? "lgf-fin is-chiara" : "lgf-fin"}>
      <b>{titolo}</b>
      {RIGHE.slice(0, righe).map((w, i) => (
        <span key={i} className="lgf-rg">
          <i />
          <u style={{ width: `${w}%` }} />
          <s />
        </span>
      ))}
    </div>
  );
}

// Finestre della dashboard sullo sfondo: solo sagome, nessun dato.
function Finestre() {
  return (
    <div className="lgf-scena" aria-hidden="true">
      <div className="lgf-piano">
        <div className="lgf-col">
          <Elenco titolo="Rapporti" />
          <div className="lgf-fin is-chiara">
            <b>Turni di Servizio</b>
            <span className="lgf-cal">
              {Array.from({ length: 35 }, (_, k) => (
                <i key={k} className={GIORNI.includes(k) ? "is-on" : undefined} />
              ))}
            </span>
          </div>
          <Elenco titolo="Posta Interna" />
          <Elenco titolo="Permessi" chiara />
          <Elenco titolo="Gerarchia" />
        </div>
        <div className="lgf-col">
          <Elenco titolo="Udienze" righe={4} chiara />
          <div className="lgf-fin lgf-foto">
            <img src={`${BASE}/assets/login-bg.webp`} alt="" />
          </div>
          <Elenco titolo="Gerarchia" righe={6} />
          <Elenco titolo="Formazione" chiara />
          <Elenco titolo="Regolamento" />
          <Elenco titolo="Organico" chiara />
        </div>
        <div className="lgf-col">
          <Elenco titolo="Regolamento" />
          <Elenco titolo="Organico" righe={6} chiara />
          <Elenco titolo="Rapporti" righe={4} />
          <Elenco titolo="Udienze" chiara />
          <Elenco titolo="Posta Interna" />
        </div>
        <div className="lgf-col">
          <Elenco titolo="Formazione" chiara />
          <Elenco titolo="Permessi" righe={6} />
          <Elenco titolo="Posta Interna" righe={4} chiara />
          <Elenco titolo="Udienze" />
          <Elenco titolo="Rapporti" chiara />
        </div>
      </div>
    </div>
  );
}

// Accesso: titolo e pulsante a sinistra, finestre inclinate a destra (sopra, da
// telefono). Stili .lgf in globals.css.
export default function LoginF({ reason, signingIn }) {
  const message = !signingIn && reason && REASONS[reason];

  return (
    <div className="lgf">
      <Finestre />
      <div className="lgf-sx">
        <header className="lgf-marca">
          <img src={`${BASE}/assets/stemma-polizia.png`} alt="" />
          <span>
            <strong>Polizia di Stato</strong>
            <small>IPRP XI · Questura</small>
          </span>
        </header>
        <main className="lgf-centro">
          <h1>{signingIn ? "Verifica in corso…" : <>Accedi <br />al portale</>}</h1>
          <p className="lgf-riga" role={signingIn ? "status" : undefined}>
            {signingIn ? "Controllo della tua matricola nel roster del personale." : "Riservato al personale in servizio con matricola attiva."}
          </p>
          {message ? <p role="alert" className="lgf-errore">{message}</p> : null}
          {signingIn ? <span className="lgf-attesa" aria-hidden="true" /> : <Accesso />}
        </main>
        <p className="lgf-nota">
          Gioco di ruolo, non affiliato alla Polizia di Stato né al Ministero dell&apos;Interno. Non ti verrà mai chiesta alcuna password.
        </p>
      </div>
    </div>
  );
}

import { useState } from "react";
import { ToggleButton, ToggleButtonGroup } from "@astryxdesign/core/ToggleButton";
import { Button } from "@astryxdesign/core/Button";
import { CON_INSEGNA, GRADI, RUOLI } from "./dati.js";
import { Segno, Spallina } from "./insegne.jsx";
import { Concorso } from "./Comune.jsx";

const TIPI = [["aquila", "Solo l’aquila"], ["barra", "Barre rosse"], ["rombo", "Rombi"], ["pentagono", "Pentagoni"], ["stella", "Stelle"]];
const unici = (l) => [...new Set(l)].sort();

function Scelta({ titolo, valore, opzioni, cambia }) {
  return (
    <div className="scelta">
      <h3>{titolo}</h3>
      <ToggleButtonGroup label={titolo} value={valore} onChange={(v) => v && cambia(v)} size="lg">
        {opzioni.map(([v, testo, icona]) => <ToggleButton key={v} value={v} label={testo} icon={icona} />)}
      </ToggleButtonGroup>
    </div>
  );
}

// Dieci spalline fisse, in un ordine che mescola i ruoli.
const PROVE = ["assistente-capo", "ispettore-capo", "commissario-capo", "vice-sovrintendente", "primo-dirigente", "sostituto-commissario", "agente-scelto", "vice-questore", "sovrintendente-capo-coordinatore", "ispettore-superiore"];
export function Prova() {
  const [n, setN] = useState(0);
  const [data, setData] = useState(null);
  const [giuste, setGiuste] = useState(0);
  const fine = n >= PROVE.length;
  const g = GRADI.find((x) => x.id === PROVE[n % PROVE.length]);
  const k = CON_INSEGNA.indexOf(g);
  const altre = [k - 1, k + 1, k + 2, k - 2, k + 3, k - 3].filter((i) => CON_INSEGNA[i]).slice(0, 3);
  const risposte = [k, ...altre].map((i) => CON_INSEGNA[i]).sort((a, b) => a.id.localeCompare(b.id));
  const rispondi = (r) => { if (data) return; setData(r.id); if (r === g) setGiuste((v) => v + 1); };
  return (
    <section className="prova">
      <div className="contenitore">
        <div className="prova-testo">
          <h2>Adesso prova tu</h2>
          {fine ? (
            <div role="status"><p className="esito">Ne hai riconosciute {giuste} su {PROVE.length}.</p>
              <Button label="Ricomincia" variant="secondary" size="lg" onClick={() => { setN(0); setGiuste(0); setData(null); }} /></div>
          ) : (
            <>
              <p>Spallina {n + 1} di {PROVE.length}. Che grado è?</p>
              <div className="risposte">
                {risposte.map((r) => (
                  <button key={r.id} type="button" onClick={() => rispondi(r)} aria-disabled={!!data} data-esito={data ? (r === g ? "giusta" : r.id === data ? "sbagliata" : "spenta") : undefined}>{r.nome}</button>
                ))}
              </div>
              <div className="avanti" role="status">{data && <><span>{data === g.id ? "Esatto." : `No, è ${g.nome}.`}</span><Button label={n + 1 < PROVE.length ? "Prossima spallina" : "Vedi il risultato"} variant="secondary" size="lg" onClick={() => { setN(n + 1); setData(null); }} /></>}</div>
            </>
          )}
        </div>
        <Spallina g={g} className="grossa" />
      </div>
    </section>
  );
}

// Si descrive quello che si vede, e si ottiene il grado.
export function useLettura(inizio) {
  const [id, setId] = useState(inizio);
  const g = CON_INSEGNA.find((x) => x.id === id);
  const stesso = CON_INSEGNA.filter((x) => x.segno === g.segno);
  const pari = stesso.filter((x) => x.quanti === g.quanti);
  const vai = (l) => setId((l.find((x) => x.dettaglio === g.dettaglio) || l[0]).id);
  const domande = (
    <>
      <Scelta titolo="Che segno c’è sopra l’aquila?" valore={g.segno} cambia={(v) => vai(CON_INSEGNA.filter((x) => x.segno === v))}
        opzioni={TIPI.map(([t, n]) => [t, n, <Segno key={t} tipo={t} className="ico" />])} />
      {g.quanti > 0 && <Scelta titolo="Quanti ne conti?" valore={String(g.quanti)} cambia={(v) => vai(stesso.filter((x) => x.quanti === +v))}
        opzioni={unici(stesso.map((x) => x.quanti)).map((n) => [String(n), String(n)])} />}
      {pari.length > 1 && <Scelta titolo="Guarda meglio" valore={g.dettaglio} cambia={(v) => vai(pari.filter((x) => x.dettaglio === v))}
        opzioni={pari.map((x) => [x.dettaglio, x.dettaglio])} />}
    </>
  );
  return { g, domande };
}

export function Dopo({ g }) {
  const succ = GRADI[g.i + 1];
  return succ ? <p className="poi">Il grado dopo è {succ.nome}.</p> : <p className="poi">Più in alto di così non si va.</p>;
}

export function Tutti() {
  return (
    <section className="tutti contenitore">
      <h2>Tutte e ventotto, in ordine</h2>
      <div className="colonne">
        {RUOLI.map((r) => (
          <div key={r.key}><h3>{r.nome}</h3>
            <ol>{GRADI.filter((x) => x.ruolo === r.nome).reverse().map((x) => <li key={x.id}><Spallina g={x} />{x.nome}</li>)}</ol></div>
        ))}
      </div>
      <p className="nota">Gli allievi e l’Agente in Prova non hanno ancora un’insegna.</p>
    </section>
  );
}

// Proposta 2, quella scelta come base.
export function Riconosci() {
  const { g, domande } = useLettura("ispettore");
  return (
    <div className="p-riconosci">
      <div className="strumento contenitore">
        <div className="domande">
          <h1>Chi hai davanti?</h1>
          <p className="sotto">Guarda la spallina e scegli quello che vedi.</p>
          {domande}
        </div>
        <Spallina g={g} className="grossa" />
        <div className="risposta" aria-live="polite"><h2>{g.nome}</h2><p>{g.testo || `Ruolo: ${g.ruolo}.`}</p><Dopo g={g} /></div>
      </div>
      <Prova />
      <Tutti />
      <Concorso titolo="La prossima spallina può essere la tua">Si entra con il bando, poi formazione sul campo e giuramento.</Concorso>
    </div>
  );
}

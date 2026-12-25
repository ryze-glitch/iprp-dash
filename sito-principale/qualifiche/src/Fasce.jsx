import { useState } from "react";
import { flushSync } from "react-dom";
import { RUOLI, GRADI } from "./dati.js";
import { Segno, Spallina } from "./insegne.jsx";
import { Concorso, Galloni } from "./Comune.jsx";

const SEGNO = { age: "barra", sov: "rombo", isp: "pentagono", fun: "stella", dir: "aquila" };
const FRASE = {
  age: "Si parte dalla sola aquila. Poi una barra rossa per ogni passo.",
  sov: "Le barre lasciano il posto ai rombi: uno, due, tre.",
  isp: "Prima i pentagoni. Dall’Ispettore Superiore arriva la stella.",
  fun: "Le stelle si contano. Dal Commissario Capo l’aquila entra nel cerchio.",
  dir: "In cima le stelle ripartono, sopra l’aquila tra le fasce d’oro.",
};

// Proposta 1. Struttura a pannelli ripresa da "Hover Expand Gallery" di 21st.dev, riscritta per questa pagina.
export function Fasce() {
  const [aperta, setAperta] = useState("age");
  const apri = (k) => {
    if (k === aperta) return;
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return setAperta(k);
    document.startViewTransition(() => flushSync(() => setAperta(k)));
  };
  return (
    <div className="p-fasce">
      <header className="testa contenitore">
        <h1>Ogni ruolo ha il suo segno</h1>
        <p>Apri una fascia e guarda i gradi, dal primo all’ultimo.</p>
      </header>
      <div className="fasce" data-aperta={aperta}>
        {RUOLI.map((r) => {
          const on = r.key === aperta;
          return (
            <section key={r.key} className={`fascia f-${r.key}`} data-on={on} style={{ viewTransitionName: `f-${r.key}` }}>
              <Segno tipo={SEGNO[r.key]} className="grande" />
              <h2><button type="button" aria-expanded={on} aria-controls={`g-${r.key}`} onClick={() => apri(r.key)}>{r.nome}</button></h2>
              <div id={`g-${r.key}`} className="dentro" hidden={!on}>
                <p>{FRASE[r.key]}</p>
                <ol>
                  {GRADI.filter((g) => g.ruolo === r.nome).map((g) => (
                    <li key={g.id}><Spallina g={g} /><b>{g.nome}</b></li>
                  ))}
                </ol>
              </div>
            </section>
          );
        })}
      </div>
      <section className="contenitore sez-galloni">
        <div><h2>Sul berretto parla il gallone</h2><p>Più oro, più in alto. Gli allievi e l’Agente in Prova non hanno ancora insegne.</p></div>
        <Galloni />
      </section>
      <Concorso titolo="La prima barra si guadagna qui">Si entra con il bando, poi formazione sul campo e giuramento.</Concorso>
    </div>
  );
}

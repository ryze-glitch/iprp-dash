import { useEffect, useRef, useState } from "react";
import { Slider } from "@astryxdesign/core/Slider";
import HL from "hairline:kernel";
import foto from "../../../../ryze-glitch/della-pds/sito-statico/foto/notizie/giuramento-header.jpg";
import { schieramento } from "./schieramento.js";
import { GRADI } from "./dati.js";
import { Insegna, Spallina } from "./insegne.jsx";
import { Concorso } from "./Comune.jsx";

const INIZIO = GRADI.findIndex((g) => g.nome === "Ispettore");

function Figura({ i, scegli }) {
  const palco = useRef(null), fig = useRef(null), svg = useRef(null);
  useEffect(() => {
    HL.inject(document);
    fig.current = schieramento(palco.current, svg.current, { scelto: i, onScegli: scegli });
    return () => fig.current.destroy();
  }, []);
  useEffect(() => fig.current?.scegli(i), [i]);
  return (
    <div className="palco" ref={palco} data-hairline="schieramento" data-theme="dark" role="img" aria-label="Le ventotto spalline schierate su cinque file, una per ruolo. Usa il cursore per scorrerle.">
      <svg ref={svg} viewBox="0 0 400 320" aria-hidden="true" />
    </div>
  );
}

// Elenco lungo con insegna ferma. Idea ripresa da "Index List Image Gallery" di 21st.dev.
function Appello() {
  const [i, setI] = useState(0);
  const lista = useRef(null);
  useEffect(() => {
    const oss = new IntersectionObserver((v) => v.forEach((e) => e.isIntersecting && setI(+e.target.dataset.i)), { rootMargin: "-49% 0px -50% 0px" });
    lista.current.querySelectorAll("li").forEach((l) => oss.observe(l));
    return () => oss.disconnect();
  }, []);
  const g = GRADI[i];
  return (
    <section className="appello contenitore">
      <div className="fermo"><Spallina g={g} className="grossa" /><p>{g.segno ? g.ruolo : `${g.ruolo}. Ancora senza insegna.`}</p></div>
      <div><h2 className="solo-lettori">L’elenco dei gradi, dal primo al più alto</h2>
        <ol ref={lista}>{GRADI.map((x) => <li key={x.id} data-i={x.i} data-on={x.i === i}>{x.nome}</li>)}</ol></div>
    </section>
  );
}

// Proposta 3. Figura Hairline fatta per questa pagina, cursore Astryx.
export function Schieramento() {
  const [i, setI] = useState(INIZIO);
  const g = GRADI[i];
  return (
    <div className="p-schieramento">
      <section className="apertura">
        <div className="contenitore">
          <div className="titolo"><h1>Ventotto gradi, tutti in riga</h1><p>Tocca una spallina o muovi il cursore.</p></div>
          <Figura i={i} scegli={setI} />
          <div className="chi" aria-live="polite">
            <div className="chi-ins" key={g.id}><Insegna g={g} h={230} /></div>
            <h2>{g.nome}</h2>
            <p>{g.testo || (g.segno ? `Ruolo: ${g.ruolo}.` : `Ruolo: ${g.ruolo}. Non ha ancora un’insegna.`)}</p>
          </div>
          <div className="cursore">
            <Slider label="Scorri i gradi" isLabelHidden min={0} max={GRADI.length - 1} step={1} value={i} onChange={setI} valueDisplay="none" formatValue={(v) => GRADI[v].nome} />
            <div><span>Allievo Agente</span><span>Dirigente Generale di P.S.</span></div>
          </div>
        </div>
      </section>
      <figure className="giuramento">
        <img src={foto} alt="Agenti in alta uniforme schierati sul prato, sull’attenti e in saluto" width="1500" height="932" />
        <figcaption className="contenitore"><h2>Si comincia dal giuramento</h2><p>Prima la formazione sul campo, accanto a un agente senior. Poi la cerimonia.</p></figcaption>
      </figure>
      <Appello />
      <Concorso titolo="In fila c’è posto">Il primo passo è il bando di concorso.</Concorso>
    </div>
  );
}

import { Button } from "@astryxdesign/core/Button";
import galloni from "galloni:";
import { CON_INSEGNA } from "./dati.js";

// Chiusura comune: l'azione della pagina è il concorso.
export function Concorso({ titolo, children }) {
  return (
    <section className="concorso contenitore">
      <h2>{titolo}</h2>
      <div>
        <p>{children}</p>
        <Button label="Vai al concorso" variant="primary" size="lg" href="concorso.html" />
      </div>
    </section>
  );
}

// I 23 galloni, dal vertice in giù, uno sotto l'altro.
export function Galloni() {
  return (
    <ol className="galloni">
      {[...CON_INSEGNA].reverse().map((g) => (
        <li key={g.id}><span>{g.nome}</span><img src={galloni[g.id]} alt="" width="864" height={/dirigente-(gen|sup)/.test(g.id) ? 90 : 48} loading="lazy" /></li>
      ))}
    </ol>
  );
}

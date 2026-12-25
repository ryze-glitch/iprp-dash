import { useEffect, useState } from "react";
import { Theme, defineTheme } from "@astryxdesign/core/theme";
import { Fasce } from "./Fasce.jsx";
import { Riconosci } from "./Riconosci.jsx";
import { Schieramento } from "./Schieramento.jsx";

const tema = defineTheme({ name: "polizia", tokens: { "--color-accent": ["#1d4fd7", "#e6c619"], "--color-on-accent": ["#ffffff", "#08002a"], "--font-family-body": "Lexend, sans-serif", "--radius-element": "999px" } });
const PAGINE = [["1", "Cinque segni", Fasce, "dark"], ["2", "Chi hai davanti?", Riconosci, "light"], ["3", "In riga", Schieramento, "dark"]];

// Solo per l'anteprima: il selettore in basso non farà parte della pagina.
export function App() {
  const [n, setN] = useState("1");
  useEffect(() => { const h = () => { const v = location.hash.slice(1); if (/^[123]$/.test(v)) setN(v); }; h(); addEventListener("hashchange", h); return () => removeEventListener("hashchange", h); }, []);
  const [, , Pagina, modo] = PAGINE.find((p) => p[0] === n);
  return (
    <>
      <main id="main"><Theme key={n} theme={tema} mode={modo}><Pagina /></Theme></main>
      <nav className="selettore" aria-label="Proposte">{PAGINE.map(([k, t]) => <a key={k} href={"#" + k} aria-current={k === n ? "true" : undefined} onClick={() => scrollTo(0, 0)}><b>{k}</b> <span>{t}</span></a>)}</nav>
    </>
  );
}

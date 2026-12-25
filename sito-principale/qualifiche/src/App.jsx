import { useEffect, useState } from "react";
import { Theme, defineTheme } from "@astryxdesign/core/theme";

const tema = defineTheme({ name: "polizia", tokens: { "--color-accent": ["#1d4fd7", "#e6c619"], "--color-on-accent": ["#ffffff", "#08002a"], "--font-family-body": "Lexend, sans-serif", "--radius-element": "999px" } });

// Solo per l'anteprima: il selettore in basso non farà parte della pagina.
export function App({ pagine }) {
  const [n, setN] = useState("1");
  useEffect(() => { const h = () => { const v = location.hash.slice(1); if (pagine.some((p) => p[0] === v)) setN(v); }; h(); addEventListener("hashchange", h); return () => removeEventListener("hashchange", h); }, []);
  const [, , Pagina, modo] = pagine.find((p) => p[0] === n);
  return (
    <>
      <main id="main"><Theme key={n} theme={tema} mode={modo}><Pagina /></Theme></main>
      <nav className="selettore" aria-label="Proposte">{pagine.map(([k, t]) => <a key={k} href={"#" + k} aria-current={k === n ? "true" : undefined} onClick={() => scrollTo(0, 0)}><b>{k}</b> <span>{t}</span></a>)}</nav>
    </>
  );
}

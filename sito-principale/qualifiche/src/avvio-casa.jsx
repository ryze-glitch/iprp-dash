import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { Giro, Piani, Tessere } from "./Casa.jsx";
document.addEventListener("click", (e) => { const a = e.target.closest?.('#main a[href^="/"]'); if (a) { e.preventDefault(); open("https://polizia-iprp.com" + a.getAttribute("href"), "_blank"); } });
// Solo anteprima: il file non può leggere il database, quindi il codice di esempio mostra una pratica finta e dichiarata.
const cerca = async (c) => (c !== "POL-2026-K7M2QX" ? null : { esempio: true, tipo: "pda", creatoIl: Date.UTC(2026, 11, 20, 12), aggiornamenti: [{ stato: "in_lavorazione", nota: "", data: Date.UTC(2026, 11, 22, 12) }] });
createRoot(document.getElementById("radice")).render(<App pagine={[["1", "Il giro", () => <Giro cerca={cerca} />, "light"], ["2", "Le tessere", () => <Tessere cerca={cerca} />, "dark"], ["3", "I piani", () => <Piani cerca={cerca} />, "light"]]} />);

import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { Davanti, Dentro, Serve } from "./Home.jsx";
// Solo anteprima: i link interni aprono il sito vero.
document.addEventListener("click", (e) => { const a = e.target.closest?.('#main a[href^="/"]'); if (a) { e.preventDefault(); open("https://polizia-iprp.com" + a.getAttribute("href"), "_blank"); } });
createRoot(document.getElementById("radice")).render(<App pagine={[["1", "Davanti", Davanti, "light"], ["2", "Cosa ti serve", Serve, "light"], ["3", "Dentro", Dentro, "dark"]]} />);

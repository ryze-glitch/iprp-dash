import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { Riconosci } from "./Riconosci.jsx";
import { Gigante, Confronto, Fila } from "./Varianti.jsx";
createRoot(document.getElementById("radice")).render(<App pagine={[["1", "Originale", Riconosci, "light"], ["2", "Gigante", Gigante, "dark"], ["3", "Chi comanda?", Confronto, "light"], ["4", "In fila", Fila, "light"]]} />);

import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { Arco, Questura, Salita } from "./Nuove.jsx";
createRoot(document.getElementById("radice")).render(<App pagine={[["1", "L’arco", Arco, "light"], ["2", "La salita", Salita, "dark"], ["3", "La Questura", Questura, "light"]]} />);

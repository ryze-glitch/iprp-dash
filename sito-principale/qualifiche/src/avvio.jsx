import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { Fasce } from "./Fasce.jsx";
import { Riconosci } from "./Riconosci.jsx";
import { Schieramento } from "./Schieramento.jsx";
createRoot(document.getElementById("radice")).render(<App pagine={[["1", "Cinque segni", Fasce, "dark"], ["2", "Chi hai davanti?", Riconosci, "light"], ["3", "In riga", Schieramento, "dark"]]} />);

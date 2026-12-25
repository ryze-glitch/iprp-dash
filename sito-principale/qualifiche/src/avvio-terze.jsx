import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { Album, Linea, Schedario } from "./Terze.jsx";
createRoot(document.getElementById("radice")).render(<App pagine={[["1", "La linea", Linea, "light"], ["2", "L’album", Album, "light"], ["3", "Lo schedario", Schedario, "dark"]]} />);

import { Theme } from "@astryxdesign/core/theme";
import { tema } from "./tema.js";
import { Fila } from "./Varianti.jsx";

// La pagina pubblicata su polizia-iprp.com/qualifiche.
export const Pagina = () => <Theme theme={tema} mode="light"><Fila /></Theme>;

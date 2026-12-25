import { Theme } from "@astryxdesign/core/theme";
import { tema } from "./tema.js";
import { Questura } from "./Nuove.jsx";

// La pagina pubblicata su polizia-iprp.com/qualifiche.
export const Pagina = () => <Theme theme={tema} mode="light"><Questura /></Theme>;

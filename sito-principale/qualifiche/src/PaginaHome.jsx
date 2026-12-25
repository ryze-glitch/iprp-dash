import { Theme } from "@astryxdesign/core/theme";
import { tema } from "./tema.js";
import { Film } from "./Film.jsx";

// La pagina pubblicata su polizia-iprp.com/home.
export const Home = () => <Theme theme={tema} mode="light"><Film /></Theme>;

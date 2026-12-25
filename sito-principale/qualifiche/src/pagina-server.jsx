import { renderToString } from "react-dom/server";
import { Pagina } from "./Pagina.jsx";
export const html = () => renderToString(<Pagina />);

import { renderToString } from "react-dom/server";
import { Home } from "./PaginaHome.jsx";
export const html = () => renderToString(<Home />);

// Nell'anteprima i video sono dentro il file; sul sito saranno indirizzi normali.
import film from "./film/film.mp4"; import filmM from "./film/film-m.mp4"; import denuncia from "./film/denuncia.mp4"; import colloquio from "./film/colloquio.mp4"; import urp from "./film/urp.mp4"; import armi from "./film/armi.mp4"; import concorso from "./film/concorso.mp4"; import giorno from "./film/giorno.mp4";
import pFilm from "./film/film.jpg"; import pDenuncia from "./film/denuncia.jpg"; import pColloquio from "./film/colloquio.jpg"; import pUrp from "./film/urp.jpg"; import pArmi from "./film/armi.jpg"; import pConcorso from "./film/concorso.jpg"; import pGiorno from "./film/giorno.jpg";
const u = (v) => (typeof v === "string" ? v : URL.createObjectURL(new Blob([v], { type: "video/mp4" })));
const c = (v, poster) => ({ src: u(v), poster });
export const CLIP = { film: c(film, pFilm), "film-m": c(filmM), denuncia: c(denuncia, pDenuncia), colloquio: c(colloquio, pColloquio), urp: c(urp, pUrp), armi: c(armi, pArmi), concorso: c(concorso, pConcorso), giorno: c(giorno, pGiorno) };
CLIP.pratica = CLIP.giorno;

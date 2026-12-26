// Prenotazioni Questura: servizi e ruoli Discord che li gestiscono. Unico elenco, usato dalla dash per mostrare
// la sezione e dal Worker prenotazioni/ per il controllo vero e per il tag su Discord.
// Dopo una modifica pubblicare sia prenotazioni/ sia la dash.
import { isOwnerId } from "./hr.js";

export const SERVIZI = {
  colloquio: "Colloquio di Lavoro",
  "richiesta-armi": "Richiesta Licenza Armi",
  "rilascio-armi": "Rilascio Licenza Armi",
  denuncia: "Denuncia, Querela, Esposto",
  urp: "Sportello URP",
  questore: "Colloquio con il Questore",
};

// Gli stessi ruoli taggati all'arrivo. Vuoto: nessun tag, e il servizio lo gestisce solo il responsabile.
export const RUOLI = {
  colloquio: ["1569046450380349510"], // Resp. Colloqui
  "richiesta-armi": [],
  "rilascio-armi": [],
  denuncia: [],
  urp: [],
  questore: ["1420120054116384830"], // Questore
};

// Servizi che questa persona può gestire. Il responsabile della dash li gestisce tutti.
export const serviziDi = (id, ruoli) =>
  Object.keys(SERVIZI).filter((s) => isOwnerId(id) || RUOLI[s].some((r) => (ruoli || []).includes(r)));

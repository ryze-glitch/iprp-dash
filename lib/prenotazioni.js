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

const DIRIGENTE_GENERALE = "1258920566631432202";
const QUESTORE = "1420120054116384830";
const QUESTORE_VICARIO = "1420120142356021298";
const ADDETTO = "992000985381740544";
const FUNZIONARIO = "1063132285752332338";
const RESP_COLLOQUI = "1569046450380349510";
const ALLIEVO_AGENTE = "961236293885513758";
const AGENTE = "961236293017284649";
const ASSISTENTE = "961236292035821568";
const ALLIEVO_SOVRINTENDENTE = "1413149039935094836";
const SOVRINTENDENTE = "961235837603950632";
const ALLIEVO_ISPETTORE = "1413148985668927589";
const ISPETTORE = "961235834844110858";

// Gli stessi ruoli taggati all'arrivo, nell'ordine del tag. Vuoto: nessun tag, e lo gestisce solo il responsabile.
export const RUOLI = {
  colloquio: [ADDETTO, FUNZIONARIO, RESP_COLLOQUI],
  "richiesta-armi": [ALLIEVO_AGENTE, AGENTE, ASSISTENTE, ALLIEVO_SOVRINTENDENTE, SOVRINTENDENTE, ALLIEVO_ISPETTORE, ISPETTORE],
  "rilascio-armi": [ASSISTENTE, ALLIEVO_SOVRINTENDENTE, SOVRINTENDENTE, ALLIEVO_ISPETTORE, ISPETTORE],
  denuncia: [ALLIEVO_AGENTE, AGENTE, ASSISTENTE, SOVRINTENDENTE, ISPETTORE],
  urp: [ALLIEVO_AGENTE, AGENTE, ASSISTENTE, SOVRINTENDENTE, ISPETTORE],
  questore: [DIRIGENTE_GENERALE, QUESTORE, QUESTORE_VICARIO],
};

// Servizi che questa persona può gestire. Il responsabile della dash li gestisce tutti.
export const serviziDi = (id, ruoli) =>
  Object.keys(SERVIZI).filter((s) => isOwnerId(id) || RUOLI[s].some((r) => (ruoli || []).includes(r)));

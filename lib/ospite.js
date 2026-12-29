import { OSPITE_ID } from "./hr";

// Accesso temporaneo dal tasto nella pagina di accesso (serve a far vedere la grafica a chi non ha Discord, es. un'AI).
// Non apre nessuna sessione sul server: lib/db.js risponde con i dati inventati di lib/ospiteDati.js e
// nessuna richiesta parte dal browser. Quindi niente dati veri e niente modifiche.
const CHIAVE = "iprp_ospite";
export const OSPITE_MS = 2 * 60 * 60 * 1000;

let fine = 0; // scadenza in memoria, valida anche se il browser blocca l'archiviazione

export function scadenzaOspite() {
  if (!fine && typeof window !== "undefined") {
    try {
      fine = Number(sessionStorage.getItem(CHIAVE)) || 0;
    } catch {
      /* archiviazione non disponibile */
    }
  }
  return fine;
}

export function profiloOspite() {
  const exp = scadenzaOspite();
  if (exp <= Date.now()) return null;
  return {
    discordId: OSPITE_ID,
    username: "ospite",
    avatar: null,
    nome: "OSPITE TEMPORANEO",
    matricola: "PDS-0000",
    qualifica: "Vice Questore Aggiunto",
    // Addetto, Funzionario, Assistente e Questore: bastano a mostrare tutte le sezioni aperte
    roleIds: ["992000985381740544", "1063132285752332338", "961236292035821568", "1420120054116384830"],
    preview: true, // niente presenza online, niente statistiche d'uso, tasti di valutazione spenti
    ospite: true,
    loginAt: exp - OSPITE_MS,
    expires: exp,
  };
}

export function entraOspite() {
  fine = Date.now() + OSPITE_MS;
  try {
    sessionStorage.setItem(CHIAVE, String(fine));
  } catch {
    /* vale fino alla chiusura della scheda */
  }
  return profiloOspite();
}

export function esciOspite() {
  fine = 0;
  try {
    sessionStorage.removeItem(CHIAVE);
  } catch {
    /* niente da togliere */
  }
}

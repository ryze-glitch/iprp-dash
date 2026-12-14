// Interruttori delle novità in prova. Per tornare alla versione precedente
// basta mettere false e pubblicare: il codice vecchio è ancora tutto lì.

// Nuova home (stato di servizio, promozione, "Da fare oggi") e barra
// delle azioni a pillola da telefono. false = home con i 4 numeri di prima.
export const NEW_HOME = false;

// Sezioni non ancora aperte: nella home e nel menu compaiono con "In arrivo" e
// non si entrano nemmeno da un indirizzo diretto. Per aprirne una basta
// toglierla da qui e pubblicare.
export const COMING_SOON = new Set([
  "ai", // Assistente AI: disattivato per ora (il codice resta, si riattiva togliendo questa riga)
  "posta",
  "permessi",
  "turni",
  "udienze",
  "formazione",
  "fascicolo",
  "investigativa",
  "promozioni",
  "statistiche",
  "guida",
]);
export const isComingSoon = (view) => COMING_SOON.has(view);

// Sezioni aperte ma ancora in prova: mostrano la targhetta BETA.
export const BETA = new Set(["rapporti", "hr", "assistente", "ai"]);
export const isBeta = (view) => BETA.has(view);

// Versione mostrata in alto a destra al posto del timer di sessione.
export const APP_VERSION = "v0.0.1 (BETA)";

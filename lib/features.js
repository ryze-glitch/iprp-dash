// Interruttori delle novità in prova. Per tornare alla versione precedente
// basta mettere false e pubblicare: il codice vecchio è ancora tutto lì.

// Nuova home (stato di servizio, promozione, "Da fare oggi") e barra
// delle azioni a pillola da telefono. false = home con i 4 numeri di prima.
export const NEW_HOME = false;

// Sezioni non ancora aperte: nella home e nel menu compaiono con "In arrivo" e
// non si entrano nemmeno da un indirizzo diretto. Per aprirne una basta
// toglierla da qui e pubblicare.
export const COMING_SOON = new Set([
  "posta",
  "permessi",
  "turni",
  "rapporti",
  "udienze",
  "formazione",
  "fascicolo",
  "investigativa",
  "promozioni",
  "statistiche",
]);
export const isComingSoon = (view) => COMING_SOON.has(view);

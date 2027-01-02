// Interruttori delle novità in prova. Per tornare alla versione precedente
// basta mettere false e pubblicare: il codice vecchio è ancora tutto lì.

// Nuova home (stato di servizio, promozione, "Da fare oggi") e barra
// delle azioni a pillola da telefono. false = home con i 4 numeri di prima.
export const NEW_HOME = false;

// Grafica azzurra chiara: home a riquadri, barra del profilo a pannello e stessi colori in tutte le sezioni
// (app/azzurra.css, app/components/home/HomeAzzurra.js). false = la dash scura di prima.
export const CHIARA = true;

// Nuova identità grafica (restyling chiaro: sfondo azzurro-grigio, barra laterale antracite, superfici bianche).
// false = grafica scura di prima: tutto il nuovo stile sta sotto la classe "rs" in fondo a globals.css.
export const RESTYLE = false;

// Sezioni non ancora aperte: nella home e nel menu compaiono con "In arrivo" e
// non si entrano nemmeno da un indirizzo diretto. Per aprirne una basta
// toglierla da qui e pubblicare.
export const COMING_SOON = new Set([
  "ai", // PDS Intelligence: spento per ora (si riaccende togliendo questa riga e mettendo AI_ATTIVA="1" in worker/wrangler.toml)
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
  "arresti", // Verbali d'Arresto: manca ancora il server (worker/src/arresti.js)
]);
export const isComingSoon = (view) => COMING_SOON.has(view);

// Sezioni aperte ma ancora in prova: mostrano la targhetta BETA.
export const BETA = new Set(["rapporti", "hr", "assistente", "ai", "richieste", "prenotazioni", "arresti", "scuola"]);
export const isBeta = (view) => BETA.has(view);

// Versione mostrata in alto a destra al posto del timer di sessione.
export const APP_VERSION = "v0.0.2 (BETA)";

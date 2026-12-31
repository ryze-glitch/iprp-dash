// Fatti che l'AI cerca nella descrizione. L'AI non decide l'esito: segnala quelli presenti copiando le parole
// del verbale, e motore.js applica le norme. Una citazione che non esiste nel testo non vale.
export const FATTI = {
  fuga: "Il soggetto è fuggito o non si è fermato all'ALT?",
  fuga_pericolosa: "La fuga ha creato un pericolo concreto per altre persone (contromano, speronamenti, investimenti sfiorati, alta velocità tra i passanti)?",
  violenza_pu: "Il soggetto ha usato violenza o minaccia contro gli operatori?",
  passeggero: "Il soggetto arrestato era il passeggero e non il conducente?",
  violenza_sottrazione: "Il bene è stato sottratto usando violenza o minaccia contro una persona?",
  veicolo_aziendale: "Il veicolo rubato è descritto come aziendale?",
  ostaggio_rapina: "La persona sequestrata era l'ostaggio usato durante la rapina?",
  lesioni_stessa_condotta: "Le lesioni derivano dalla stessa condotta contestata come tentato omicidio?",
  luogo_privato: "Il fatto è avvenuto soltanto in un luogo privato non aperto al pubblico?",
  pda_valido: "È scritto che il soggetto aveva un porto d'armi valido?",
  pda_assente: "È scritto che il soggetto non aveva il porto d'armi?",
  solo_dichiarazione: "Il soggetto si è limitato a dire di avere una professione, senza esercitarla?",
  flagranza_differita: "Il soggetto è stato individuato solo dopo, con telecamere, foto o indagini, e non colto sul fatto o subito dopo?",
  un_solo_operatore: "È scritto che al fatto ha assistito un solo operatore in servizio?",
  no_unanimita: "È scritto che gli operatori non erano tutti d'accordo sulla flagranza?",
  arrestato_fdo: "Il soggetto arrestato è un appartenente alle Forze dell'Ordine?",
  complici_nominati: "La descrizione nomina altre persone che hanno commesso il fatto insieme al soggetto?",
  gdf_autorizza: "È scritto che la Guardia di Finanza ha autorizzato la condanna?",
  gdf_assente: "È scritto che nessun operatore della Guardia di Finanza era disponibile?",
  scientifica_autorizza: "È scritto che la Polizia Scientifica o i RIS hanno controllato le sostanze o autorizzato la condanna?",
  scientifica_assente: "È scritto che né la Polizia Scientifica né i RIS erano disponibili?",
  perquisizione_immobile: "È stata perquisita una casa o il locale di una fazione?",
  mandato: "È scritto che c'era un mandato o un'autorizzazione della Procura?",
  borsa: "Il soggetto aveva una borsa, un borsone o uno zaino?",
  linguaggio_informale: "La descrizione usa espressioni volgari o gergali fuori dalle frasi riportate tra virgolette?",
};

export const VALUTAZIONI = ["sostenuto", "contraddetto", "non_descritto"];

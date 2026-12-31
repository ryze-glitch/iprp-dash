// Numeri e norme usati dal Correttore Arresti. Sono la versione di partenza: le modifiche approvate dalla
// dirigenza stanno nel database (raccolta arrestiNorme) e sostituiscono questa.
import { CDS, REATI } from "./vademecum.js";

export const CORPI = ["Polizia di Stato", "Arma dei Carabinieri", "Guardia di Finanza", "Vigilanza Romalpol", "Direzione Investigativa Antimafia", "Autorità Giudiziaria"];

export const REGOLE = {
  mesiMassimi: 45,
  minutiRegistrazione: 60,
  firmeMinime: 2,
  ergastoloMesi: 350,
  bustineUsoPersonale: 2,
  contantiSenzaBorsa: 2000,
  contantiConBorsa: 3000,
  sequestroVeicolo: 2000,
  minutiAttesaReparto: 20,
  tentativiReparto: 5,
  armadietti: {
    "Polizia di Stato": [1000, 2999],
    "Arma dei Carabinieri": [3000, 4999],
    "Guardia di Finanza": [5000, 6999],
  },
};

export const FONTI = [
  { id: "codice", nome: "Codice Penale e della Strada", url: "https://docs.google.com/spreadsheets/d/1M6QjQTVHHqR2hLpdXneLSkPkY2vMDNwJsrZ3vtgVCQU/edit?usp=sharing" },
  { id: "direttive", nome: "Direttive per le Forze dell'Ordine", url: "https://docs.google.com/document/d/17tbWEE90D7RNWp2H8gn2tP-_u3Jjjjs25FyjoPkcLyE/edit?usp=sharing" },
  { id: "regolamento", nome: "Regolamento Generale PdS XI", url: "https://docs.google.com/document/d/1Z3wUJDShZX9wEwv7TGTA2MNdqhLAkRSg26QA5onr25I/edit?usp=sharing" },
  { id: "modulo", nome: "Modulo ufficiale arresti", url: "https://docs.google.com/forms/d/e/1FAIpQLScLKaSz2uAzqB97nL4G2xUygGhIyPHWzps5KQ6GOLNdpikE8w/viewform" },
];

// Criteri che l'AI riceve per leggere la descrizione. Una riga = un criterio.
export const DIRETTIVE = [
  "Furto (624): sottrazione senza violenza o minaccia alla persona. Rapina (628): sottrazione con violenza o minaccia alla persona. Un ATM forzato non è di per sé una rapina.",
  "Fa eccezione il furto in abitazione in cui il proprietario viene neutralizzato perché lo script lo impone: si contesta la rapina.",
  "Se non è accertato che il bene sia stato sottratto, la consumazione di furto o rapina è da verificare.",
  "Furto di veicolo: il veicolo deve essere di un'altra persona e senza autorizzazione dimostrata. I veicoli aziendali sono esclusi, salvo certezza assoluta motivata in gioco.",
  "Resistenza (337): violenza o minaccia mentre il pubblico ufficiale compie l'atto, oppure fuga concretamente pericolosa per gli altri. La semplice fuga o il mancato arresto all'ALT non bastano: è l'art. 192 del Codice della Strada. Un incidente, da solo, non dimostra la resistenza.",
  "Le condotte di guida sono del conducente: non si attribuiscono al passeggero.",
  "Violenza o minaccia (336): avviene prima dell'atto, per costringere il pubblico ufficiale a farlo o a ometterlo. La 337 avviene durante l'atto.",
  "Tentato omicidio a pubblico ufficiale e resistenza concorrono se ci sono gli elementi di entrambi. Il tentato omicidio assorbe le lesioni della stessa condotta.",
  "Il sequestro dell'ostaggio usato per la rapina è assorbito dalla rapina; un sequestro autonomo no.",
  "Art. 707: servono precedenti penali pertinenti e il possesso ingiustificato di grimaldelli o chiavi alterate.",
  "Art. 699: armi, munizioni, coltelli, machete e lame fuori casa senza porto d'armi. La mazza non richiede il porto d'armi. Art. 697: armi nel proprio immobile. Art. 28 TULPS: armi da guerra ed equipaggiamenti militari.",
  "Dal solo sequestro di un'arma non si deduce che manchi il porto d'armi.",
  "Art. 5 L. 152/1975: volto coperto in luogo pubblico o aperto al pubblico. Non è automatico in un luogo privato.",
  "Oltraggio (341 bis): luogo pubblico o aperto al pubblico, presenza di più di due persone e un'offesa effettiva all'onore.",
  "Falsa qualifica: la dichiarazione falsa a un pubblico ufficiale è l'art. 495, usare titoli non propri è il 498, esercitare davvero una professione senza abilitazione è il 348. Dire soltanto di essere avvocato non è il 348.",
];

export const NORME = { versione: 1, aggiornata: "2026-12-31", reati: REATI, cds: CDS, regole: REGOLE, direttive: DIRETTIVE, fonti: FONTI };

// Testi della guida introduttiva. "who": chi può usare la sezione
// (all = tutti, manager = dirigenza, owner = responsabile, access = chi è
// ha il ruolo Discord previsto o è abilitato dal responsabile). Le voci "manager" elencano ciò che può fare
// in più la dirigenza (da Vice Questore Aggiunto in su).
export const GUIDE_SECTIONS = [
  {
    view: "posta",
    icon: "Mail",
    title: "Posta Interna",
    who: "all",
    intro: "I messaggi tra il personale. Si apre dalla busta nella barra delle azioni.",
    all: [
      "Leggi i messaggi ricevuti e quelli che hai inviato, con la ricerca.",
      "Scrivi a uno o più agenti con grassetto, corsivo, sottolineato ed elenchi (c'è l'anteprima).",
      "Rispondi, rispondi a tutti, inoltra o elimina un messaggio dalla tua casella.",
      "Qui arrivano anche i messaggi automatici: esiti di permessi e rapporti, convocazioni, certificazioni, encomi.",
    ],
    manager: ["Invia una circolare a tutto il personale in un solo messaggio."],
  },
  {
    view: "permessi",
    icon: "ClipboardList",
    title: "Richieste Permesso",
    who: "all",
    intro: "Ferie, permessi brevi, malattia e congedi.",
    all: [
      "Invia una richiesta con tipo, date e motivazione.",
      "Segui lo stato: in attesa, approvata, respinta. Puoi annullarla finché è in attesa.",
      "Vedi chi è assente oggi.",
    ],
    manager: ["Approva o respingi le richieste con una nota: l'agente riceve l'esito in Posta Interna."],
  },
  {
    view: "turni",
    icon: "CalendarDays",
    title: "Turni di Servizio",
    who: "all",
    intro: "Il calendario settimanale dei turni.",
    all: [
      "Sfoglia le settimane e prenota un posto libero, o annulla la prenotazione.",
      "In alto trovi il tuo prossimo turno e quanti ne hai questa settimana.",
      "Chi è in permesso quel giorno appare barrato.",
    ],
    manager: ["Crea, modifica e annulla i turni, scegli i posti disponibili, togli un prenotato."],
  },
  {
    view: "rapporti",
    icon: "ClipboardCheck",
    title: "Revisione Rapporti",
    who: "all",
    intro: "Rapporti di servizio e verbali, con revisione della dirigenza.",
    all: [
      "Scrivi un rapporto o un verbale, indica luogo, data e agenti coinvolti.",
      "Se viene rimandato “da correggere”, lo correggi e lo invii di nuovo.",
      "Stampalo o salvalo in PDF.",
    ],
    manager: ["Approva, respingi o rimanda indietro i rapporti con una nota per l'autore."],
  },
  {
    view: "udienze",
    icon: "CalendarClock",
    title: "Udienze",
    who: "all",
    intro: "Calendario delle udienze e convocazioni come testi.",
    all: [
      "Vedi le udienze in programma e quelle concluse.",
      "Se sei convocato ricevi un messaggio: conferma la presenza da qui.",
    ],
    manager: ["Fissa le udienze, convoca gli agenti, registra l'esito o annullale."],
  },
  {
    view: "formazione",
    icon: "GraduationCap",
    title: "Formazione",
    who: "all",
    intro: "Corsi, iscrizioni e certificazioni.",
    all: [
      "Iscriviti ai corsi con iscrizioni aperte e leggi il programma.",
      "Le certificazioni ottenute compaiono nella scheda Certificazioni e nel tuo fascicolo.",
    ],
    manager: ["Pubblica corsi, chiudi le iscrizioni e certifica chi ha superato il corso (anche l'istruttore)."],
  },
  {
    view: "fascicolo",
    icon: "FolderOpen",
    title: "Fascicolo Operatore",
    who: "all",
    intro: "Il tuo stato di servizio in una pagina.",
    all: [
      "Turni svolti, rapporti, udienze, certificazioni, permessi, equipaggiamento ricevuto e promozioni.",
      "Encomi, richiami e note di servizio che ti riguardano.",
      "Stampalo o salvalo in PDF.",
    ],
    manager: ["Apri il fascicolo di qualsiasi agente e registra encomi, richiami o note (anche revocarli)."],
  },
  {
    view: "gerarchia",
    icon: "Network",
    title: "Gerarchia",
    who: "all",
    intro: "L'organico ordinato per grado, dal Dirigente Generale all'Allievo Agente.",
    all: ["Cerca un agente, filtra per fascia, vedi chi è online e i gradi vacanti."],
    manager: [],
  },
  {
    view: "regolamento",
    icon: "BookOpenCheck",
    title: "Regolamento",
    who: "all",
    intro: "Regolamento Generale, Corpo Addetti, Corpo Funzionari e gli altri regolamenti.",
    all: [
      "Scegli il regolamento, apri e chiudi le sezioni, cerca tra gli articoli.",
      "Stampa o salva in PDF il regolamento completo con l'intestazione.",
    ],
    manager: ["Scrivi e modifica articoli e sezioni, crea nuovi regolamenti."],
  },
  {
    view: "investigativa",
    icon: "Search",
    title: "Investigativa",
    who: "access",
    intro: "Fascicoli d'indagine. Accesso solo per chi ha il ruolo Squadra Mobile su Discord.",
    all: ["Apri fascicoli su persone, organizzazioni, veicoli o eventi e tieni il diario investigativo."],
    manager: [],
  },
  {
    view: "hr",
    icon: "Briefcase",
    title: "Risorse Umane",
    who: "access",
    intro: "Rilascio dell'equipaggiamento con invio automatico su Discord. Accesso per chi ha il ruolo Addetto o Funzionario, o è abilitato dal responsabile.",
    all: [
      "Compila la consegna con l'anteprima del messaggio Discord e inviala.",
      "Scegli la categoria giusta: Ordinanza (primo equipaggiamento di un Allievo), Supplementare, Perso (multa di €10.000 più il prezzo) o Ritirato (con il numero dell'armadietto di deposito).",
      "Hai sbagliato? Puoi correggere la tua consegna una sola volta entro 15 minuti: il messaggio su Discord si aggiorna da solo.",
      "Solo il responsabile può eliminare una consegna: sparisce dal registro e anche da Discord.",
    ],
    manager: [],
  },
  {
    view: "promozioni",
    icon: "TrendingUp",
    title: "Promozioni",
    who: "manager",
    intro: "Il Vaglio Promozioni letto dal foglio PDS - Gestione Personale.",
    all: [
      "Vedi grado, ultima promozione, giorni passati e valutazioni in ordine di grado.",
      "Con “Attiva Funzione” accesa spunti Prima, Seconda, Terza e Quarta: la modifica va subito sul foglio.",
    ],
    manager: [],
  },
  {
    view: "statistiche",
    icon: "BarChart3",
    title: "Statistiche",
    who: "manager",
    intro: "Andamento di rapporti, turni e attività del personale.",
    all: ["Indicatori, grafici per settimana e agenti più attivi, anche in tabella."],
    manager: [],
  },
  {
    view: "registro",
    icon: "History",
    title: "Registro Attività",
    who: "owner",
    intro: "Chi ha fatto cosa nella dashboard. Visibile solo al responsabile, dal menu dell'avatar.",
    all: ["Approvazioni, accessi, modifiche e impostazioni, giorno per giorno."],
    manager: [],
  },
];

export const GUIDE_TIPS = [
  { icon: "Search", title: "Ricerca rapida", text: "Premi Ctrl+K (o la lente) per trovare sezioni, agenti, articoli, rapporti e messaggi." },
  { icon: "Bell", title: "Notifiche", text: "La campanella raccoglie messaggi e novità degli ultimi 30 giorni: toccane una per aprirla." },
  { icon: "RefreshCw", title: "Aggiorna", text: "Il pulsante con le frecce rilegge grado e ruoli Discord senza rifare l'accesso." },
  { icon: "Smartphone", title: "Da telefono", text: "Le azioni sono nella barra in basso; profilo ed “Esci” nel menu del tuo avatar." },
];

export const GUIDE_FAQ = [
  {
    q: "Perché una sezione è bloccata?",
    a: "Alcune sezioni sono riservate: Promozioni e Statistiche alla dirigenza (da Vice Questore Aggiunto in su), Investigativa a chi ha il ruolo Squadra Mobile, Risorse Umane a chi ha il ruolo Addetto o Funzionario (o è abilitato dal responsabile). Se hai appena ricevuto il ruolo su Discord premi “Aggiorna”.",
  },
  {
    q: "Il mio grado o i miei ruoli non sono aggiornati.",
    a: "Premi “Aggiorna” nella barra delle azioni. Il grado arriva dal foglio del personale: se lì non è ancora cambiato, chiedi a chi lo gestisce.",
  },
  {
    q: "Come cambio la foto in-game?",
    a: "La foto la carica la dirigenza, dal menu dell'avatar › Foto agenti in-game.",
  },
  {
    q: "Chi può leggere i miei messaggi?",
    a: "Nella dashboard solo mittente e destinatari. Eliminare un messaggio lo toglie solo dalla tua casella.",
  },
  {
    q: "Posso usarla dal telefono come un'app?",
    a: "Sì: dal menu del browser scegli “Aggiungi a schermata Home” e avrai l'icona della dashboard.",
  },
  {
    q: "Come esco?",
    a: "Menu del tuo avatar (in alto a destra, o in basso da telefono) › Esci.",
  },
];

// Passi del tour di benvenuto al primo accesso.
export const TOUR_STEPS = [
  {
    icon: "Shield",
    title: "Benvenuto nella Dashboard Operativa",
    text: "Qui trovi tutto il lavoro della Polizia di Stato di IPRP XI: posta, turni, permessi, rapporti, udienze, formazione e regolamenti. Bastano due minuti per orientarti.",
  },
  {
    icon: "LayoutGrid",
    title: "I servizi",
    text: "Dalla home apri ogni sezione con le card dei servizi. Quelle con il lucchetto sono riservate al tuo grado o al tuo ruolo su Discord.",
  },
  {
    icon: "Bell",
    title: "La barra delle azioni",
    text: "Agenti online, ricerca, posta, notifiche, aggiorna e il tuo profilo. Da computer è in alto a destra, da telefono è in basso.",
  },
  {
    icon: "Mail",
    title: "Posta e messaggi automatici",
    text: "Esiti di permessi e rapporti, convocazioni in udienza e certificazioni ti arrivano in Posta Interna, con l'avviso sulla busta.",
  },
  {
    icon: "Search",
    title: "Trova tutto al volo",
    text: "Premi Ctrl+K o la lente per cercare sezioni, agenti, articoli e messaggi. Il tuo stato di servizio è nel Fascicolo Operatore.",
  },
];

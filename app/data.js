export const categories = [
  { key: "reparti", label: "Reparti specializzati" },
  { key: "giudiziario", label: "Ambito giudiziario" },
  { key: "personale", label: "Personale e servizio" },
];

export const services = [
  {
    category: "reparti",
    icon: "ClipboardCheck",
    title: "Revisione Rapporti",
    desc: "Verifica rapporti di reparto",
    view: "rapporti",
  },
  {
    category: "reparti",
    icon: "Search",
    title: "Investigativa",
    desc: "Ricerca cittadini e dossier",
    view: "investigativa",
  },
  {
    category: "giudiziario",
    icon: "FolderOpen",
    title: "Fascicolo Operatore",
    desc: "Fascicolo personale di servizio dell'operatore",
    view: "fascicolo",
  },
  {
    category: "giudiziario",
    icon: "CalendarClock",
    title: "Udienze",
    desc: "Calendario udienze",
    view: "udienze",
  },
  {
    category: "personale",
    icon: "Network",
    title: "Gerarchia",
    desc: "Organico completo diviso per grado",
    view: "gerarchia",
  },
  {
    category: "personale",
    icon: "Briefcase",
    title: "Risorse Umane",
    desc: "Rilascio equipaggiamento e personale",
    view: "hr",
  },
  {
    category: "personale",
    icon: "CalendarDays",
    title: "Turni di Servizio",
    desc: "Pianifica e consulta i turni",
    view: "turni",
  },
  {
    category: "personale",
    icon: "ClipboardList",
    title: "Richieste Permesso",
    desc: "Ferie e permessi",
    view: "permessi",
  },
  {
    category: "personale",
    icon: "GraduationCap",
    title: "Formazione",
    desc: "Corsi e certificazioni",
    view: "formazione",
  },
  {
    category: "personale",
    icon: "BookOpenCheck",
    title: "Regolamento",
    desc: "Consulta il regolamento interno",
    view: "regolamento",
  },
];

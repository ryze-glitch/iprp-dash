import HierarchyView from "../HierarchyView";
import HrView from "../hr/HrView";
import MailView from "./mail/MailView";
import LeaveView from "./leave/LeaveView";
import ShiftsView from "./shifts/ShiftsView";
import ReportsView from "./reports/ReportsView";
import HearingsView from "./hearings/HearingsView";
import TrainingView from "./training/TrainingView";
import OperatorFile from "./file/OperatorFile";
import InvestigationsView from "./investigations/InvestigationsView";
import RulesView from "./rules/RulesView";
import PromotionsView from "./promotions/PromotionsView";
import AuditView from "./audit/AuditView";
import StatsView from "./stats/StatsView";
import GuideView from "./guide/GuideView";
import AssistenteRapporti from "./assistente/AssistenteRapporti";
import InstallaApp from "./app/InstallaApp";
import AiView from "./ai/AiView";
import PraticheView from "./pratiche/PraticheView";
import RichiesteView from "./richieste/RichiesteView";
import ArrestiView from "./arresti/ArrestiView";
import ScuolaView from "./scuola/ScuolaView";
import PrenotazioniView from "./prenotazioni/PrenotazioniView";

// Intestazione e contenuto di ogni sezione aperta dalla dashboard.
// title: [parte normale, parte in accento]
export const SECTIONS = {
  gerarchia: {
    title: ["", "Gerarchia"],
    sub: "L'organico della Polizia di Stato ordinato per grado, dal Dirigente Generale all'Allievo Agente.",
    Component: HierarchyView,
  },
  richieste: {
    title: ["Richieste", "Gerarchia"],
    sub: "Inserimenti, aggiornamenti di qualifica e cambi di giorno libero: approva o respingi, Discord si aggiorna da solo.",
    Component: RichiesteView,
  },
  prenotazioni: {
    title: ["Prenotazioni", "Questura"],
    sub: "Colloqui, licenze armi, denunce e URP prenotati dai cittadini: conferma o rifiuta, Discord si aggiorna da solo.",
    Component: PrenotazioniView,
  },
  arresti: {
    title: ["Verbali", "d'Arresto"],
    sub: "Carica gli screenshot dei verbali: reati, pene, tempi, firme e sequestri vengono controllati con le norme di IPRP.",
    Component: ArrestiView,
  },
  hr: {
    title: ["Risorse", "Umane"],
    sub: "Rilascio equipaggiamento agli agenti, con invio automatico su Discord.",
    Component: HrView,
  },
  posta: {
    title: ["Posta", "Interna"],
    sub: "Messaggi tra il personale e circolari della dirigenza.",
    Component: MailView,
  },
  permessi: {
    title: ["Richieste", "Permesso"],
    sub: "Ferie e permessi: invia la richiesta e ricevi l'esito nella Posta Interna.",
    Component: LeaveView,
  },
  scuola: {
    title: ["Scuola", "Allievi"],
    sub: "Esercitati a compilare il modulo arresti su casi inventati: la correzione è immediata e non viene inviato nulla.",
    Component: ScuolaView,
  },
  turni: {
    title: ["Turni di", "Servizio"],
    sub: "Il calendario settimanale dei turni: prenota il tuo posto.",
    Component: ShiftsView,
  },
  rapporti: {
    title: ["Rapporto di", "Servizio"],
    sub: "Rapporti e verbali di servizio: scrivili, inviali in revisione e seguine l'esito.",
    Component: ReportsView,
  },
  assistente: {
    title: ["Assistente", "Rapporti"],
    sub: "Compila il rapporto di servizio evento per evento, con frasi rapide per ogni reparto.",
    Component: AssistenteRapporti,
  },
  ai: {
    title: ["PDS", "Intelligence"],
    sub: "L'assistente AI della dashboard: Gerarchia, Regolamento, turni, rapporti e bozze di documenti.",
    Component: AiView,
  },
  app: {
    title: ["Installa", "l'app"],
    sub: "Scarica la dashboard come programma a parte, leggero e sempre aggiornato.",
    Component: InstallaApp,
  },
  pratiche: {
    title: ["Pratiche", "Sportello"],
    sub: "Denunce, porto d'armi e colloqui inviati dai cittadini: prendile in carico e aggiornane lo stato.",
    Component: PraticheView,
  },
  udienze: {
    title: ["", "Udienze"],
    sub: "Calendario delle udienze e convocazioni degli agenti come testi.",
    Component: HearingsView,
  },
  formazione: {
    title: ["", "Formazione"],
    sub: "Corsi, iscrizioni e certificazioni del personale.",
    Component: TrainingView,
  },

  fascicolo: {
    title: ["Fascicolo", "Operatore"],
    sub: "Stato di servizio: turni, rapporti, udienze, certificazioni, permessi e note.",
    Component: OperatorFile,
  },
  investigativa: {
    title: ["", "Investigativa"],
    sub: "Fascicoli d'indagine con diario investigativo. Accesso riservato.",
    Component: InvestigationsView,
  },
  regolamento: {
    title: ["", "Regolamento"],
    sub: "I regolamenti della Polizia di Stato, sezione per sezione e articolo per articolo.",
    Component: RulesView,
  },
  promozioni: {
    title: ["", "Promozioni"],
    sub: "Vaglio Promozioni dal foglio PDS - Gestione Personale, con le valutazioni da spuntare.",
    Component: PromotionsView,
  },
  registro: {
    title: ["Registro", "Attività"],
    sub: "Chi ha fatto cosa nella dashboard: approvazioni, accessi, modifiche.",
    Component: AuditView,
  },
  statistiche: {
    title: ["", "Statistiche"],
    sub: "Andamento di rapporti, turni e attività del personale.",
    Component: StatsView,
  },
  guida: {
    title: ["Guida alla", "Dashboard"],
    sub: "Come funziona ogni sezione, cosa puoi fare e le domande frequenti.",
    Component: GuideView,
  },
};

import HierarchyView from "../HierarchyView";
import HrView from "../hr/HrView";
import MailView from "./mail/MailView";
import LeaveView from "./leave/LeaveView";
import ShiftsView from "./shifts/ShiftsView";

// Intestazione e contenuto di ogni sezione aperta dalla dashboard.
// title: [parte normale, parte in accento]
export const SECTIONS = {
  gerarchia: {
    title: ["", "Gerarchia"],
    sub: "L'organico della Polizia di Stato ordinato per grado, dal Dirigente Generale all'Allievo Agente.",
    Component: HierarchyView,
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
  turni: {
    title: ["Turni di", "Servizio"],
    sub: "Il calendario settimanale dei turni: prenota il tuo posto.",
    Component: ShiftsView,
  },
};

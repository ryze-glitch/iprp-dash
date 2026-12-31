import { addDoc, collection, serverTimestamp } from "@/lib/db";
import { db } from "./firebaseClient";

// Registro attività (visibile al responsabile): chi ha fatto cosa e quando.
// area: sezione di provenienza; view/param: dove porta il clic.
export const AUDIT_AREAS = {
  accessi: "Accessi",
  permessi: "Permessi",
  rapporti: "Rapporti",
  turni: "Turni",
  udienze: "Udienze",
  formazione: "Formazione",
  fascicolo: "Fascicolo",
  investigativa: "Investigativa",
  regolamento: "Regolamento",
  posta: "Posta",
  promozioni: "Promozioni",
  gerarchia: "Gerarchia",
  prenotazioni: "Prenotazioni",
  arresti: "Verbali d'arresto",
  equipaggiamento: "Equipaggiamento",
  sportello: "Sportello",
  impostazioni: "Impostazioni",
};

export function logAction(profile, area, action, { detail = "", view = "", param = "" } = {}) {
  return addDoc(collection(db, "auditLog"), {
    area,
    action: action.slice(0, 120),
    detail: detail.slice(0, 300),
    view,
    param: param || "",
    by: profile.discordId,
    byNome: profile.nome,
    at: serverTimestamp(),
  }).catch(() => {});
}

import { HR_OWNER_ID } from "./hr";
import { canManagePhotos } from "./ranks";

// Chi gestisce le sezioni (approva, crea turni, udienze, corsi, articoli):
// il responsabile e chi ha grado da Vice Questore Aggiunto in su.
// Tenere allineato con isManager() in firestore.rules.
export function isManager(profile) {
  return profile?.discordId === HR_OWNER_ID || canManagePhotos(profile?.qualifica);
}

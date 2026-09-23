// Gradi da Vice Questore Aggiunto in su. Tenere allineato con la funzione
// isHighRank() in firestore.rules.
const HIGH_RANK = /questore|dirigente|prefetto|capo della polizia/i;

export function canManagePhotos(qualifica) {
  return HIGH_RANK.test(qualifica || "");
}

// Una tantum: segna come eliminati (deleted: true) i turni di servizio il cui
// messaggio Discord ha uno degli id indicati, come fa il pulsante "Elimina".
// Uso: MESSAGE_IDS=id1,id2 node scripts/remove-shifts.js
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

const OWNER = "1387684968536477756";

async function main() {
  const ids = String(process.env.MESSAGE_IDS || "").split(",").map((s) => s.trim()).filter((s) => /^\d{5,25}$/.test(s));
  if (!ids.length) throw new Error("Nessun id valido in MESSAGE_IDS");
  initializeApp({ credential: applicationDefault() });
  const db = getFirestore();
  for (const id of ids) {
    const snap = await db.collection("staffShifts").where("messageId", "==", id).get();
    if (snap.empty) {
      console.log(`${id}: nessun turno trovato`);
      continue;
    }
    for (const d of snap.docs) {
      const s = d.data();
      if (s.deleted) {
        console.log(`${id}: turno ${d.id} già eliminato`);
        continue;
      }
      await d.ref.update({ deleted: true, deletedBy: OWNER, deletedAt: FieldValue.serverTimestamp() });
      console.log(`${id}: eliminato turno ${d.id} (${s.nome}, ${s.date} ${s.start}-${s.end})`);
    }
  }
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});

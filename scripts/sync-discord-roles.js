// Legge tutti i ruoli del server IPRP tramite il bot Discord e li salva in
// Firestore (meta/discordRoles) con nome, colore, posizione e icona/emoji.
// Il login utente (OAuth implicit grant) restituisce solo gli ID dei ruoli:
// questo è ciò che permette alla dashboard di mostrarli come su Discord.
//
// Uso:
//   GOOGLE_APPLICATION_CREDENTIALS=/percorso/service-account.json \
//   DISCORD_BOT_TOKEN=xxxx \
//   node scripts/sync-discord-roles.js

const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

// Stesso valore di GUILD_ID in lib/discordRoles.js.
const GUILD_ID = "960929150808506368";

async function main() {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) {
    // Facoltativo: i ruoli noti sono già in lib/discordRoles.js. Il bot serve
    // solo per quelli non ancora in lista; senza token non è un errore.
    console.log("DISCORD_BOT_TOKEN non impostato: nulla da sincronizzare.");
    return;
  }

  const res = await fetch(`https://discord.com/api/v10/guilds/${GUILD_ID}/roles`, {
    headers: { Authorization: `Bot ${token}` },
  });
  if (!res.ok) {
    throw new Error(
      `Discord API error ${res.status}: ${await res.text()}\n` +
        "Il bot deve essere nel server IPRP e il token deve essere valido."
    );
  }
  const list = await res.json();

  const roles = {};
  for (const r of list) {
    if (r.id === GUILD_ID) continue; // @everyone
    roles[r.id] = {
      name: r.name,
      color: r.color || 0,
      position: r.position,
      icon: r.icon || null,
      emoji: r.unicode_emoji || null,
    };
  }

  initializeApp({ credential: applicationDefault() });
  await getFirestore()
    .collection("meta")
    .doc("discordRoles")
    .set({ roles, syncedAt: FieldValue.serverTimestamp() });

  console.log(`Sincronizzati ${Object.keys(roles).length} ruoli in meta/discordRoles.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

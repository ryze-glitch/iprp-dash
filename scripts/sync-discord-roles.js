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

// Accesso per ruolo: tenere allineato con ROLE_ACCESS / ROLE_STAFF in lib/hr.js.
const ADDETTO = "992000985381740544";
const FUNZIONARIO = "1063132285752332338";
const SQUADRA_MOBILE = "991436648606879754";
const ACCESS = { hrAccess: [ADDETTO], invAccess: [SQUADRA_MOBILE] };
const STAFF = [ADDETTO, FUNZIONARIO];

// Tutti i membri del server, a pagine da 1000. Serve l'intento
// privilegiato "Server Members Intent" attivo nel portale sviluppatori.
async function fetchMembers(token) {
  const all = [];
  let after = "0";
  for (;;) {
    const res = await fetch(`https://discord.com/api/v10/guilds/${GUILD_ID}/members?limit=1000&after=${after}`, {
      headers: { Authorization: `Bot ${token}` },
    });
    if (!res.ok) {
      throw new Error(
        `Elenco membri non disponibile (${res.status}): ${await res.text()}\n` +
          "Nel portale sviluppatori Discord attiva 'Server Members Intent' per il bot."
      );
    }
    const page = await res.json();
    all.push(...page);
    if (page.length < 1000) return all;
    after = page[page.length - 1].user.id;
  }
}

// Chi ha i ruoli che danno accesso: elenco in meta/roleMembers e documenti
// di accesso automatico accesi/spenti di conseguenza (le abilitazioni date a
// mano dal responsabile non si toccano).
async function syncRoleAccess(db, token) {
  const members = await fetchMembers(token);
  const has = (m, roles) => roles.some((r) => (m.roles || []).includes(r));
  const holders = {};
  for (const [col, roles] of Object.entries(ACCESS)) holders[col] = members.filter((m) => has(m, roles)).map((m) => m.user.id);
  holders.staff = members.filter((m) => has(m, STAFF)).map((m) => m.user.id);

  await db.collection("meta").doc("roleMembers").set({ ...holders, syncedAt: FieldValue.serverTimestamp() });

  const roster = new Map();
  (await db.collection("roster").get()).forEach((d) => roster.set(d.id, d.data()));
  let on = 0;
  let off = 0;
  for (const col of Object.keys(ACCESS)) {
    const want = new Set(holders[col].filter((id) => roster.has(id) && !roster.get(id).disabled));
    const snap = await db.collection(col).get();
    const current = new Map();
    snap.forEach((d) => current.set(d.id, d.data()));
    const batch = db.batch();
    for (const id of want) {
      const d = current.get(id);
      if (d && d.active && (d.auto || col === "hrAccess")) continue;
      const r = roster.get(id);
      batch.set(db.collection(col).doc(id), {
        nome: r.nome || "",
        matricola: r.matricola || "",
        qualifica: r.qualifica || "",
        active: true,
        auto: true,
        updatedBy: "bot",
        updatedAt: FieldValue.serverTimestamp(),
      });
      on++;
    }
    for (const [id, d] of current) {
      if (d.auto && d.active && !want.has(id)) {
        batch.set(db.collection(col).doc(id), { ...d, active: false, updatedBy: "bot", updatedAt: FieldValue.serverTimestamp() });
        off++;
      }
    }
    await batch.commit();
  }
  console.log(`Accessi per ruolo: ${on} attivati, ${off} tolti. Membri letti: ${members.length}.`);
}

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
  const db = getFirestore();
  await db.collection("meta").doc("discordRoles").set({ roles, syncedAt: FieldValue.serverTimestamp() });
  console.log(`Sincronizzati ${Object.keys(roles).length} ruoli in meta/discordRoles.`);

  await syncRoleAccess(db, token);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

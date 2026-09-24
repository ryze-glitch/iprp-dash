import { addDoc, collection, doc, getDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./firebaseClient";
import { EMBED_COLOR } from "./hr";

// Avvisi del centro notifiche. "to" contiene ID Discord oppure un gruppo:
// "*" (tutti), "managers" (dirigenza), "owner" (responsabile).
// Tenere allineato con la regola /notifications in firestore.rules.
export const NOTIFY_KINDS = {
  turno: "Nuovi turni di servizio",
  corso: "Nuovi corsi di formazione",
  udienza: "Udienze fissate",
  regolamento: "Modifiche al regolamento",
  circolare: "Circolari della dirigenza",
  promozione: "Promozioni approvate",
  permesso: "Richieste di permesso da valutare",
  rapporto: "Rapporti da revisionare",
  proposta: "Proposte di promozione",
};

// Solo questi finiscono anche sul canale Discord (gli altri sono interni).
export const DISCORD_KINDS = ["turno", "corso", "udienza", "regolamento", "circolare", "promozione"];

export const DASH_URL = "https://dash-pds.web.app/";

async function postDiscord(kind, { title, text, hash }) {
  try {
    const snap = await getDoc(doc(db, "notifyConfig", "main"));
    const cfg = snap.exists() ? snap.data() : {};
    if (!cfg.webhook || cfg.events?.[kind] === false) return;
    await fetch(cfg.webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            author: { name: "Polizia di Stato - IPRP", icon_url: `${DASH_URL}assets/stemma-polizia.png` },
            title: title.slice(0, 250),
            description: (text || "").slice(0, 3900) || undefined,
            url: hash ? `${DASH_URL}#${hash}` : DASH_URL,
            color: EMBED_COLOR,
            footer: { text: NOTIFY_KINDS[kind] || "Dashboard operativa" },
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });
  } catch {
    // Discord non raggiungibile: l'avviso in dashboard resta comunque
  }
}

// Avviso in dashboard (+ Discord se previsto). Mai bloccante.
export function publish(profile, { kind, title, text = "", to = ["*"], view = "", param = "", hash = "", discord = true }) {
  const jobs = [];
  if (to.length) {
    jobs.push(
      addDoc(collection(db, "notifications"), {
        to: [...new Set(to)].slice(0, 300),
        kind,
        title: title.slice(0, 150),
        text: text.slice(0, 500),
        view,
        param: param || "",
        by: profile.discordId,
        byNome: profile.nome,
        createdAt: serverTimestamp(),
      }).catch(() => {})
    );
  }
  if (discord && DISCORD_KINDS.includes(kind)) jobs.push(postDiscord(kind, { title, text, hash }));
  return Promise.all(jobs);
}

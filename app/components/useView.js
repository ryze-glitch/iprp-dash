"use client";

import { BASE } from "@/lib/base";
import { useEffect, useState } from "react";
import { isComingSoon } from "@/lib/features";

// Sezione aperta, condivisa tra barra in alto, card dei servizi e dashboard.
// Vive nel percorso dell'indirizzo (/sezione o /sezione/parametro) così un
// refresh resta nella stessa sezione. I vecchi link con # si convertono da soli.
export const VIEW_HASH = {
  gerarchia: "gerarchia",
  richieste: "richieste-gerarchia",
  prenotazioni: "prenotazioni-questura",
  arresti: "verbali-arresto",
  scuola: "scuola-allievi",
  hr: "risorse-umane",
  posta: "posta-interna",
  permessi: "richieste-permesso",
  turni: "turni-di-servizio",
  rapporti: "rapporti",
  assistente: "assistente-rapporti",
  ai: "assistente-ai",
  app: "installa-app",
  pratiche: "pratiche",
  udienze: "udienze",
  formazione: "formazione",
  fascicolo: "fascicolo-operatore",
  investigativa: "investigativa",
  regolamento: "regolamento",
  promozioni: "promozioni",
  registro: "registro-attivita",
  statistiche: "statistiche",
  guida: "guida",
};
const EVENT = "iprp:view";

// vecchi indirizzi: /revisione-rapporti è diventato /rapporti
const VECCHI = { "revisione-rapporti": "rapporti" };

// indirizzo senza la cartella della dashboard (/area)
function percorso() {
  const p = window.location.pathname;
  return BASE && (p === BASE || p.startsWith(`${BASE}/`)) ? p.slice(BASE.length) : p;
}

function parsePath(path) {
  const [chiave, ...rest] = path.replace(/^[#/]+/, "").split("/");
  const key = VECCHI[chiave] || chiave;
  const param = rest.length ? rest.map(decodeURIComponent).join("/") : null;
  const view = Object.keys(VIEW_HASH).find((v) => VIEW_HASH[v] === key);
  return view && !isComingSoon(view) ? { view, param } : { view: "home", param: null };
}

// Vecchi link "#sezione": li porta al percorso pulito. Il ritorno da Discord
// (#access_token=…) non si tocca.
function migrateHash() {
  const hash = window.location.hash;
  if (!hash || hash.includes("access_token=") || hash.includes("error=")) return;
  const next = parsePath(hash);
  if (next.view === "home") return;
  window.history.replaceState(null, "", viewPath(next.view, next.param));
}

function viewPath(view, param) {
  return `${BASE}/${VIEW_HASH[view]}${param ? `/${String(param).split("/").map(encodeURIComponent).join("/")}` : ""}`;
}

export function openView(next, param) {
  if (isComingSoon(next)) return;
  window.history.pushState(null, "", next === "home" ? `${BASE}/` : viewPath(next, param));
  window.dispatchEvent(new Event(EVENT));
}

export function useRoute() {
  const [route, setRoute] = useState({ view: "home", param: null });

  useEffect(() => {
    const read = () =>
      setRoute((prev) => {
        migrateHash();
        const next = parsePath(percorso());
        const vecchio = percorso().replace(/^\/+/, "").split("/")[0];
        if (VECCHI[vecchio] && next.view !== "home") window.history.replaceState(null, "", viewPath(next.view, next.param));
        return prev.view === next.view && prev.param === next.param ? prev : next;
      });
    read();
    window.addEventListener("hashchange", read);
    window.addEventListener("popstate", read);
    window.addEventListener(EVENT, read);
    return () => {
      window.removeEventListener("hashchange", read);
      window.removeEventListener("popstate", read);
      window.removeEventListener(EVENT, read);
    };
  }, []);

  return route;
}

export function useView() {
  return useRoute().view;
}

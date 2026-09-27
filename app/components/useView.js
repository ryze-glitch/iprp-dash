"use client";

import { useEffect, useState } from "react";

// Sezione aperta, condivisa tra barra in alto, card dei servizi e dashboard.
// Vive nell'hash dell'indirizzo (#sezione o #sezione/parametro) così un
// refresh resta nella stessa sezione.
export const VIEW_HASH = {
  gerarchia: "gerarchia",
  hr: "risorse-umane",
  posta: "posta-interna",
  permessi: "richieste-permesso",
  turni: "turni-di-servizio",
  rapporti: "revisione-rapporti",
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

function parseHash(hash) {
  const [key, ...rest] = hash.replace(/^#/, "").split("/");
  const param = rest.length ? rest.map(decodeURIComponent).join("/") : null;
  const view = Object.keys(VIEW_HASH).find((v) => VIEW_HASH[v] === key);
  return view ? { view, param } : { view: "home", param: null };
}

export function openView(next, param) {
  const url =
    next === "home"
      ? window.location.pathname
      : `#${VIEW_HASH[next]}${param ? `/${String(param).split("/").map(encodeURIComponent).join("/")}` : ""}`;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(EVENT));
}

export function useRoute() {
  const [route, setRoute] = useState({ view: "home", param: null });

  useEffect(() => {
    const read = () =>
      setRoute((prev) => {
        const next = parseHash(window.location.hash);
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

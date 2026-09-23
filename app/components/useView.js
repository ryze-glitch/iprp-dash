"use client";

import { useEffect, useState } from "react";

// Sezione aperta, condivisa tra la navbar della sidebar e la dashboard.
// Vive nell'hash dell'indirizzo così un refresh resta nella stessa sezione.
export const VIEW_HASH = { hr: "risorse-umane", gerarchia: "gerarchia" };
const EVENT = "iprp:view";

function viewFromHash(hash) {
  const key = hash.replace(/^#/, "");
  return Object.keys(VIEW_HASH).find((v) => VIEW_HASH[v] === key) || "home";
}

export function openView(next) {
  const url = next === "home" ? window.location.pathname : `#${VIEW_HASH[next]}`;
  window.history.pushState(null, "", url);
  window.dispatchEvent(new Event(EVENT));
}

export function useView() {
  const [view, setView] = useState("home");

  useEffect(() => {
    const read = () => setView(viewFromHash(window.location.hash));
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

  return view;
}

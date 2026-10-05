"use client";

import { useCallback, useEffect, useState } from "react";

// Tema chiaro/scuro della dashboard. La scelta resta nel browser; senza
// scelta si segue il tema del sistema. Lo script in app/layout.js lo
// applica prima del primo disegno, per non far lampeggiare la pagina.
import { THEME_KEY } from "./themeBoot";

const current = () =>
  typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";

export function useTheme() {
  const [theme, setThemeState] = useState("dark");

  useEffect(() => setThemeState(current()), []);

  const setTheme = useCallback((next) => {
    const root = document.documentElement;
    if (next === "light") root.setAttribute("data-theme", "light");
    else root.removeAttribute("data-theme");
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // archiviazione bloccata: il tema vale solo per questa visita
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", next === "light" ? "#edf0f5" : "#070a0f");
    setThemeState(next);
  }, []);

  return { theme, setTheme, toggle: () => setTheme(current() === "light" ? "dark" : "light") };
}

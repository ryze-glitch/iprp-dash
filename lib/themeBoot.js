// Usato anche dal layout (componente server): niente "use client" qui.
// Applica il tema salvato prima del primo disegno della pagina.
export const THEME_KEY = "iprp_theme";

export const themeBootScript = `try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";if(t==="light")document.documentElement.setAttribute("data-theme","light")}catch(e){}`;

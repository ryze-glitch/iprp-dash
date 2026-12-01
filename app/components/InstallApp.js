"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";

// "Installa la dashboard": su Chrome, Edge e simili (computer e Android) il
// browser offre l'installazione e il pulsante la avvia; su iPhone/iPad non
// esiste un pulsante, quindi si spiega il percorso da Safari. Se è già
// installata o il browser non la supporta, non mostra nulla.
export default function InstallApp({ className = "" }) {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
    setInstalled(Boolean(standalone));
    setIos(/iphone|ipad|ipod/i.test(window.navigator.userAgent) && !standalone);
    const onPrompt = (e) => {
      e.preventDefault();
      setPrompt(e);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed) return null;

  if (prompt) {
    return (
      <button
        type="button"
        className={`install-app ${className}`}
        onClick={async () => {
          prompt.prompt();
          await prompt.userChoice.catch(() => null);
          setPrompt(null);
        }}
      >
        <Download size={15} strokeWidth={2} />
        Installa la dashboard sul tuo dispositivo
      </button>
    );
  }

  if (ios) {
    return (
      <p className={`install-app install-app-hint ${className}`}>
        <Share size={14} strokeWidth={2} />
        Per installarla: tocca Condividi, poi “Aggiungi alla schermata Home”.
      </p>
    );
  }

  return null;
}

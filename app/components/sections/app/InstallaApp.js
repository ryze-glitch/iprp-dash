"use client";

import { BASE } from "@/lib/base";
import { AppWindow, Apple, Download, Feather, MonitorSmartphone, ShieldAlert, Smartphone } from "lucide-react";
import InstallApp from "../../InstallApp";

const WIN_ZIP = `${BASE}/download/Setup-Dashboard-PDS-XI-Rust.zip`;

export default function InstallaApp() {
  return (
    <div className="app-sec">
      <section className="hr-card app-hero">
        <div className="app-hero-icon">
          <AppWindow size={26} strokeWidth={1.7} />
        </div>
        <div className="app-hero-testo">
          <span className="app-tag">
            <Feather size={12} strokeWidth={2.2} /> Scritta in Rust · leggera
          </span>
          <h3>Dashboard PDS XI per Windows</h3>
          <p>Un programma a parte, con la sua icona e la sua finestra. Si installa in pochi secondi, senza browser aperto e senza account da creare.</p>
          <ul className="app-pt">
            <li>Download di circa 3 MB, installazione in un clic</li>
            <li>Usa il motore web già presente in Windows 10 e 11, quindi non porta con sé un browser intero</li>
            <li>Collegamento sul desktop e nel menu Start</li>
          </ul>
          <div className="app-azioni">
            <a className="btn-accent" href={WIN_ZIP} download>
              <Download size={15} strokeWidth={2} />
              Scarica per Windows
            </a>
            <small>Windows 10 / 11 · 64 bit</small>
          </div>
        </div>
      </section>

      <section className="hr-card app-avviso">
        <h3>
          <ShieldAlert size={16} strokeWidth={1.9} />
          Se Windows mostra un avviso
        </h3>
        <p>
          Il programma non ha ancora la firma a pagamento di uno sviluppatore, quindi Windows (SmartScreen) può dire "Il PC è stato protetto". È normale: scegli{" "}
          <b>Ulteriori informazioni</b> e poi <b>Esegui comunque</b>. Scarica il file solo da questa pagina.
        </p>
      </section>

      <div className="app-griglia">
        <section className="hr-card">
          <h3>
            <Apple size={16} strokeWidth={1.9} />
            Mac
          </h3>
          <span className="app-tag is-wait">Versione dedicata non ancora disponibile</span>
          <p>Nel frattempo puoi installare la dashboard come app direttamente dal browser: in Safari scegli <b>File → Aggiungi al Dock</b>, in Chrome o Edge il pulsante <b>Installa</b> nella barra degli indirizzi.</p>
        </section>
        <section className="hr-card">
          <h3>
            <Smartphone size={16} strokeWidth={1.9} />
            Telefono e tablet
          </h3>
          <p>Da Android usa il pulsante qui sotto. Da iPhone e iPad apri il sito in Safari, tocca <b>Condividi</b> e poi <b>Aggiungi alla schermata Home</b>.</p>
          <InstallApp className="install-app-login" />
        </section>
      </div>

      <p className="app-nota">
        <MonitorSmartphone size={13} strokeWidth={1.9} /> L&apos;app si aggiorna da sola: mostra sempre l&apos;ultima versione della dashboard.
      </p>
    </div>
  );
}

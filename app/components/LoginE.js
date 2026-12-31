"use client";

import { useEffect, useRef, useState } from "react";
import { BASE } from "@/lib/base";
import { authorizeUrl } from "@/lib/discordAuth";
import { getRememberPref, setRememberChoice } from "@/lib/rememberLogin";
import InstallApp from "./InstallApp";

// Foto del riquadro a destra, in public/assets.
const FOTO = "login-bg.webp";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Nessuna matricola attiva associata al tuo account Discord. Contatta un superiore per l'abilitazione.",
  error: "Autenticazione Discord non completata. Riprova tra qualche secondo.",
};

const SLIDES = [
  { title: "Turni e Pattuglie", desc: "Organizzazione dei turni di servizio, coordinamento delle volanti e presenza in tempo reale." },
  { title: "Rapporti di Servizio", desc: "Compilazione guidata, archivio storico, revisione dei superiori ed esiti sempre consultabili." },
  { title: "Organico e Regolamento", desc: "Gerarchia aggiornata per grado, posta interna, udienze e consultazione rapida degli articoli." },
];

const DISCORD = "M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z";

const ritardo = (ms) => ({ animationDelay: `${ms}ms` });

function Accesso({ reason }) {
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(false);
  const [help, setHelp] = useState(false);
  const message = reason && REASONS[reason];

  useEffect(() => {
    const pref = getRememberPref();
    setRemember(pref);
    setRememberChoice(pref);
    const torna = () => setLoading(false); // con «indietro» la pagina torna com'era
    window.addEventListener("pageshow", torna);
    return () => window.removeEventListener("pageshow", torna);
  }, []);

  return (
    <div>
      {message ? (
        <div role="alert" className="auth-error mt-5 rounded-lg border border-red-500/25 bg-red-500/[0.07] px-3.5 py-2.5 text-xs leading-relaxed text-red-200">
          {message}
        </div>
      ) : null}

      <div className="login-fade-up mt-7" style={ritardo(240)}>
        <a
          href={authorizeUrl()}
          onClick={() => setLoading(true)}
          className="lge-discord group flex w-full items-center justify-between rounded-lg bg-zinc-50 px-4 py-3 text-sm font-medium text-zinc-950 no-underline transition-[background-color,transform] duration-200 hover:bg-white active:scale-[0.985] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400"
        >
          <span className="flex items-center gap-2.5">
            <svg className="h-5 w-5 text-[#5865F2]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={DISCORD} />
            </svg>
            {loading ? "Accesso con Discord..." : "Continua con Discord"}
          </span>
          <svg className="h-4 w-4 text-zinc-500 transition-transform duration-200 group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
          </svg>
        </a>
      </div>

      <div className="login-fade-up mt-5" style={ritardo(300)}>
        <button
          type="button"
          role="checkbox"
          aria-checked={remember}
          onClick={() => {
            setRememberChoice(!remember);
            setRemember(!remember);
          }}
          className="group flex w-full cursor-pointer items-start gap-3 text-left"
        >
          <span
            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors duration-200 ${
              remember ? "border-zinc-50 bg-zinc-50" : "border-zinc-700 bg-zinc-900 group-hover:border-zinc-500"
            }`}
          >
            <svg className="h-3 w-3 text-zinc-950" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path data-checked={remember} className="login-check-path" d="M3.5 8.5L6.5 11.5L12.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-xs leading-relaxed text-zinc-400">
            <span className="text-zinc-200">Resta connesso per 7 giorni</span>
            <span className="block text-zinc-500">Sconsigliato su computer condivisi.</span>
          </span>
        </button>
      </div>

      <div className="login-fade-up mt-7 border-t border-white/[0.08] pt-4" style={ritardo(360)}>
        <button type="button" onClick={() => setHelp(!help)} aria-expanded={help} className="flex w-full cursor-pointer items-center justify-between text-xs text-zinc-400 transition-colors hover:text-zinc-200">
          <span>Problemi con l&apos;accesso?</span>
          <svg className={`h-3.5 w-3.5 transition-transform duration-300 ${help ? "rotate-45" : ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${help ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
          <div className="overflow-hidden">
            <p className="pt-2.5 text-xs leading-relaxed text-zinc-500">
              L&apos;accesso verifica automaticamente il tuo ruolo e la matricola sul server Discord di IPRP XI. Se sei appena entrato in servizio o hai cambiato account, contatta un superiore su Discord.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Pannello() {
  const [slide, setSlide] = useState(0);
  const [ora, setOra] = useState("--:--:--");

  useEffect(() => {
    const f = new Intl.DateTimeFormat("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    const tick = () => setOra(f.format(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const id = setTimeout(() => setSlide((n) => (n + 1) % SLIDES.length), 5000);
    return () => clearTimeout(id);
  }, [slide]);

  // la foto segue appena il mouse; il movimento sta sul contenitore, l'entrata sull'immagine
  const foto = useRef(null);
  const muovi = (e) => {
    if (!foto.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5) * -12;
    const y = ((e.clientY - r.top) / r.height - 0.5) * -12;
    foto.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  };
  const ferma = () => {
    if (foto.current) foto.current.style.transform = "";
  };

  return (
    <div onMouseMove={muovi} onMouseLeave={ferma} className="relative flex w-full flex-col justify-between overflow-hidden rounded-2xl bg-zinc-900 ring-1 ring-inset ring-white/10">
      {FOTO ? (
        <>
          <div ref={foto} className="pointer-events-none absolute inset-0 transition-transform duration-500 ease-out">
            <img src={`${BASE}/assets/${FOTO}`} alt="Volante della Polizia in un vicolo di notte" className="login-photo-settle absolute inset-0 h-full w-full object-cover brightness-[1.08] contrast-[1.04]" />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/80" />
        </>
      ) : null}

      <div className="relative z-10 p-6 text-xs">
        <span className="font-mono tabular-nums tracking-wider text-zinc-200/90">ROMA · {ora}</span>
      </div>

      <div className="relative z-10 p-7">
        <div key={slide} className="login-slide-text">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-sm font-medium text-white">{SLIDES[slide].title}</p>
            <span className="font-mono text-xs text-zinc-400">
              0{slide + 1} / 0{SLIDES.length}
            </span>
          </div>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-300">{SLIDES[slide].desc}</p>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {SLIDES.map((s, i) => (
            <button key={s.title} type="button" onClick={() => setSlide(i)} aria-label={`Mostra ${s.title}`} className="cursor-pointer rounded py-1.5 focus:outline-none focus-visible:ring-1 focus-visible:ring-white/40">
              <span className="block h-[2px] w-full overflow-hidden rounded-full bg-white/25">
                {i === slide ? <span key={slide} className="login-progress-active block h-full w-full bg-white" /> : null}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function LoginE({ reason, signingIn }) {
  return (
    <div className="lge min-h-dvh bg-[#09090b] text-zinc-50 antialiased">
      <div className="mx-auto grid min-h-dvh w-full grid-cols-1 lg:grid-cols-[minmax(460px,44%)_1fr]">
        <div className="flex flex-col justify-between px-6 py-8 sm:px-10 lg:px-14 lg:py-10">
          <header className="login-fade-up flex items-center justify-between" style={ritardo(40)}>
            <div className="flex items-center gap-3">
              <img src={`${BASE}/assets/stemma-polizia.png`} alt="Stemma Polizia di Stato IPRP XI" width={32} height={41} className="h-9 w-auto object-contain" />
              <div className="leading-tight">
                <span className="block text-xs font-semibold tracking-tight text-zinc-100">Polizia di Stato · IPRP XI</span>
                <span className="block text-xs text-zinc-500">Community Roleplay</span>
              </div>
            </div>
            <span className="font-mono text-xs text-zinc-600">PDS XI</span>
          </header>

          <main className="mx-auto my-12 w-full max-w-[380px]">
            <h1 className="text-3xl font-semibold leading-[1.15] tracking-[-0.03em] text-zinc-50 sm:text-[34px]">
              <span className="login-mask-line">
                <span style={ritardo(90)}>{signingIn ? "Verifica in corso…" : "Accedi al portale"}</span>
              </span>
            </h1>
            <p className="login-fade-up mt-3 text-sm leading-relaxed text-zinc-400" style={ritardo(170)} role={signingIn ? "status" : undefined}>
              {signingIn ? "Controllo della tua matricola nel roster del personale." : "Area riservata al personale in servizio con matricola attiva su IPRP XI."}
            </p>
            {signingIn ? <span className="login-spinner mt-7 block" aria-hidden="true" /> : <Accesso reason={reason} />}
            <InstallApp className="install-app-login mt-5" />
          </main>

          <footer className="login-fade-up max-w-md text-xs leading-relaxed text-zinc-500" style={ritardo(420)}>
            Progetto roleplay non affiliato alla Polizia di Stato né al Ministero dell&apos;Interno. Non ti verrà mai chiesta alcuna password.
          </footer>
        </div>

        <div className="hidden p-4 pl-0 lg:flex">
          <Pannello />
        </div>
      </div>
    </div>
  );
}

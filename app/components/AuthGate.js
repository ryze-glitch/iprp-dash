"use client";

import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import Dashboard from "./Dashboard";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Il tuo account Discord non è collegato a nessuna matricola.",
  error: "Errore durante l'accesso con Discord. Riprova.",
};

export default function AuthGate() {
  const [state, setState] = useState({ status: "loading", profile: null });

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((profile) => setState({ status: "authenticated", profile }))
      .catch(() => setState({ status: "unauthenticated", profile: null }));
  }, []);

  if (state.status === "loading") {
    return (
      <div className="auth-screen">
        <p className="auth-loading">Verifica in corso…</p>
      </div>
    );
  }

  if (state.status === "authenticated") {
    return (
      <>
        <Sidebar profile={state.profile} />
        <Dashboard profile={state.profile} />
      </>
    );
  }

  const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const reasonKey = params?.get("login");
  const reason = reasonKey && REASONS[reasonKey];

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <img className="auth-crest" src="/assets/crest.svg" alt="" width={32} height={34} />
        <p className="auth-kicker">IPRP — Fascicolo Agente</p>
        <h1 className="auth-title">Accesso riservato</h1>
        <p className="auth-body">
          Il portale è visibile solo agli agenti in servizio. Accedi con il
          tuo account Discord per continuare.
        </p>
        {reason ? <p className="auth-error">{reason}</p> : null}
        <a className="auth-btn" href="/api/auth/login">
          Accedi con Discord
        </a>
      </div>
    </div>
  );
}

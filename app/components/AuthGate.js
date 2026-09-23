"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebaseClient";
import { GUILD_ID, ROLE_NAMES } from "@/lib/discordRoles";
import Sidebar from "./Sidebar";
import Dashboard from "./Dashboard";

const STORAGE_KEY = "iprp_profile";
// Aumentare ad ogni cambio di forma del profilo salvato (nuovi campi letti
// dai componenti): invalida automaticamente le sessioni vecchie invece di
// lasciarle "mancanti" di feature finché l'utente non fa logout a mano.
const PROFILE_VERSION = 2;
const SESSION_TTL = 1000 * 60 * 60 * 12; // 12 ore
const DISCORD_CLIENT_ID = "1504517522110812181";

const REASONS = {
  denied: "Accesso disabilitato: risulti licenziato dal dipartimento.",
  not_found: "Il tuo account Discord non è collegato a nessuna matricola.",
  error: "Errore durante l'accesso con Discord. Riprova.",
};

function authorizeUrl() {
  const redirectUri = `${window.location.origin}/`;
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "token",
    scope: "identify guilds.members.read",
    prompt: "consent",
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

function loadStoredProfile() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (
      !data.expires ||
      data.expires < Date.now() ||
      data.version !== PROFILE_VERSION
    ) {
      sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

async function fetchRuoli(accessToken) {
  try {
    const res = await fetch(
      `https://discord.com/api/users/@me/guilds/${GUILD_ID}/member`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!res.ok) return [];
    const member = await res.json();
    return (member.roles || []).map((id) => ROLE_NAMES[id] || id);
  } catch {
    return [];
  }
}

async function completeLogin(accessToken) {
  const userRes = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!userRes.ok) throw new Error("discord user fetch failed");
  const discordUser = await userRes.json();
  const ruoli = await fetchRuoli(accessToken);

  const rosterSnap = await getDoc(doc(db, "roster", discordUser.id));
  if (!rosterSnap.exists()) return { reason: "not_found" };

  const data = rosterSnap.data();
  if (data.disabled) return { reason: "denied" };

  const profile = {
    discordId: discordUser.id,
    username: discordUser.username,
    avatar: discordUser.avatar
      ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`
      : null,
    nome: data.nome,
    matricola: data.matricola,
    qualifica: data.qualifica,
    ruoli,
    loginAt: Date.now(),
    expires: Date.now() + SESSION_TTL,
    version: PROFILE_VERSION,
  };
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  return { profile };
}

export default function AuthGate() {
  const [state, setState] = useState({ status: "loading", profile: null, reason: null });

  useEffect(() => {
    const hash = window.location.hash;
    if (hash.includes("access_token=")) {
      const params = new URLSearchParams(hash.slice(1));
      const accessToken = params.get("access_token");
      window.history.replaceState(null, "", window.location.pathname);

      completeLogin(accessToken)
        .then((result) => {
          if (result.profile) {
            setState({ status: "authenticated", profile: result.profile, reason: null });
          } else {
            setState({ status: "unauthenticated", profile: null, reason: result.reason });
          }
        })
        .catch(() => {
          setState({ status: "unauthenticated", profile: null, reason: "error" });
        });
      return;
    }

    const stored = loadStoredProfile();
    if (stored) {
      setState({ status: "authenticated", profile: stored, reason: null });
    } else {
      setState({ status: "unauthenticated", profile: null, reason: null });
    }
  }, []);

  function handleLogout() {
    sessionStorage.removeItem(STORAGE_KEY);
    setState({ status: "unauthenticated", profile: null, reason: null });
  }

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
        <Sidebar profile={state.profile} onLogout={handleLogout} />
        <Dashboard profile={state.profile} onLogout={handleLogout} />
      </>
    );
  }

  const reason = state.reason && REASONS[state.reason];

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
        <a className="auth-btn" href={authorizeUrl()}>
          Accedi con Discord
        </a>
      </div>
    </div>
  );
}

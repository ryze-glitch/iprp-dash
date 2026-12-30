"use client";

import { BASE } from "@/lib/base";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "@/lib/db";
import { detectPlatform, isStandalone } from "@/lib/appUsage";
import { db } from "@/lib/firebaseClient";
import { GUILD_ID } from "@/lib/discordRoles";
import Sidebar from "./Sidebar";
import { NEW_HOME } from "@/lib/features";
import { isOwnerId } from "@/lib/hr";
import { PREVIEW_EVENT, readPreview } from "@/lib/preview";
import { entraOspite, esciOspite, profiloOspite, scadenzaOspite } from "@/lib/ospite";
import Dashboard from "./Dashboard";
import PhotoManager from "./PhotoManager";
import { takeRememberChoice } from "@/lib/rememberLogin";
import LoginScreen from "./LoginScreen";
import { useBuildWatcher } from "./useBuildWatcher";

const STORAGE_KEY = "iprp_profile";
const SSO_KEY = "iprp_sso_tentativo"; // evita cicli: un solo tentativo silenzioso per andata e ritorno
// Aumentare ad ogni cambio di forma del profilo salvato (nuovi campi letti
// dai componenti): invalida automaticamente le sessioni vecchie invece di
// lasciarle "mancanti" di feature finché l'utente non fa logout a mano.
const PROFILE_VERSION = 2;
const SESSION_TTL = 1000 * 60 * 60 * 12; // 12 ore
const ROLES_REFRESH_MS = 3 * 60 * 1000;
const REMEMBER_MS = 1000 * 60 * 60 * 24 * 7; // con "Ricordami": 7 giorni, quanto dura il token Discord (così i ruoli restano sempre aggiornati)

function readStored(store) {
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data.expires || data.expires < Date.now() || data.version !== PROFILE_VERSION) {
      store.removeItem(STORAGE_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

// Sessione normale in sessionStorage (si perde chiudendo la scheda); con
// "Ricordami" il profilo sta in localStorage fino alla scadenza.
function loadStoredProfile() {
  try {
    return readStored(sessionStorage) || readStored(localStorage);
  } catch {
    return null;
  }
}

function clearStoredProfile() {
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* storage non disponibile */ }
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage non disponibile */ }
}

function storeProfile(profile) {
  const json = JSON.stringify(profile);
  try {
    if (profile.remember) {
      localStorage.setItem(STORAGE_KEY, json);
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      sessionStorage.setItem(STORAGE_KEY, json);
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    /* storage non disponibile */
  }
}

// null = impossibile leggere (token scaduto, rete): il chiamante tiene i
// ruoli che aveva già invece di svuotarli.
// Discord limita le richieste (429): con più schede aperte i ruoli venivano riletti troppo spesso.
// Si rilegge al massimo ogni 90 secondi in tutto il browser (condiviso fra le schede) e, se Discord
// dice di aspettare, si aspetta senza insistere. null = lascia i ruoli com'erano.
const ROLES_MIN_GAP_MS = 90 * 1000;
const ROLES_TS_KEY = "iprp_roles_fetch_ts";
let rolesInFlight = null;
function rolesRecenti() {
  try {
    return Date.now() < Number(localStorage.getItem(ROLES_TS_KEY) || 0);
  } catch {
    return false;
  }
}
function rolesProssimaLettura(ms) {
  try {
    localStorage.setItem(ROLES_TS_KEY, String(Date.now() + ms));
  } catch {
    /* storage non disponibile */
  }
}
async function fetchRoleIds(accessToken, { force = false } = {}) {
  if (!force && rolesRecenti()) return null;
  if (rolesInFlight) return rolesInFlight;
  rolesInFlight = (async () => {
    rolesProssimaLettura(ROLES_MIN_GAP_MS);
    for (let i = 0; i < 3; i++) {
      try {
        const res = await fetch(
          `https://discord.com/api/users/@me/guilds/${GUILD_ID}/member`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (res.ok) {
          const member = await res.json();
          return member.roles || [];
        }
        if (res.status === 429) {
          const attesa = Number(res.headers.get("retry-after")) || 30;
          rolesProssimaLettura(Math.max(ROLES_MIN_GAP_MS, attesa * 1000));
          return null;
        }
        if (res.status < 500) return null;
      } catch {
        /* rete: si riprova */
      }
      await new Promise((ok) => setTimeout(ok, 700 * (i + 1)));
    }
    return null;
  })().finally(() => {
    rolesInFlight = null;
  });
  return rolesInFlight;
}

async function completeLogin(accessToken, { remember = false } = {}) {
  const res = await fetch(`${BASE}/api/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ token: accessToken, remember: Boolean(remember) }),
  });
  if (!res.ok) throw new Error("login failed");
  const out = await res.json();
  if (out.reason) return { reason: out.reason };

  const profile = {
    ...out.profile,
    accessToken,
    loginAt: Date.now(),
    expires: Date.now() + (remember ? REMEMBER_MS : SESSION_TTL),
    remember: Boolean(remember),
    version: PROFILE_VERSION,
  };
  storeProfile(profile);
  markLogin(profile);
  return { profile };
}

// Ultimo accesso con Discord: si salva in appUsage/<ID Discord> (mai bloccante).
function markLogin(profile) {
  setDoc(
    doc(db, "appUsage", profile.discordId),
    {
      nome: profile.nome || "",
      matricola: profile.matricola || "",
      platform: detectPlatform(),
      standalone: isStandalone(),
      lastSeenAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    },
    { merge: true }
  ).catch(() => {});
}

// Rilegge grado/matricola dal roster e i ruoli da Discord senza toccare
// loginAt, così il timer di sessione non riparte.
async function refreshProfile(profile) {
  const rosterSnap = await getDoc(doc(db, "roster", profile.discordId));
  if (!rosterSnap.exists()) return { reason: "not_found" };
  const data = rosterSnap.data();
  if (data.disabled) return { reason: "denied" };

  const roleIds = profile.accessToken ? await fetchRoleIds(profile.accessToken, { force: true }) : null;
  const updated = {
    ...profile,
    nome: data.nome,
    matricola: data.matricola,
    qualifica: data.qualifica,
    ...(roleIds ? { roleIds } : {}),
  };
  storeProfile(updated);
  return { profile: updated };
}

function togliLinkOspite() {
  if (new URLSearchParams(window.location.search).has("ospite")) window.history.replaceState(null, "", window.location.pathname);
}

export default function AuthGate() {
  const [state, setState] = useState({ status: "loading", profile: null, reason: null });
  const [signingIn, setSigningIn] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [photoTarget, setPhotoTarget] = useState(null);
  const [preview, setPreview] = useState(null);

  // account di prova del responsabile (lib/preview.js)
  useEffect(() => {
    setPreview(readPreview());
    const onPreview = (e) => setPreview(e.detail || null);
    window.addEventListener(PREVIEW_EVENT, onPreview);
    return () => window.removeEventListener(PREVIEW_EVENT, onPreview);
  }, []);
  const openPhotos = useCallback((id) => setPhotoTarget({ id: id ?? null }), []);

  const applyResult = useCallback((result) => {
    if (result.profile) {
      setState({ status: "authenticated", profile: result.profile, reason: null });
    } else {
      clearStoredProfile();
      setState({ status: "unauthenticated", profile: null, reason: result.reason });
    }
  }, []);

  const sync = useCallback(
    async (profile) => {
      setSyncing(true);
      try {
        applyResult(await refreshProfile(profile));
      } catch {
        // rete giù: resta sul profilo attuale
      } finally {
        setSyncing(false);
      }
    },
    [applyResult]
  );

  useBuildWatcher();

  // il cookie di sessione del server è scaduto: serve un nuovo accesso
  useEffect(() => {
    const onExpired = () => {
      const eraOspite = Boolean(scadenzaOspite()); // resta scaduto fino al prossimo ingresso, così nessuna richiesta arriva al server
      if (eraOspite) togliLinkOspite();
      else clearStoredProfile();
      setState({ status: "unauthenticated", profile: null, reason: eraOspite ? "ospite_finito" : null });
    };
    window.addEventListener("iprp:sessione-scaduta", onExpired);
    return () => window.removeEventListener("iprp:sessione-scaduta", onExpired);
  }, []);

  const status = state.status;
  const discordId = state.profile?.discordId;
  const accessToken = state.profile?.accessToken;

  // Roster live: un cambio di grado/matricola sul foglio (dopo il sync) o un
  // licenziamento arrivano subito, senza ricaricare.
  useEffect(() => {
    if (status !== "authenticated" || !discordId) return undefined;
    return onSnapshot(
      doc(db, "roster", discordId),
      (snap) => {
        if (!snap.exists()) {
          if (!snap.metadata.fromCache) applyResult({ reason: "not_found" });
          return;
        }
        const d = snap.data();
        if (d.disabled) return applyResult({ reason: "denied" });
        setState((s) => {
          const p = s.profile;
          if (!p || (p.nome === d.nome && p.matricola === d.matricola && p.qualifica === d.qualifica)) {
            return s;
          }
          const updated = { ...p, nome: d.nome, matricola: d.matricola, qualifica: d.qualifica };
          storeProfile(updated);
          return { ...s, profile: updated };
        });
      },
      () => {}
    );
  }, [status, discordId, applyResult]);

  // Discord non ha un canale in tempo reale per i ruoli via OAuth: li
  // rileggiamo periodicamente e quando la tab torna visibile.
  useEffect(() => {
    if (status !== "authenticated" || !accessToken) return undefined;
    const refresh = async () => {
      const roleIds = await fetchRoleIds(accessToken);
      if (!roleIds) return;
      setState((s) => {
        const p = s.profile;
        if (!p || (p.roleIds || []).join() === roleIds.join()) return s;
        const updated = { ...p, roleIds };
        storeProfile(updated);
        return { ...s, profile: updated };
      });
    };
    refresh();
    const id = setInterval(refresh, ROLES_REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [status, accessToken]);

  useEffect(() => {
    const hash = window.location.hash;
    const query = new URLSearchParams(window.location.search);
    const tornatoConErrore = query.has("error") || hash.includes("error=");
    if (hash.includes("access_token=") || tornatoConErrore) {
      try { sessionStorage.removeItem(SSO_KEY); } catch { /* storage non disponibile */ }
    }
    if (tornatoConErrore) {
      // l'accesso silenzioso non era possibile (app mai autorizzata o Discord senza sessione): schermata normale
      window.history.replaceState(null, "", window.location.pathname);
      setState({ status: "unauthenticated", profile: null, reason: null });
      return;
    }
    if (hash.includes("access_token=")) {
      esciOspite(); // chi entra con Discord non è più ospite
      const params = new URLSearchParams(hash.slice(1));
      const accessToken = params.get("access_token");
      const remember = takeRememberChoice();
      let back = window.location.pathname;
      try {
        back = sessionStorage.getItem("iprp_after_login") || back;
        sessionStorage.removeItem("iprp_after_login");
      } catch { /* storage non disponibile */ }
      window.history.replaceState(null, "", back);

      setSigningIn(true);
      setState({ status: "unauthenticated", profile: null, reason: null });
      completeLogin(accessToken, { remember })
        .then(applyResult)
        .catch(() => {
          setState({ status: "unauthenticated", profile: null, reason: "error" });
        })
        .finally(() => setSigningIn(false));
      return;
    }

    // "?ospite" nell'indirizzo entra da solo: serve a chi legge le pagine ma non può premere i tasti (es. un'AI)
    const ospite = profiloOspite() || (query.has("ospite") ? entraOspite() : null);
    if (ospite) {
      setState({ status: "authenticated", profile: ospite, reason: null });
      return;
    }
    esciOspite();
    const stored = loadStoredProfile();
    if (stored) {
      setState({ status: "authenticated", profile: stored, reason: null });
      return;
    }
    // Arrivo dal sito della Polizia (?sso=1): accesso Discord silenzioso, senza secondo login.
    let giaProvato = false;
    try { giaProvato = sessionStorage.getItem(SSO_KEY) === "1"; } catch { /* storage non disponibile */ }
    // L'accesso silenzioso automatico (?sso=1) è disattivato: un redirect immediato verso
    // Discord al caricamento è il comportamento tipico delle pagine di phishing. Si accede dal pulsante.
    void giaProvato;
    if (query.has("sso")) window.history.replaceState(null, "", window.location.pathname);
    setState({ status: "unauthenticated", profile: null, reason: null });
  }, [applyResult]);

  function handleLogout() {
    if (state.profile?.ospite) {
      // si torna al proprio accesso con Discord, se c'era
      const mio = loadStoredProfile();
      esciOspite();
      togliLinkOspite();
      setState({ status: mio ? "authenticated" : "unauthenticated", profile: mio, reason: null });
      return;
    }
    clearStoredProfile();
    setPhotoTarget(null);
    setState({ status: "unauthenticated", profile: null, reason: null });
  }

  if (state.status === "loading") {
    return <div className="auth-screen" />;
  }

  if (state.status === "authenticated") {
    const real = state.profile;
    const ownerMode = isOwnerId(real.discordId);
    const profile = ownerMode && preview ? { ...preview, loginAt: real.loginAt } : real;
    return (
      <>
        {NEW_HOME ? null : (
          <Sidebar
            profile={profile}
            onLogout={handleLogout}
            onManagePhotos={openPhotos}
          />
        )}
        <Dashboard
          key={profile.discordId}
          profile={profile}
          ownerMode={ownerMode}
          onLogout={handleLogout}
          onSync={() => (profile.preview ? undefined : sync(profile))}
          syncing={syncing}
          onManagePhotos={openPhotos}
        />
        <AnimatePresence>
          {photoTarget ? (
            <PhotoManager
              key="photos"
              profile={real}
              initialId={photoTarget.id}
              onClose={() => setPhotoTarget(null)}
            />
          ) : null}
        </AnimatePresence>
      </>
    );
  }

  return (
    <LoginScreen
      reason={state.reason}
      signingIn={signingIn}
      onOspite={() => setState({ status: "authenticated", profile: entraOspite(), reason: null })}
    />
  );
}

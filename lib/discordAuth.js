import { BASE } from "@/lib/base";
const DISCORD_CLIENT_ID = "1504517522110812181";
const STATO = "iprp_oauth_state"; // valore a caso che Discord deve rimandare uguale
const AUTORIZZATO = "iprp_oauth_ok"; // su questo dispositivo l'app è già stata autorizzata

// Lo stesso valore finché non viene usato: il link può essere ridisegnato più volte.
function stato() {
  try {
    let s = localStorage.getItem(STATO);
    if (!s) {
      s = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(STATO, s);
    }
    return s;
  } catch {
    return "";
  }
}

// Al ritorno da Discord: vale solo un accesso chiesto da questo browser (nessuno può farti entrare col suo account).
export function statoValido(ricevuto) {
  try {
    const atteso = localStorage.getItem(STATO);
    localStorage.removeItem(STATO);
    return Boolean(atteso) && ricevuto === atteso;
  } catch {
    return false;
  }
}

// Dopo il primo accesso Discord non richiede più l'autorizzazione; se qualcosa va storto torna a chiederla.
export function ricordaAutorizzazione(si) {
  try {
    if (si) localStorage.setItem(AUTORIZZATO, "1");
    else localStorage.removeItem(AUTORIZZATO);
  } catch { /* storage non disponibile */ }
}

// silent = accesso senza schermate (prompt=none): funziona se l'app è già stata autorizzata
// e Discord ha la sessione aperta, come dopo il login sul sito principale.
export function authorizeUrl({ silent = false } = {}) {
  const redirectUri = `${window.location.origin}${BASE}/`;
  try {
    // il ritorno da Discord è sempre la pagina iniziale: ricorda dov'eri per tornarci dopo il login
    if (window.location.pathname.replace(/\/$/, "") !== BASE) sessionStorage.setItem("iprp_after_login", window.location.pathname);
  } catch { /* storage non disponibile */ }
  let gia = false;
  try { gia = localStorage.getItem(AUTORIZZATO) === "1"; } catch { /* storage non disponibile */ }
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "token",
    scope: "identify guilds.members.read",
    prompt: silent || gia ? "none" : "consent",
    state: stato(),
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

const DISCORD_CLIENT_ID = "1504517522110812181";

// silent = accesso senza schermate (prompt=none): funziona se l'app è già stata autorizzata
// e Discord ha la sessione aperta, come dopo il login sul sito principale.
export function authorizeUrl({ silent = false } = {}) {
  const redirectUri = `${window.location.origin}/`;
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "token",
    scope: "identify guilds.members.read",
    prompt: silent ? "none" : "consent",
  });
  return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
}

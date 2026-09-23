const DISCORD_CLIENT_ID = "1504517522110812181";

export function authorizeUrl() {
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

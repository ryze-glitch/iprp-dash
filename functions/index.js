const { onRequest } = require("firebase-functions/v2/https");
const express = require("express");
const cookie = require("cookie");
const jwt = require("jsonwebtoken");

const {
  DISCORD_CLIENT_ID,
  DISCORD_CLIENT_SECRET,
  DISCORD_REDIRECT_URI,
  SHEETS_API_KEY,
  SESSION_SECRET,
} = process.env;

const SHEET_ID = "12VhLXV-f8J7BfaGREjSn9DiH91hafzGqcpo_K9D6Ej8";
const SHEET_RANGE = "MATRICOLE OPERATORI!A9:J1000";
const COOKIE_NAME = "iprp_session";
const SESSION_MAX_AGE = 60 * 60 * 12; // 12 ore

const app = express();

// La cella e' evidenziata di rosso chiaro (licenziato), non il testo rosso scuro
// usato per l'alta dirigenza: guardiamo lo sfondo, non il colore del font.
function isDisabledFill(bg) {
  if (!bg) return false;
  const { red = 1, green = 1, blue = 1 } = bg;
  if (red > 0.97 && green > 0.97 && blue > 0.97) return false; // bianco/nessun colore
  return red > green + 0.03 && red > blue + 0.03;
}

async function fetchRoster() {
  const url =
    `https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}` +
    `?ranges=${encodeURIComponent(SHEET_RANGE)}` +
    `&fields=${encodeURIComponent("sheets.data.rowData.values(formattedValue,effectiveFormat.backgroundColor)")}` +
    `&key=${SHEETS_API_KEY}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Sheets API error ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const rows = data.sheets?.[0]?.data?.[0]?.rowData || [];

  const roster = [];
  for (const row of rows) {
    const cells = row.values || [];
    const filled = cells
      .map((c) => ({
        value: c.formattedValue,
        bg: c.effectiveFormat?.backgroundColor,
      }))
      .filter((c) => c.value && c.value.trim() !== "");

    if (filled.length < 4) continue;

    const [nome, matricola, qualifica, discordId] = filled;
    if (/^nome/i.test(nome.value) || /^id\s*discord$/i.test(discordId.value)) {
      continue; // riga di intestazione
    }

    roster.push({
      nome: nome.value.trim(),
      matricola: matricola.value.trim(),
      qualifica: qualifica.value.trim(),
      discordId: discordId.value.trim(),
      disabled: filled.some((c) => isDisabledFill(c.bg)),
    });
  }
  return roster;
}

app.get("/auth/login", (req, res) => {
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: DISCORD_REDIRECT_URI,
    response_type: "code",
    scope: "identify",
    prompt: "consent",
  });
  res.redirect(`https://discord.com/api/oauth2/authorize?${params.toString()}`);
});

app.get("/auth/callback", async (req, res) => {
  const { code } = req.query;
  if (!code) return res.redirect("/?login=error");

  try {
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: DISCORD_CLIENT_ID,
        client_secret: DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code: String(code),
        redirect_uri: DISCORD_REDIRECT_URI,
      }),
    });
    if (!tokenRes.ok) throw new Error(`token exchange failed: ${await tokenRes.text()}`);
    const tokenData = await tokenRes.json();

    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userRes.ok) throw new Error(`user fetch failed: ${await userRes.text()}`);
    const discordUser = await userRes.json();

    const roster = await fetchRoster();
    const match = roster.find((r) => r.discordId === discordUser.id);

    if (!match) return res.redirect("/?login=not_found");
    if (match.disabled) return res.redirect("/?login=denied");

    const session = jwt.sign(
      {
        discordId: discordUser.id,
        username: discordUser.username,
        avatar: discordUser.avatar
          ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png`
          : null,
        nome: match.nome,
        matricola: match.matricola,
        qualifica: match.qualifica,
      },
      SESSION_SECRET,
      { expiresIn: SESSION_MAX_AGE }
    );

    res.setHeader(
      "Set-Cookie",
      cookie.serialize(COOKIE_NAME, session, {
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        path: "/",
        maxAge: SESSION_MAX_AGE,
      })
    );
    res.redirect("/?login=ok");
  } catch (err) {
    console.error(err);
    res.redirect("/?login=error");
  }
});

app.get("/auth/logout", (req, res) => {
  res.setHeader("Set-Cookie", cookie.serialize(COOKIE_NAME, "", { path: "/", maxAge: 0 }));
  res.redirect("/");
});

app.get("/me", (req, res) => {
  const cookies = cookie.parse(req.headers.cookie || "");
  const token = cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: "unauthenticated" });
  try {
    const payload = jwt.verify(token, SESSION_SECRET);
    res.json(payload);
  } catch {
    res.status(401).json({ error: "invalid_session" });
  }
});

exports.api = onRequest({ region: "us-central1" }, app);

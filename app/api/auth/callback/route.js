import { NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { fetchRoster } from "@/lib/roster";

const COOKIE_NAME = "iprp_session";
const SESSION_MAX_AGE = 60 * 60 * 12; // 12 ore

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/?login=error`);

  try {
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code,
        redirect_uri: process.env.DISCORD_REDIRECT_URI,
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

    if (!match) return NextResponse.redirect(`${origin}/?login=not_found`);
    if (match.disabled) return NextResponse.redirect(`${origin}/?login=denied`);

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
      process.env.SESSION_SECRET,
      { expiresIn: SESSION_MAX_AGE }
    );

    const res = NextResponse.redirect(`${origin}/?login=ok`);
    res.cookies.set(COOKIE_NAME, session, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE,
    });
    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.redirect(`${origin}/?login=error`);
  }
}

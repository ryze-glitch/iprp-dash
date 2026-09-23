import { NextResponse } from "next/server";

export async function GET(request) {
  const { origin } = new URL(request.url);
  const res = NextResponse.redirect(`${origin}/`);
  res.cookies.set("iprp_session", "", { path: "/", maxAge: 0 });
  return res;
}

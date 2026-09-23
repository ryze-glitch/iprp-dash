import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import jwt from "jsonwebtoken";

export async function GET() {
  const token = cookies().get("iprp_session")?.value;
  if (!token) {
    return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  }
  try {
    const payload = jwt.verify(token, process.env.SESSION_SECRET);
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ error: "invalid_session" }, { status: 401 });
  }
}

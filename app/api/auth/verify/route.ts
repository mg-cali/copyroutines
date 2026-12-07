import { safeNext } from "@/lib/requestSecurity";
import { NextResponse } from "next/server";
import { consumeLoginToken, SESSION_COOKIE, appUrl } from "@/lib/auth";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = url.searchParams.get("next") || "/account";
  const destination = safeNext(next);
  let s: string | null;
  try { s = await consumeLoginToken(url.searchParams.get("token") || ""); } catch { return Response.json({ error: "Sign-in temporarily unavailable. Your link can be retried." }, { status: 503, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } }); }
  if (!s) {
    const res = NextResponse.redirect(`${appUrl()}/login?error=expired`, 303);
    res.headers.set("Cache-Control", "private, no-store");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  }
  const res = NextResponse.redirect(`${appUrl()}${destination}`, 303);
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.cookies.set(SESSION_COOKIE, s, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 30 * 86400 });
  return res;
}

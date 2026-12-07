import { NextResponse } from "next/server";
import { SESSION_COOKIE, appUrl } from "@/lib/auth";
import { deleteAccountFromToken } from "@/lib/account";
import { mutationForm, mutationError, validToken } from "@/lib/requestSecurity";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };
/** Link readers may open this page. No database operation or token claim occurs on GET. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") || "";
  if (!validToken(token)) return new Response("This confirmation link is invalid.", { status: 400, headers });
  return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm account deletion</title></head><body><main><h1>Delete your CopyRoutines account?</h1><p>This removes your account and saved library. Historical purchase records are anonymized and retained where needed. Support correspondence is separate.</p><p>Saved setup details in this browser remain until you clear them on a routine page.</p><form method="post" action="/api/account/delete/confirm"><input type="hidden" name="token" value="' + token + '"><label><input type="checkbox" name="confirm" value="DELETE" required> I understand this permanently deletes my account and saved library.</label><p><button type="submit">Delete account permanently</button></p></form><p><a href="/account">Keep my account</a></p></main></body></html>', { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } });
}
export async function POST(req: Request) {
  try {
    const form = await mutationForm(req);
    if (form.get("confirm") !== "DELETE") return Response.json({ error: "Confirm deletion first." }, { status: 400, headers });
    const result = await deleteAccountFromToken(form.get("token") || "");
    if (!result) return Response.json({ error: "This link has expired or was already used." }, { status: 400, headers });
    const res = NextResponse.redirect(appUrl() + "/?deleted=1", 303);
    for (const [key,value] of Object.entries(headers)) res.headers.set(key,value);
    res.cookies.delete(SESSION_COOKIE);
    return res;
  } catch (e) { return mutationError(e); }
}


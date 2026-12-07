import { NextResponse } from "next/server";
import { createLoginToken, appUrl, normEmail } from "@/lib/auth";
import { sendMagicLink } from "@/lib/mail";
import { isValidEmail } from "@/lib/account";
import { checkAndHit, clientIp, LOGIN_RULES } from "@/lib/rateLimit";
import { prismaRateStore } from "@/lib/rateStore";
import { mutationForm, mutationError, safeNext } from "@/lib/requestSecurity";

const privateHeaders = { "Cache-Control": "private, no-store" };

/** Browser form posts ask for HTML. Fetch and other API callers ask for JSON. */
export function wantsLoginHtml(req: Request): boolean {
  if (req.headers.get("sec-fetch-mode") === "navigate") return true;
  const accept = req.headers.get("accept") || "";
  return accept.includes("text/html") && !accept.includes("application/json");
}

export function loginRateLimitResponse(req: Request, unavailable: boolean) {
  if (wantsLoginHtml(req) && !unavailable) return NextResponse.redirect(appUrl() + "/login?error=rate", { status: 303, headers: privateHeaders });
  const status = unavailable ? 503 : 429;
  const error = unavailable ? "Sign-in is temporarily unavailable." : "Too many sign-in requests. Please wait.";
  return Response.json({ error }, { status, headers: privateHeaders });
}

export async function POST(req: Request) {
  try {
    const form = await mutationForm(req), email = normEmail(form.get("email") || ""), next = safeNext(form.get("next"));
    if (!isValidEmail(email)) return NextResponse.redirect(appUrl() + "/login?error=email", 303);
    if (!process.env.RESEND_API_KEY && process.env.NODE_ENV === "production") return NextResponse.redirect(appUrl() + "/login?error=soon", 303);
    const rl = await checkAndHit(prismaRateStore, LOGIN_RULES(clientIp(req.headers), email));
    if (!rl.ok) return loginRateLimitResponse(req, !!rl.unavailable);
    const link = (await createLoginToken(email)) + "&next=" + encodeURIComponent(next);
    let stubbed = false;
    try { ({ stubbed } = await sendMagicLink(email, link)); } catch { return NextResponse.redirect(appUrl() + "/login?error=soon", 303); }
    const sent = new URL(appUrl() + "/login/sent"); sent.searchParams.set("email", email); sent.searchParams.set("next", next);
    if (stubbed && process.env.NODE_ENV !== "production") sent.searchParams.set("dev", link);
    return NextResponse.redirect(sent, { status: 303, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch (e) { return mutationError(e); }
}


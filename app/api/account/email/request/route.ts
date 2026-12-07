import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getCurrentUser, SESSION_COOKIE, appUrl, normEmail } from "@/lib/auth";
import { createAccountToken, emailChangePlan, isValidEmail } from "@/lib/account";
import { prisma } from "@/lib/db";
import { sendEmailChangeRequested, sendEmailChangeVerify } from "@/lib/mail";
import { tokenHash } from "@/lib/authTransactions";
import { checkAndHit, clientIp, ACCOUNT_RULES } from "@/lib/rateLimit";
import { prismaRateStore } from "@/lib/rateStore";
import { mutationForm, mutationError } from "@/lib/requestSecurity";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const form = await mutationForm(req), user = await getCurrentUser();
    if (!user) return NextResponse.redirect(appUrl() + "/login?next=/account", 303);
    const next = normEmail(form.get("email") || "");
    if (!isValidEmail(next)) return NextResponse.redirect(appUrl() + "/account?err=email", 303);
    if (next === normEmail(user.email)) return NextResponse.redirect(appUrl() + "/account?err=same", 303);
    if (!process.env.RESEND_API_KEY && process.env.NODE_ENV === "production") return NextResponse.redirect(appUrl() + "/account?err=mail", 303);
    const limit = await checkAndHit(prismaRateStore, ACCOUNT_RULES("email", user.id, clientIp(req.headers)));
    if (!limit.ok) return Response.json({ error: limit.unavailable ? "Temporarily unavailable." : "Too many requests." }, { status: limit.unavailable ? 503 : 429, headers: { "Cache-Control": "private, no-store" } });
    const taken = !!(await prisma.user.findUnique({ where: { email: next }, select: { id: true } }));
    const plan = emailChangePlan(taken);
    const current = (await cookies()).get(SESSION_COOKIE)?.value;
    const issued = plan.issueToken && current ? await createAccountToken(user.id, "email_change", tokenHash(current), next) : null;
    if (plan.issueToken && !issued) return NextResponse.redirect(appUrl() + "/login?next=/account", 303);
    try {
      if (issued) await sendEmailChangeVerify(issued.recipient, issued.url);
      await sendEmailChangeRequested(user.email, next);
    } catch { return NextResponse.redirect(appUrl() + "/account?err=mail", 303); }
    return NextResponse.redirect(appUrl() + "/account?ok=" + plan.publicOk, 303);
  } catch (e) { return mutationError(e); }
}


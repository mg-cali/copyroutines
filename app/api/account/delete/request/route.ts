import { cookies } from "next/headers";
import { tokenHash } from "@/lib/authTransactions";
import { NextResponse } from "next/server";
import { getCurrentUser, appUrl, SESSION_COOKIE } from "@/lib/auth";
import { createAccountToken } from "@/lib/account";
import { sendDeleteConfirm } from "@/lib/mail";
import { checkAndHit, clientIp, ACCOUNT_RULES } from "@/lib/rateLimit";
import { prismaRateStore } from "@/lib/rateStore";
import { mutationForm, mutationError } from "@/lib/requestSecurity";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const form = await mutationForm(req);
    const user = await getCurrentUser();
    if (!user) return NextResponse.redirect(appUrl() + "/login?next=/account", 303);
    if (form.get("confirm")?.trim() !== "DELETE") return NextResponse.redirect(appUrl() + "/account?err=delete_confirm", 303);
    if (!process.env.RESEND_API_KEY && process.env.NODE_ENV === "production") return NextResponse.redirect(appUrl() + "/account?err=mail", 303);
    const limit = await checkAndHit(prismaRateStore, ACCOUNT_RULES("delete", user.id, clientIp(req.headers)));
    if (!limit.ok) return Response.json({ error: limit.unavailable ? "Temporarily unavailable." : "Too many requests." }, { status: limit.unavailable ? 503 : 429, headers: { "Cache-Control": "private, no-store" } });
    const current = (await cookies()).get(SESSION_COOKIE)?.value;
    const issued = current ? await createAccountToken(user.id, "delete", tokenHash(current)) : null;
    if (!issued) return NextResponse.redirect(appUrl() + "/login?next=/account", 303);
    try { await sendDeleteConfirm(issued.recipient, issued.url); } catch { return NextResponse.redirect(appUrl() + "/account?err=mail", 303); }
    return NextResponse.redirect(appUrl() + "/account?ok=delete_sent", 303);
  } catch (e) { return mutationError(e); }
}


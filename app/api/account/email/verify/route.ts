import { NextResponse } from "next/server";
import { appUrl } from "@/lib/auth";
import { verifyEmailChange } from "@/lib/account";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  try {
    const result = await verifyEmailChange(new URL(req.url).searchParams.get("token") || "");
    const destination = !result ? "/account?err=expired" : !result.ok ? "/account?err=taken" : "/account?ok=email_changed";
    return NextResponse.redirect(appUrl() + destination, { status: 303, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch { return Response.json({ error: "Could not complete the change. Your link can be retried." }, { status: 503, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } }); }
}


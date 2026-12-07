import { mutationForm, mutationError } from "@/lib/requestSecurity";
import { NextResponse } from "next/server";
import { getCurrentUser, appUrl } from "@/lib/auth";
import { setMarketingOptIn } from "@/lib/account";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  try {
    const form = await mutationForm(req);
    const user = await getCurrentUser();
    if (!user) return NextResponse.redirect(appUrl() + "/login?next=/account", 303);
    if (form.get("marketing") !== "0") return Response.json({ error: "Newsletter signup is paused. You can still remove existing interest." }, { status: 410, headers: { "Cache-Control": "private, no-store" } });
    await setMarketingOptIn(user.id, false);
    return NextResponse.redirect(appUrl() + "/account?ok=opted_out", 303);
  } catch (e) { return mutationError(e); }
}


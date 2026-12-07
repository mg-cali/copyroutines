import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { destroySession, SESSION_COOKIE, appUrl } from "@/lib/auth";
import { mutationForm, mutationError } from "@/lib/requestSecurity";
export async function POST(req: Request) {
  try {
    await mutationForm(req);
    await destroySession((await cookies()).get(SESSION_COOKIE)?.value);
    const res = NextResponse.redirect(appUrl() + "/", 303); res.headers.set("Cache-Control", "private, no-store"); res.cookies.delete(SESSION_COOKIE); return res;
  } catch (e) { return mutationError(e); }
}


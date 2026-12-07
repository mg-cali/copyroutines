import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Tiny per-user check so the shared header can stay static. Returns no personal data. */
export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ loggedIn: !!user }, { headers: { "Cache-Control": "private, no-store" } });
}

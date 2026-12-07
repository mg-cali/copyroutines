import { NextResponse } from "next/server";
import { getRoutine } from "@/lib/content";
import { canExposeSetup, toQuickSetupPayload } from "@/lib/quickSetupServer";

export const dynamic = "force-dynamic";

/** Full public Quick setup payload for a published routine. No login or purchase required. */
export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get("slug")?.slice(0, 80) ?? "";
  const r = getRoutine(slug);
  if (!r) return NextResponse.json({ error: "unknown" }, { status: 404 });
  if (!canExposeSetup(r)) {
    return NextResponse.json({ error: "unavailable" }, { status: 404 });
  }
  return NextResponse.json(toQuickSetupPayload(r), { headers: { "Cache-Control": "no-store" } });
}

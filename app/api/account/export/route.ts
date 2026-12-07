import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildExport } from "@/lib/account";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "login" }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  try {
    const data = await buildExport(user.id, user.email);
    const body = JSON.stringify(data, null, 2);
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="copyroutines-data-${user.id.slice(0, 8)}.json"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "export failed" }, { status: 500, headers: { "Cache-Control": "private, no-store" } });
  }
}

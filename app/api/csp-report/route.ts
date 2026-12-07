import { NextResponse } from "next/server";
import { allowCspReport, summarizeCspReports } from "@/lib/csp";
import { clientIp } from "@/lib/rateLimit";
import { boundedText } from "@/lib/requestSecurity";
export const runtime = "nodejs";
const MAX_BYTES = 16_384;
/** Reports are untrusted and optional. Bound work before buffering; never log raw bodies or tokens. */
export async function POST(req: Request) {
  const media = req.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!["application/csp-report", "application/reports+json", "application/json"].includes(media || "") || !allowCspReport(clientIp(req.headers))) return new NextResponse(null, { status: 204 });
  try {
    const payload: unknown = JSON.parse(await boundedText(req, MAX_BYTES));
    for (const line of summarizeCspReports(payload)) console.info("csp-report", line);
  } catch { /* Drop malformed/oversized reports without reflecting their contents. */ }
  return new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}


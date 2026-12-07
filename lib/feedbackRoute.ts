import { NextResponse } from "next/server";
import { parseRoutineReport, type RoutineReport } from "./feedback";
import { clientIp, checkAndHit, FEEDBACK_RULES, type RateStore } from "./rateLimit";

import { mutationJson, RequestError } from "./requestSecurity";

type Deps = {
  origin?: string;
  available(): boolean;
  publishedRoutine(slug: string): { slug: string; title: string } | undefined;
  store: RateStore;
  send(report: RoutineReport & { title: string }): Promise<void>;
};
const reply = (status: number, error: string) => NextResponse.json({ ok: false, error }, { status, headers: { "Cache-Control": "no-store" } });
export function feedbackHandler(deps: Deps) {
  return async (req: Request) => {
    let report: RoutineReport | null;
    try { report = parseRoutineReport(await mutationJson(req, deps.origin)); }
    catch (e) { return reply(e instanceof RequestError ? e.status : 400, "Please use this site's report form and check your message."); }
    if (!report) return reply(400, "Choose a category, write 20–2,000 characters, and check the optional email.");
    const routine = deps.publishedRoutine(report.slug);
    if (!routine) return reply(404, "This routine is not available.");
    // No rate-store writes or mail attempts while delivery has no approved destination.
    if (!deps.available()) return reply(503, "Report delivery is not enabled yet. Nothing was sent. Your text is still in the form.");
    const limit = await checkAndHit(deps.store, FEEDBACK_RULES(clientIp(req.headers)));
    if (!limit.ok) return reply(limit.unavailable ? 503 : 429, limit.unavailable ? "Reports are temporarily unavailable. Nothing was sent. Your text is still in the form." : "Too many reports. Please wait an hour before trying again.");
    try {
      await deps.send({ ...report, title: routine.title });
      return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    } catch {
      // A lost response can happen after the provider accepts a message.
      return reply(502, "Couldn’t confirm delivery. Your text is still here. You can retry; the same report uses a duplicate-prevention key.");
    }
  };
}

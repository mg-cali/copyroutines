import { MAX_ANALYTICS_BYTES, parseAnalytics, type AnalyticsCatalog, type AnalyticsEvent } from "./analytics";
const response = (status: number) => new Response(null, { status, headers: { "Cache-Control": "private, no-store" } });
// Coarse per-instance load shed, not an IP/visitor identifier or a global security boundary.
export function analyticsThrottle(limit = 120) {
  let minute = 0, count = 0;
  return (now = Date.now()) => { const m = Math.floor(now / 60_000); if (m !== minute) { minute = m; count = 0; } return ++count <= limit; };
}
async function boundedBody(req: Request): Promise<string | null> {
  if (Number(req.headers.get("content-length")) > MAX_ANALYTICS_BYTES || !req.body) return null;
  const reader = req.body.getReader(), parts: Uint8Array[] = []; let bytes = 0;
  try {
    while (true) { const { done, value } = await reader.read(); if (done) break; bytes += value.byteLength; if (bytes > MAX_ANALYTICS_BYTES) { await reader.cancel(); return null; } parts.push(value); }
    const all = new Uint8Array(bytes); let offset = 0; for (const p of parts) { all.set(p, offset); offset += p.length; }
    return new TextDecoder("utf-8", { fatal: true }).decode(all);
  } catch { return null; }
}
export function analyticsHandler(deps: { enabled: () => boolean; origin: () => string; catalog: () => AnalyticsCatalog; throttle: () => boolean; record: (events: AnalyticsEvent[]) => Promise<"accepted" | "capped"> }) {
  return async (req: Request) => {
    if (!deps.enabled()) return response(204);
    if (req.method !== "POST") return response(405);
    if (req.headers.get("origin") !== deps.origin() || req.headers.get("sec-fetch-site") !== "same-origin") return response(403);
    if (req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return response(415);
    if (/bot|crawler|spider|headless/i.test(req.headers.get("user-agent") ?? "")) return response(204);
    if (!deps.throttle()) return response(429);
    const body = await boundedBody(req); if (body === null) return response(413);
    let events: AnalyticsEvent[] | null;
    try { events = parseAnalytics(JSON.parse(body), deps.catalog()); } catch { return response(400); }
    if (!events) return response(400);
    try { await deps.record(events); return response(204); } catch { return response(503); } // No payload/error logging or retries.
  };
}

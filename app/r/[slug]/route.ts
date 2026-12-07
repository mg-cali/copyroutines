import { resolveSetupLink } from "@/lib/setupLink";
import { safeWhen } from "@/lib/safeWhen";
import { clientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
const HEADERS = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex, nofollow, noarchive", "Referrer-Policy": "no-referrer" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// Best-effort per-instance rate limit: 30 requests per IP per minute.
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string) {
  const now = Date.now(); const h = hits.get(ip);
  if (!h || now - h.t > 60_000) { hits.set(ip, { n: 1, t: now }); if (hits.size > 5000) hits.clear(); return false; }
  return ++h.n > 30;
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ip = clientIp(req.headers);
  if (limited(ip)) return new Response("Too many requests", { status: 429, headers: { ...HEADERS, "Retry-After": "60" } });
  const u = new URL(req.url);
  const r = await resolveSetupLink(slug);
  if (!r) return new Response("Not found", { status: 404, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  const name = r.name ?? r.title;
  const onDemand = /^On demand/i.test(r.schedule);
  const when = onDemand ? r.schedule : safeWhen(u.searchParams.get("when") ?? "", r.schedule);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow,noarchive"><title>${esc(name)}: setup card</title></head><body>
<h1>${esc(name)}</h1>
<p>Routine setup card</p>
<h2>Setup card</h2>
<dl><dt>Name</dt><dd>${esc(name)}</dd><dt>When</dt><dd>${esc(when)}</dd><dt>Connect</dt><dd>${esc(r.connect || "Nothing to connect")}</dd></dl>
<h2>Task text (what runs each time)</h2>
<pre>${esc(r.prompt)}</pre>
<p>Prefer to do it yourself? ${onDemand ? "If your assistant supports saved tasks, save these instructions for on-demand use without a schedule. Otherwise keep a copy and paste it when needed." : "If your assistant supports scheduling, create a task with the name and schedule above and paste the task text as its instructions."}</p>
</body></html>`;
  return new Response(html, { status: 200, headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" } });
}


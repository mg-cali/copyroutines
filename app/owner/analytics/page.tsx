import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { analyticsEnabled, analyticsOwner, ANALYTICS_ZONE } from "@/lib/analytics";
import { getAnalyticsCatalog } from "@/lib/analyticsCatalog";
import { getRoutines } from "@/lib/content";
import { getGuides } from "@/lib/guides";
import { buildPageActivity } from "@/lib/analyticsPageActivity";
import AnalyticsPageActivity from "@/components/AnalyticsPageActivity";
import { readAnalytics } from "@/lib/analyticsStore";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = { title: "Site activity", robots: { index: false, follow: false } };
const stamp = (d: Date | string) => new Intl.DateTimeFormat("en-US", { timeZone: ANALYTICS_ZONE, dateStyle: "medium", timeStyle: "short" }).format(new Date(d));
export default async function Page({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  let allowed = false;
  try { allowed = analyticsOwner(await getCurrentUser(), process.env.ANALYTICS_OWNER_ID); } catch { /* fail closed */ }
  if (!allowed) notFound();
  const params = await searchParams;
  const days = params.days === "7" ? 7 : params.days === "90" ? 90 : 30;
  let report: Awaited<ReturnType<typeof readAnalytics>> | null = null;
  try { report = await readAnalytics(days, getAnalyticsCatalog().slugs); } catch { /* show unavailable, never invent zero traffic */ }
  const enabled = analyticsEnabled() && process.env.SHOW_HIDDEN_PACKS !== "1";
  const measured = !!report?.state;
  const totals = { view: 0, entrance: 0, copy: 0 };
  const sources = new Map<string, number>(), routines = new Map<string, { setup: number; task: number }>();
  const daily = new Map<string, { view: number; entrance: number; copy: number }>();
  for (const row of report?.counters ?? []) {
    if (row.kind === "view" || row.kind === "entrance" || row.kind === "copy") {
      totals[row.kind] += row.count;
      const d = daily.get(row.day) ?? { view: 0, entrance: 0, copy: 0 }; d[row.kind] += row.count; daily.set(row.day, d);
    }
    if (row.kind === "entrance") sources.set(row.source, (sources.get(row.source) ?? 0) + row.count);
    if (row.kind === "copy") { const r = routines.get(row.resource) ?? { setup: 0, task: 0 }; if (row.copyType === "setup" || row.copyType === "task") r[row.copyType] += row.count; routines.set(row.resource, r); }
  }
  const titles = new Map<string, string>([...getRoutines().map(r => [`/routines/${r.slug}`, r.title] as const), ...getGuides().filter(g => !g.draft).map(g => [`/guides/${g.slug}`, g.title] as const)]);
  const pageActivity = report ? buildPageActivity(report.counters, getAnalyticsCatalog(), titles, report.range) : [];
  const capped = report?.budgets.filter(b => b.capped).map(b => b.day) ?? [];
  const top = [...routines].sort((a, b) => (b[1].task + b[1].setup) - (a[1].task + a[1].setup)).slice(0, 20);
  return <main className="wrap analytics-report" style={{ maxWidth: 960, paddingBottom: 48 }}>
    <div className="rhead"><h1>Site activity</h1><p>Private owner report · Pacific time ({ANALYTICS_ZONE})</p></div>
    <nav aria-label="Reporting period" style={{ display: "flex", gap: 16, margin: "16px 0" }}>{([7, 30, 90] as const).map(n => <Link key={n} aria-current={n === days ? "page" : undefined} href={`/owner/analytics?days=${n}`}>{n} days</Link>)}</nav>
    <p><b>Collection: {enabled ? "enabled" : "disabled / paused"}.</b> {report ? `${report.range.start} through ${report.range.end}, including today’s partial day. Checked ${stamp(report.checkedAt)} Pacific.` : "Statistics unavailable. The analytics schema or database may not be ready. This is not zero traffic."}</p>
    {report?.state ? <p>First accepted event: {stamp(report.state.startedAt)} Pacific. Last accepted event: {stamp(report.state.lastAcceptedAt)} Pacific. History begins when collection was enabled, not when the site launched. No events does not prove the tracker is healthy.</p> : report && <p>No accepted events recorded yet. There is no measured traffic baseline.</p>}
    {capped.length > 0 && <p role="status"><b>Incomplete totals:</b> collection reached its daily safety cap on {capped.join(", ")}. Later batches were dropped.</p>}
    <h2>Recorded activity</h2>
    <ul><li>Page views: {measured ? totals.view : "unavailable"}</li><li>External / unknown-source entrances: {measured ? totals.entrance : "unavailable"}</li><li>Successful routine button copies: {measured ? totals.copy : "unavailable"}</li><li>Current saves: {report ? report.saves.reduce((sum, s) => sum + s.count, 0) : "unavailable"} (snapshot now, not new saves in this period)</li></ul>
    <p>Views are not unique people or sessions. Repeated visits and copies count again. Copies mean the browser reported success, not that the routine was pasted or used successfully in an AI assistant. Manual text copying is not measured.</p>
    <h2>Entrance sources</h2>
    <ul>{["google", "x", "ai", "other", "direct"].map(s => <li key={s}>{s === "ai" ? "Identifiable AI referrals" : s === "direct" ? "Direct / unknown" : s === "x" ? "X / Twitter" : s === "google" ? "Google referrals" : "Other referrals"}: {measured ? sources.get(s) ?? 0 : "unavailable"}</li>)}</ul>
    <p>Source categories come from the referring hostname when available. Referrer stripping, apps and privacy settings hide some sources. Google referrals here are not Search Console impressions or clicks. AI referrals are not AI mentions, citations or crawler requests. This tracker does not measure automated crawler requests or revenue.</p>
    <h2>Daily recorded counts</h2>
    {daily.size ? <div style={{ overflowX: "auto" }}><table><thead><tr><th scope="col">Pacific date</th><th scope="col">Views</th><th scope="col">Entrances</th><th scope="col">Copies</th></tr></thead><tbody>{[...daily].map(([day, n]) => <tr key={day}><th scope="row">{day}{day === report?.range.end ? " (partial)" : ""}</th><td>{n.view}</td><td>{n.entrance}</td><td>{n.copy}</td></tr>)}</tbody></table></div> : <p>No recorded daily counts for this window. Unobserved days are not filled with zeroes.</p>}
    <AnalyticsPageActivity rows={pageActivity} measured={measured} range={report?.range} />
    <h2>Most copied routines</h2>
    {top.length ? <ul>{top.map(([slug, counts]) => <li key={slug}><Link href={`/routines/${slug}`}>{slug.replaceAll("-", " ")}</Link>: {counts.task} task-text copies; {counts.setup} setup-request copies</li>)}</ul> : <p>No recorded copies for this window.</p>}
    <h2>Current saved collection counts</h2>
    {report?.saves.length ? <ul>{[...report.saves].sort((a, b) => b.count - a.count).slice(0, 20).map(s => <li key={s.slug}><Link href={`/routines/${s.slug}`}>{s.slug.replaceAll("-", " ")}</Link>: {s.count}</li>)}</ul> : <p>{report ? "No current saves for published routines." : "Current saves unavailable."}</p>}
    <p>Best-effort browser measurements: blocked scripts, Do Not Track / Global Privacy Control, navigation before a flush, network errors and caps cause undercounting. Basic bot filtering is not proof that every counted event was human. Retained daily counters cover up to 90 calendar days; older rows are removed on the next ingestion, report read or maintenance run. Without those operations, older rows can remain until cleanup runs.</p>
  </main>;
}

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyticsCap, analyticsDay, analyticsEnabled, analyticsOwner, analyticsRange, groupAnalytics, parseAnalytics, shiftDay, type AnalyticsEvent } from "../lib/analytics";
import { analyticsHandler, analyticsThrottle } from "../lib/analyticsRoute";
import { getAnalyticsCatalog } from "../lib/analyticsCatalog";
const catalog = { paths: ["/", "/routines/test"], slugs: ["test"] };
const event: AnalyticsEvent = { kind: "view", resource: "/", source: "none", copyType: "none" };
const body = { events: [event] };
const req = (data: unknown = body, headers: Record<string, string> = {}, method = "POST") => new Request("https://copyroutines.com/api/analytics", { method, headers: { origin: "https://copyroutines.com", "sec-fetch-site": "same-origin", "content-type": "application/json", ...headers }, body: method === "POST" ? (typeof data === "string" ? data : JSON.stringify(data)) : undefined });
function fixture() { const calls: AnalyticsEvent[][] = []; let enabled = true, error = false; const handler = analyticsHandler({ enabled: () => enabled, origin: () => "https://copyroutines.com", catalog: () => catalog, throttle: analyticsThrottle(), record: async events => { calls.push(events); if (error) throw Error("synthetic"); return "accepted"; } }); return { handler, calls, disable: () => { enabled = false; }, error: () => { error = true; } }; }
test("analytics is off without explicit enable and owner; exact owner only", () => {
  assert.equal(analyticsEnabled({}), false); assert.equal(analyticsEnabled({ ANALYTICS_ENABLED: "1" }), false);
  assert.equal(analyticsEnabled({ ANALYTICS_ENABLED: "1", ANALYTICS_OWNER_ID: "owner" }), true);
  for (const user of [null, { id: "other" }]) assert.equal(analyticsOwner(user, "owner"), false);
  assert.equal(analyticsOwner({ id: "owner" }, ""), false); assert.equal(analyticsOwner({ id: "owner" }, "owner"), true);
});
test("Pacific buckets and inclusive windows survive DST transitions and UTC midnight", () => {
  assert.equal(analyticsDay(new Date("2026-10-23T00:00:00Z")), "2026-10-22");
  assert.equal(analyticsDay(new Date("2026-11-01T08:30:00Z")), "2026-11-01");
  assert.equal(analyticsDay(new Date("2026-11-01T09:30:00Z")), "2026-11-01");
  assert.deepEqual(analyticsRange(7, new Date("2026-10-23T12:00:00Z")), { start: "2026-10-17", end: "2026-10-23" });
  assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
});
test("strict finite dimensions exclude private paths, queries, payloads and unknown slugs", () => {
  assert.deepEqual(parseAnalytics(body, catalog), [event]);
  const invalid = [{ ...body, email: "private" }, { events: [] }, { events: Array(21).fill(event) }, { events: [{ ...event, text: "private" }] }, ...["/account", "/?token=x", "/#private", "/unknown"].map(resource => ({ events: [{ ...event, resource }] })), { events: [{ ...event, kind: "copy", resource: "hidden", copyType: "task" }] }, { events: [{ ...event, source: "google" }] }, { events: [{ ...event, kind: "entrance", source: "none" }] }];
  for (const value of invalid) assert.equal(parseAnalytics(value, catalog), null);
  assert.ok(parseAnalytics({ events: [{ kind: "copy", resource: "test", source: "none", copyType: "task" }] }, catalog));
  assert.ok(parseAnalytics({ events: [{ ...event, kind: "entrance", source: "ai" }] }, catalog));
});
test("published catalog excludes account, login, library and hidden content", () => {
  const c = getAnalyticsCatalog(); assert.ok(c.slugs.length >= 88);
  for (const p of ["/login", "/account", "/library", "/owner/analytics", "/api/auth/verify"]) assert.equal(c.paths.includes(p), false);
  assert.equal(new Set(c.paths).size, c.paths.length);
});
test("batch grouping and cap configuration are bounded", () => {
  assert.deepEqual(groupAnalytics([event, event]), [{ ...event, count: 2 }]);
  assert.equal(analyticsCap("100"), 100); for (const s of ["99", "100001", "NaN", "1.5", ""]) assert.equal(analyticsCap(s), 10000);
});
test("disabled collection never accesses storage, even malformed requests", async () => { const f = fixture(); f.disable(); assert.equal((await f.handler(req("garbage"))).status, 204); assert.equal(f.calls.length, 0); });
test("same-origin JSON only; bots, methods, forged origins and missing Fetch Metadata rejected before DB", async () => {
  const f = fixture();
  for (const headers of ([{ origin: "https://evil.invalid" }, { origin: "" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "" }] as Record<string, string>[])) assert.equal((await f.handler(req(body, headers))).status, 403);
  assert.equal((await f.handler(req(body, { "content-type": "text/plain" }))).status, 415);
  assert.equal((await f.handler(req(body, {}, "GET"))).status, 405);
  assert.equal((await f.handler(req(body, { "user-agent": "Googlebot" }))).status, 204);
  assert.equal(f.calls.length, 0);
});
test("oversized bytes and arbitrary properties never reach storage", async () => {
  const f = fixture(); assert.equal((await f.handler(req("a".repeat(8193)))).status, 413);
  assert.equal((await f.handler(req("💡".repeat(3000)))).status, 413);
  assert.equal((await f.handler(req({ ...body, private: "x" }))).status, 400);
  assert.equal((await f.handler(req("not json"))).status, 400); assert.equal(f.calls.length, 0);
});
test("accepted route is no-store and outage returns unavailable without payload logging", async () => {
  const f = fixture(); const result = await f.handler(req()); assert.equal(result.status, 204); assert.equal(result.headers.get("cache-control"), "private, no-store"); assert.deepEqual(f.calls, [[event]]);
  f.error(); assert.equal((await f.handler(req())).status, 503);
});
test("in-memory load shedding resets by minute and has no identity dimension", () => { const gate = analyticsThrottle(2); assert.equal(gate(60000), true); assert.equal(gate(60001), true); assert.equal(gate(60002), false); assert.equal(gate(120000), true); });
test("owner page authorizes before report access and disables caching/indexing", () => {
  const code = fs.readFileSync("app/owner/analytics/page.tsx", "utf8");
  assert.ok(code.indexOf("if (!allowed) notFound()") < code.indexOf("report = await readAnalytics"));
  assert.match(code, /dynamic = "force-dynamic"/); assert.match(code, /revalidate = 0/); assert.match(code, /index: false/);
});
test("migration is additive and builds do not execute migrations", () => {
  const sql = fs.readFileSync("prisma/manual-migrations/20261023_aggregate_analytics.sql", "utf8");
  assert.equal((sql.match(/CREATE TABLE/g) ?? []).length, 3); assert.doesNotMatch(sql, /DROP|ALTER TABLE|User|Session|Purchase/);
  assert.doesNotMatch(fs.readFileSync("scripts/vercel-build.sh", "utf8"), /prisma (db push|migrate)/);
});

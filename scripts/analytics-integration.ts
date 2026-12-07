/** Destructive fixtures are allowed ONLY in an explicitly named loopback test database. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { prisma } from "../lib/db";
import { cleanupAnalytics, readAnalytics, recordAnalytics } from "../lib/analyticsStore";
import { analyticsDay, shiftDay, type AnalyticsEvent } from "../lib/analytics";
async function main() {
const url = new URL(process.env.DATABASE_URL || "http://invalid");
if (url.hostname !== "127.0.0.1" || url.pathname !== "/analytics_fixture" || process.env.ANALYTICS_FIXTURE !== "1") throw Error("Disposable loopback fixture database required");
const day = new Date("2026-10-23T12:00:00Z");
const view: AnalyticsEvent = { kind: "view", resource: "/", source: "none", copyType: "none" };
async function reset() { await prisma.analyticsCounter.deleteMany(); await prisma.analyticsDay.deleteMany(); await prisma.analyticsState.deleteMany(); }
await reset(); process.env.ANALYTICS_DAILY_CAP = "100";
const outcomes = await Promise.all(Array.from({ length: 30 }, () => recordAnalytics(Array.from({ length: 5 }, () => view), day)));
assert.equal(outcomes.filter(r => r === "accepted").length, 20);
assert.equal((await prisma.analyticsDay.findUniqueOrThrow({ where: { day: analyticsDay(day) } })).accepted, 100);
assert.equal((await prisma.analyticsCounter.findMany()).reduce((n, r) => n + r.count, 0), 100);
assert.equal((await prisma.analyticsDay.findMany())[0].capped, true);
console.log("PASS PostgreSQL 30 concurrent batches: cap100, exactly100 counted, atomic increments");
await reset();
await assert.rejects(recordAnalytics([view, { ...view, kind: "invalid" } as unknown as AnalyticsEvent], day));
assert.equal(await prisma.analyticsCounter.count(), 0); assert.equal(await prisma.analyticsDay.count(), 0);
console.log("PASS PostgreSQL constraint failure rolls back counters and budget together");
await recordAnalytics([view], new Date("2026-07-01T12:00:00Z"));
await recordAnalytics([view], day);
assert.equal(await prisma.analyticsCounter.count(), 1);
const retainedDay = shiftDay(analyticsDay(day), -89);
await prisma.analyticsCounter.create({ data: { ...view, day: retainedDay, count: 1 } });
await prisma.analyticsState.update({ where: { id: "site" }, data: { lastCleanupDay: "2026-10-22" } });
await cleanupAnalytics(day);
assert.equal(await prisma.analyticsCounter.count(), 2);
console.log("PASS PostgreSQL retention drops older dates and preserves90th calendar date");
const user = await prisma.user.create({ data: { email: "owner@example.invalid" } });
const other = await prisma.user.create({ data: { email: "other@example.invalid" } });
await prisma.routineState.createMany({ data: [{ userId: user.id, slug: "daily-word-and-idea", pinned: true }, { userId: other.id, slug: "daily-word-and-idea", pinned: true }, { userId: other.id, slug: "hidden-routine", pinned: true }] });
const report = await readAnalytics(90, ["daily-word-and-idea"], day);
assert.deepEqual(report.saves, [{ slug: "daily-word-and-idea", count: 2 }]); assert.doesNotMatch(JSON.stringify(report), /example.invalid|userId/);
console.log("PASS saved counts aggregate published slugs, not identities or daily new saves");
const ownerToken = crypto.randomBytes(32).toString("hex"), otherToken = crypto.randomBytes(32).toString("hex");
for (const [u, t] of [[user, ownerToken], [other, otherToken]] as const) await prisma.session.create({ data: { userId: u.id, tokenHash: crypto.createHash("sha256").update(t).digest("hex"), expiresAt: new Date(Date.now() + 600000) } });
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "-p", "3097"], { env: { ...process.env, ANALYTICS_ENABLED: "1", ANALYTICS_OWNER_ID: user.id, APP_URL: "http://127.0.0.1:3097" }, stdio: ["ignore", "ignore", "pipe"] });
let ready = false;
try {
  for (let i = 0; i < 60; i++) { try { const r = await fetch("http://127.0.0.1:3097/"); if (r.ok) { ready = true; break; } } catch { /* wait */ } await new Promise(r => setTimeout(r, 250)); }
  assert.ok(ready, "local app starts");
  for (const token of ["", otherToken]) { const r = await fetch("http://127.0.0.1:3097/owner/analytics", { headers: { cookie: token ? `cr_session=${token}` : "" } }); assert.equal(r.status, 404); }
  const owner = await fetch("http://127.0.0.1:3097/owner/analytics?days=7", { headers: { cookie: `cr_session=${ownerToken}` } });
  assert.equal(owner.status, 200); assert.match(owner.headers.get("cache-control") || "", /private.*no-store/); assert.match(await owner.text(), /Site activity/);
  const api = await fetch("http://127.0.0.1:3097/api/analytics", { method: "POST", headers: { "content-type": "application/json", origin: "http://127.0.0.1:3097", "sec-fetch-site": "same-origin", "user-agent": "Synthetic integration fixture" }, body: JSON.stringify({ events: [view] }) }); assert.equal(api.status, 204);
  console.log("PASS real Next server: anonymous/non-owner404, owner200private/no-store, same-origin API204");
} finally { server.kill("SIGTERM"); await prisma.$disconnect(); }

}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());

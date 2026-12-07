import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildPageActivity, type ActivityCounter } from "../lib/analyticsPageActivity";
import AnalyticsPageActivity from "../components/AnalyticsPageActivity";
import { getAnalyticsCatalog } from "../lib/analyticsCatalog";

const catalog = { paths: ["/", "/routines/a", "/guides/b"], slugs: ["a"] };
const titles = new Map([["/routines/a", "Routine A"], ["/guides/b", "Guide B"]]);
const range = { start: "2026-10-22", end: "2026-10-28" };
const row = (kind: string, resource: string, count: number, copyType = "none", day = "2026-10-27"): ActivityCounter => ({ day, kind, resource, count, copyType });
const fixture = [row("view", "/routines/a", 5), row("entrance", "/routines/a", 2), row("copy", "a", 2, "task"), row("copy", "a", 1, "setup"), row("view", "/guides/b", 3), row("entrance", "/guides/b", 1), row("view", "/", 1)];

test("canonical page grouping reconciles every supported counter without duplicating copies", () => {
  const rows = buildPageActivity(fixture, catalog, titles, range);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.find(r => r.path === "/routines/a"), { path: "/routines/a", title: "Routine A", routine: true, views: 5, entrances: 2, taskCopies: 2, setupCopies: 1, unclassifiedCopies: 0 });
  assert.equal(rows.reduce((n, r) => n + r.views, 0), 9);
  assert.equal(rows.reduce((n, r) => n + r.entrances, 0), 3);
  assert.equal(rows.reduce((n, r) => n + r.taskCopies + r.setupCopies + r.unclassifiedCopies, 0), 3);
});
test("separate sources, days and copy types accumulate within the same page", () => {
  const rows = buildPageActivity([...fixture, row("entrance", "/routines/a", 4, "none", "2026-10-28"), row("copy", "a", 3, "task", "2026-10-22")], catalog, titles, range);
  assert.equal(rows[0].entrances, 6); assert.equal(rows[0].taskCopies, 5);
});
test("date window includes boundaries, excludes outside days, does not mutate inputs", () => {
  const input = [row("view", "/", 1, "none", range.start), row("view", "/", 2, "none", range.end), row("view", "/", 99, "none", "2026-10-21"), row("view", "/", 99, "none", "2026-10-29")];
  const original = JSON.stringify(input); assert.equal(buildPageActivity(input, catalog, titles, range)[0].views, 3); assert.equal(JSON.stringify(input), original);
});
test("unknown or malformed resources stay redacted while their totals survive", () => {
  const counters = [row("view", "/routines/a?email=secret", 4), row("entrance", "/retired", 3), row("copy", "retired", 2, "task"), row("copy", "a", 1, "unexpected")];
  const rows = buildPageActivity(counters, catalog, titles, range);
  assert.equal(rows.at(-1)?.path, null); assert.equal(rows.at(-1)?.views, 4); assert.equal(rows.at(-1)?.taskCopies, 2);
  const html = renderToStaticMarkup(createElement(AnalyticsPageActivity, { rows, measured: true, range }));
  assert.ok(!html.includes("secret") && !html.includes("/retired")); assert.match(html, /Unclassified copies/);
  assert.equal(rows.reduce((n, r) => n + r.taskCopies + r.setupCopies + r.unclassifiedCopies, 0), 3);
});
test("guide rows have N/A copies and never synthesize guide copy observations", () => {
  const rows = buildPageActivity([row("view", "/guides/b", 3), row("copy", "/guides/b", 1, "task")], catalog, titles, range);
  assert.equal(rows[0].routine, false); assert.equal(rows[0].taskCopies, 0); assert.equal(rows[1].path, null);
  const html = renderToStaticMarkup(createElement(AnalyticsPageActivity, { rows: rows.slice(0, 1), measured: true, range }));
  assert.equal((html.match(/>N\/A</g) ?? []).length, 2);
});
test("copy-only routines remain visible; unobserved catalog pages are not invented as zero", () => {
  const rows = buildPageActivity([row("copy", "a", 1, "task")], catalog, titles, range);
  assert.equal(rows.length, 1); assert.equal(rows[0].views, 0); assert.equal(rows[0].taskCopies, 1);
  assert.deepEqual(buildPageActivity([], catalog, titles, range), []);
});
test("unavailable baseline and measured empty window are clearly different states", () => {
  const unavailable = renderToStaticMarkup(createElement(AnalyticsPageActivity, { rows: [], measured: false }));
  const empty = renderToStaticMarkup(createElement(AnalyticsPageActivity, { rows: [], measured: true, range }));
  assert.match(unavailable, /Page activity unavailable/); assert.ok(!unavailable.includes("<table"));
  assert.match(empty, /No page activity recorded in this window/);
  assert.match(empty, /today’s partial day/); assert.match(empty, /synthetic/);
});
test("presentation provides accessible table, safe catalog links and separate copy totals", () => {
  const html = renderToStaticMarkup(createElement(AnalyticsPageActivity, { rows: buildPageActivity(fixture, catalog, titles, range), measured: true, range }));
  assert.match(html, /tabindex="0"/); assert.match(html, /scope="row"/); assert.match(html, /<caption>/);
  assert.match(html, /href="\/routines\/a"/); assert.match(html, /Task copies/); assert.match(html, /Setup copies/);
  assert.match(html, /not a visitor conversion funnel/); assert.match(html, /no per-page correction is inferred/);
});
test("real catalog contains newly released pages and copy slugs resolve exactly", () => {
  const real = getAnalyticsCatalog();
  for (const slug of ["daily-sports-viewing-brief", "school-notices-to-weekly-checklist"]) {
    const rows = buildPageActivity([row("copy", slug, 1, "task")], real, new Map(), range);
    assert.equal(rows[0].path, `/routines/${slug}`); assert.equal(rows[0].routine, true);
  }
  assert.ok(real.paths.includes("/guides/spoiler-free-sports-viewing-brief"));
});
test("owner gate precedes all report reads and page grouping; no client or tracker integration", () => {
  const source = readFileSync("app/owner/analytics/page.tsx", "utf8");
  assert.ok(source.indexOf("if (!allowed) notFound()") < source.indexOf("await readAnalytics("));
  assert.ok(source.indexOf("if (!allowed) notFound()") < source.indexOf("buildPageActivity(report"));
  assert.match(source, /export const dynamic = "force-dynamic"/); assert.match(source, /export const revalidate = 0/);
  assert.match(source, /Current saves:.*snapshot now, not new saves in this period/);
  const component = readFileSync("components/AnalyticsPageActivity.tsx", "utf8");
  assert.doesNotMatch(component, /use client|fetch\(|recordAnalytics|sendBeacon/);
});

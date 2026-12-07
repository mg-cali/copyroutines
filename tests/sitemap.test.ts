import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSitemap } from "../app/sitemap";
import { getRoutines } from "../lib/content";
import { getGuides } from "../lib/guides";
import { NOTHING_TO_CONNECT_PATH } from "../lib/collections";
import { SITE_URL } from "../lib/site";

const env = "production";

test("sitemap preserves every public canonical URL without adding hidden content", () => {
  const expected = [
    "/", "/routines", "/guides", "/collections", NOTHING_TO_CONNECT_PATH,
    "/faq", "/privacy", "/terms", "/refunds", "/contact",
    ...getRoutines().map((routine) => `/routines/${routine.slug}`),
    ...getGuides(env).map((guide) => `/guides/${guide.slug}`),
  ].map((path) => SITE_URL + path).sort();
  const actual = buildSitemap(env).map((entry) => entry.url).sort();
  assert.deepEqual(actual, expected);
  assert.equal(new Set(actual).size, actual.length);
  assert.equal(actual.length, 110);
  assert.ok(!actual.some((url) => url.endsWith("/guides/placeholder-sample")));
});

test("only guides and their index have source-backed modification dates", () => {
  const guides = getGuides(env);
  const expected = new Map(guides.map((guide) => [
    `${SITE_URL}/guides/${guide.slug}`, `${guide.updated}T00:00:00.000Z`,
  ]));
  expected.set(`${SITE_URL}/guides`, [...expected.values()].sort().at(-1)!);
  for (const entry of buildSitemap(env)) {
    if (expected.has(entry.url)) {
      assert.ok(entry.lastModified instanceof Date);
      assert.equal(entry.lastModified.toISOString(), expected.get(entry.url));
    } else {
      assert.equal(Object.hasOwn(entry, "lastModified"), false, entry.url);
    }
  }
});

test("sitemap values are identical under different system dates", (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: new Date("2026-10-23T00:00:00Z") });
  const first = buildSitemap(env);
  context.mock.timers.setTime(new Date("2030-01-01T12:00:00Z").getTime());
  assert.deepEqual(buildSitemap(env), first);
});

test("guide index omits its date when there are no published guides", () => {
  const sitemap = buildSitemap(env, []);
  const index = sitemap.find((entry) => entry.url === `${SITE_URL}/guides`)!;
  assert.equal(Object.hasOwn(index, "lastModified"), false);
  assert.ok(sitemap.every((entry) => !Object.hasOwn(entry, "lastModified")));
});

test("guide index uses the latest editorial date regardless of input order", () => {
  const template = getGuides(env)[0];
  const guides = [
    { ...template, slug: "older", updated: "2026-10-16" },
    { ...template, slug: "newer", updated: "2026-10-22" },
  ];
  const index = buildSitemap(env, guides).find((entry) => entry.url === `${SITE_URL}/guides`)!;
  assert.equal((index.lastModified as Date).toISOString(), "2026-10-22T00:00:00.000Z");
});

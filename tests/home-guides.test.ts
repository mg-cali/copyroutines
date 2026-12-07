import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getGuides, type Guide } from "../lib/guides";
import { HOMEPAGE_GUIDE_SLUGS, selectHomepageGuides } from "../lib/homeGuides";

function guide(slug: string, draft = false): Guide {
  return {
    slug, draft, title: slug, description: "Unchanged guide description", updated: "2026-10-22",
    routines: [], packs: [], body: [],
  };
}

test("homepage leads with the three existing production guides in curated order", () => {
  const published = getGuides("production");
  const selected = selectHomepageGuides([...published].reverse());
  assert.deepEqual(selected.map(item => item.slug), [...HOMEPAGE_GUIDE_SLUGS]);
  for (const item of selected) {
    assert.equal(item.draft, false);
    assert.strictEqual(item, published.find(original => original.slug === item.slug));
  }
  const home = readFileSync("app/page.tsx", "utf8");
  assert.match(home, /selectHomepageGuides\(getGuides\("production"\)\)/);
});

test("homepage order is independent of guide titles and update dates", () => {
  const input = [guide("newer-guide"), ...HOMEPAGE_GUIDE_SLUGS.map(slug => guide(slug)).reverse()];
  input[0].updated = "2026-10-24";
  input[0].title = "A newer guide";
  const original = structuredClone(input);
  const selected = selectHomepageGuides(input);
  assert.deepEqual(selected.map(item => item.slug), [...HOMEPAGE_GUIDE_SLUGS]);
  assert.deepEqual(input, original, "selection does not mutate source guides or their metadata");
});

test("a missing featured guide is skipped and filled from the remaining published order", () => {
  const input = [
    guide("fallback-first"), guide(HOMEPAGE_GUIDE_SLUGS[2]),
    guide("fallback-second"), guide(HOMEPAGE_GUIDE_SLUGS[0]),
  ];
  assert.deepEqual(selectHomepageGuides(input).map(item => item.slug), [
    HOMEPAGE_GUIDE_SLUGS[0], HOMEPAGE_GUIDE_SLUGS[2], "fallback-first",
  ]);
});

test("unpublished featured and fallback guides never become homepage cards", () => {
  const input = [
    guide(HOMEPAGE_GUIDE_SLUGS[0], true), guide("unpublished-fallback", true),
    guide("published-fallback"), guide(HOMEPAGE_GUIDE_SLUGS[2]), guide(HOMEPAGE_GUIDE_SLUGS[1]),
  ];
  assert.deepEqual(selectHomepageGuides(input).map(item => item.slug), [
    HOMEPAGE_GUIDE_SLUGS[1], HOMEPAGE_GUIDE_SLUGS[2], "published-fallback",
  ]);
});

test("an unavailable featured set falls back to at most three unique published guides", () => {
  const first = guide("first");
  const input = [first, first, guide("second"), guide("third"), guide("fourth")];
  assert.deepEqual(selectHomepageGuides(input).map(item => item.slug), ["first", "second", "third"]);
});

test("empty or short published catalogs return only existing cards", () => {
  assert.deepEqual(selectHomepageGuides([]), []);
  assert.deepEqual(selectHomepageGuides([guide("unpublished", true)]), []);
  const only = guide(HOMEPAGE_GUIDE_SLUGS[1]);
  assert.deepEqual(selectHomepageGuides([only]), [only]);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Home from "../app/page";
import { FEATURED_ROUTINE_SLUGS } from "../lib/discovery";
import { RoutineCard } from "../components/RoutineCard";
import { GuideCard } from "../components/Guides";
import { getRoutines } from "../lib/content";
import { getGuides } from "../lib/guides";

const obsoleteBadge = />\s*Free(?:\s+routine)?\s*</i;

test("homepage starter cards have no free labels and retain honest example/site information", () => {
  const html = renderToStaticMarkup(createElement(Home));
  assert.equal((html.match(/class="starter-card"/g) ?? []).length, 3);
  assert.doesNotMatch(html, obsoleteBadge);
  assert.doesNotMatch(html, /not actual test outputs/i);
  assert.match(html, /Illustrative results to help you choose a routine/);
  assert.match(html, /ILLUSTRATIVE RESULT/);
  assert.match(html, /90 free routines/);
  assert.match(html, /No signup needed/);
  assert.match(html, /See what you could get/);
  assert.match(html, /discoveries/);
  const starters = [...html.matchAll(/<a\b(?=[^>]*class="starter-card")[^>]*href="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(starters, FEATURED_ROUTINE_SLUGS.map(slug => "/routines/" + slug));
  const discovery = [...html.matchAll(/<a\b(?=[^>]*class="[^"]*\brcard\b[^"]*")[^>]*href="([^"]+)"/g)].map(match => match[1]);
  assert.equal(discovery.length, 6);
  assert.equal(new Set(discovery).size, 6);
  assert.ok(discovery.every(href => !starters.includes(href)));
  assert.match(html, /Some picks may carry over/);
});

test("all public shared routine and guide cards omit obsolete free badges", () => {
  for (const r of getRoutines()) {
    for (const grouped of [true, false]) {
      const html = renderToStaticMarkup(createElement(RoutineCard, { r, grouped }));
      assert.doesNotMatch(html, obsoleteBadge, r.slug);
      assert.match(html, new RegExp("/routines/" + r.slug));
    }
  }
  for (const guide of getGuides("production")) {
    assert.doesNotMatch(renderToStaticMarkup(createElement(GuideCard, { guide })), obsoleteBadge, guide.slug);
  }
});

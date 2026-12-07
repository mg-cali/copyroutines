import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { socialMetadata, SOCIAL_IMAGE } from "../lib/socialMetadata";
import { SITE_URL } from "../lib/site";

test("shared social metadata uses an absolute static large-image card", () => {
  const m = socialMetadata("Route title", "Route description");
  assert.equal(SOCIAL_IMAGE.url, `${SITE_URL}/social-share.png`);
  assert.deepEqual(m.openGraph, { siteName: "CopyRoutines", title: "Route title", description: "Route description", images: [SOCIAL_IMAGE] });
  assert.deepEqual(m.twitter, { card: "summary_large_image", title: "Route title", description: "Route description", images: [{ url: SOCIAL_IMAGE.url, alt: SOCIAL_IMAGE.alt }] });
  const png = readFileSync("public/social-share.png");
  assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
  assert.ok(png.length < 300_000);
});

test("home and every child Open Graph override retain the shared image", () => {
  for (const path of ["app/layout.tsx", "app/routines/[slug]/page.tsx", "app/guides/[slug]/page.tsx", "app/guides/page.tsx", "app/collections/nothing-to-connect/page.tsx"]) {
    const src = readFileSync(path, "utf8");
    assert.match(src, /\.\.\.socialMetadata\(/, path);
    assert.match(src, /openGraph:\s*\{\s*\.\.\.socialMetadata\([^\n]+\)\.openGraph/, path);
  }
});

test("routine and guide Twitter cards use their own title and description", () => {
  for (const path of ["app/routines/[slug]/page.tsx", "app/guides/[slug]/page.tsx"]) {
    assert.match(readFileSync(path, "utf8"), /\.\.\.socialMetadata\(title, description\)/);
  }
});

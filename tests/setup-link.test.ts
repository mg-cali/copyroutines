import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getRoutine, type Routine } from "../lib/content";
import { resolveSetupLink, setupLinkFor } from "../lib/setupLink";
import { GET } from "../app/r/[slug]/route";

test("setup links resolve published routines without a token or signing secret", async () => {
  const prior = process.env.SETUP_LINK_SECRET;
  delete process.env.SETUP_LINK_SECRET;
  try {
    for (const slug of ["daily-word-and-idea", "morning-day-brief"]) {
      assert.equal((await resolveSetupLink(slug))?.slug, slug);
      assert.equal((await resolveSetupLink(slug, "old-or-invalid-token"))?.slug, slug);
    }
  } finally {
    if (prior === undefined) delete process.env.SETUP_LINK_SECRET;
    else process.env.SETUP_LINK_SECRET = prior;
  }
});

test("tokenless links require no buyer credentials and preserve legacy call compatibility", async () => {
  const r = getRoutine("morning-day-brief")!;
  const link = await setupLinkFor(r);
  assert.ok(link);
  assert.ok(link.endsWith(`/r/${r.slug}`));
  assert.ok(!link.includes("?k="));
  assert.equal(await setupLinkFor("", r), link);
  assert.equal(await setupLinkFor("former-buyer@example.com", r), link);
});

test("hidden and unknown routines still have no setup link", async () => {
  const hidden = JSON.parse(fs.readFileSync("content/routines/tomorrow-at-a-glance.json", "utf8")) as Routine;
  assert.equal(await setupLinkFor(hidden), null);
  assert.equal(await resolveSetupLink(hidden.slug), null);
  assert.equal(await resolveSetupLink(hidden.slug, "legacy-token"), null);
  assert.equal(await resolveSetupLink("not-a-real-routine"), null);
});

test("legacy /r/ route serves full public setup with or without an old token", async () => {
  const slug = "morning-day-brief";
  for (const query of ["", "?k=expired-or-invalid-token"]) {
    const response = await GET(new Request(`https://copyroutines.com/r/${slug}${query}`), { params: Promise.resolve({ slug }) });
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.ok(html.includes("Routine setup card"));
    assert.ok(html.includes("This is a single run"));
    assert.ok(html.includes("<h2>Task text (what runs each time)</h2>"));
    assert.ok(!html.includes("Private setup link"));
    assert.ok(!html.includes("Don't share it"));
  }
});

test("legacy setup route preserves safe customized schedules", async () => {
  const slug = "morning-day-brief";
  const when = "Every weekday at 6:30 AM";
  const response = await GET(new Request(`https://copyroutines.com/r/${slug}?when=${encodeURIComponent(when)}`), { params: Promise.resolve({ slug }) });
  assert.equal(response.status, 200);
  assert.ok((await response.text()).includes(`<dd>${when}</dd>`));
});

test("legacy setup route returns 404 instead of exposing unpublished content", async () => {
  for (const slug of ["tomorrow-at-a-glance", "not-a-real-routine"]) {
    const response = await GET(new Request(`https://copyroutines.com/r/${slug}?k=legacy-token`), { params: Promise.resolve({ slug }) });
    assert.equal(response.status, 404);
    assert.equal(await response.text(), "Not found");
  }
});

test("on-demand setup links do not ask for a schedule even with a timing query", async () => {
 const slug = "back-from-time-off-brief";
 const res = await GET(new Request("https://copyroutines.com/r/" + slug + "?when=Every%20day"), {params: Promise.resolve({slug})});
 const html = await res.text();
 assert.match(html, /on-demand use without a schedule/);
 assert.doesNotMatch(html, /create a scheduled task|<dd>Every day<\/dd>/);
});

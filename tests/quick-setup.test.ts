import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getRoutine, getRoutines, type Routine } from "../lib/content";
import { assistantPhrase, hasAssistantSetup } from "../lib/assistantSetup";
import { buildQuickSetupPhrase, connectFirstLabel, phraseUrlFor, setupUrlWithWhen } from "../lib/quickSetup";
import { assertPayloadSafe, canExposeSetup, toQuickSetupPayload } from "../lib/quickSetupServer";
import { needsFor } from "../lib/compat";
import { GET } from "../app/api/library/setup/route";

test("connectFirstLabel uses Google branding when email/calendar needed", () => {
  assert.equal(connectFirstLabel("your email and calendar", needsFor("morning-day-brief")), "Gmail and Google Calendar");
  assert.equal(connectFirstLabel("Gmail", needsFor("morning-inbox-triage")), "Gmail");
  const r = getRoutine("daily-word-and-idea")!;
  assert.equal(connectFirstLabel(r.connect ?? "", needsFor(r.slug)), r.connect?.trim() || "Nothing to connect");
});

test("buildQuickSetupPhrase uses public URL, filled details and ask-me instructions", () => {
  const r = getRoutine("daily-word-and-idea")!;
  const blank = buildQuickSetupPhrase(r.slug, r.prompt, {});
  assert.ok(blank.includes(`https://copyroutines.com/routines/${r.slug}`));
  assert.ok(!blank.includes("?k="));
  assert.ok(blank.includes("ask me for each one"));
  assert.ok(!blank.includes("test run"));
  assert.ok(blank.includes("show me the task's name, schedule and instructions"));
  const filled = buildQuickSetupPhrase(r.slug, r.prompt, { FIELD: "astronomy" });
  assert.ok(filled.includes("[FIELD] = astronomy"));
  assert.equal(filled, assistantPhrase(r.slug, r.prompt, { FIELD: "astronomy" }));
});

test("formerly paid routines use public setup without a private link", () => {
  const r = getRoutine("morning-day-brief")!;
  const p = buildQuickSetupPhrase(r.slug, "Brief for [ROLE].", { ROLE: "founder" });
  assert.ok(p.startsWith(`Read https://copyroutines.com/routines/${r.slug} `));
  assert.ok(p.includes("[ROLE] = founder"));
  assert.ok(!p.includes("?k="));
  assert.equal(phraseUrlFor(r.slug, null, r.access), `https://copyroutines.com/routines/${r.slug}`);
});

test("customized when appears in the phrase and public setup URL", () => {
  const r = getRoutine("daily-word-and-idea")!;
  const when = "Every weekday at 6:30 AM";
  const base = buildQuickSetupPhrase(r.slug, r.prompt, {});
  const custom = buildQuickSetupPhrase(r.slug, r.prompt, {}, { when });
  assert.ok(base.includes("schedule from its setup card"));
  assert.ok(custom.includes("schedule it for every weekday at 6:30 AM"));
  const url = "https://copyroutines.com/r/morning-day-brief";
  assert.equal(setupUrlWithWhen(url, when), `${url}?when=Every%20weekday%20at%206%3A30%20AM`);
  assert.equal(setupUrlWithWhen(`${url}?existing=1`, when), `${url}?existing=1&when=Every%20weekday%20at%206%3A30%20AM`);
  assert.equal(setupUrlWithWhen(url, null), url);
});

test("all published assistant setups are public while hidden routines stay unavailable", () => {
  for (const r of getRoutines()) assert.equal(canExposeSetup(r), hasAssistantSetup(r.slug), r.slug);
  const hidden = JSON.parse(fs.readFileSync("content/routines/tomorrow-at-a-glance.json", "utf8")) as Routine;
  assert.equal(canExposeSetup(hidden), false);
  assert.equal(canExposeSetup({ ...hidden, slug: "not-a-real-routine" }), false);
});

test("every public payload includes full content without buyer credentials", () => {
  for (const r of getRoutines()) {
    const payload = toQuickSetupPayload(r);
    assert.equal(payload.setupUrl, null);
    assert.equal(payload.access, "free");
    assert.equal(payload.prompt, r.prompt);
    assert.deepEqual(payload.instructions, r.instructions);
    assertPayloadSafe(payload);
    assert.equal(phraseUrlFor(payload.slug, payload.setupUrl, payload.access), `https://copyroutines.com/routines/${r.slug}`);
  }
  assert.equal(toQuickSetupPayload(getRoutine("morning-day-brief")!).connectFirst, "Gmail and Google Calendar");
});

test("public payload safety assertion rejects private setup links", () => {
  const payload = toQuickSetupPayload(getRoutine("morning-day-brief")!);
  assert.throws(() => assertPayloadSafe({ ...payload, setupUrl: "https://copyroutines.com/r/morning-day-brief?k=old-token" }));
});

test("setup API returns complete formerly paid content without a session", async () => {
  const r = getRoutine("morning-day-brief")!;
  const response = await GET(new Request(`https://copyroutines.com/api/library/setup?slug=${r.slug}`));
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.prompt, r.prompt);
  assert.deepEqual(payload.instructions, r.instructions);
  assert.equal(payload.access, "free");
  assert.equal(payload.setupUrl, null);
});

test("setup API returns 404 for missing, unknown or unpublished routines", async () => {
  for (const slug of ["", "not-a-real-routine", "tomorrow-at-a-glance"]) {
    const response = await GET(new Request(`https://copyroutines.com/api/library/setup?slug=${slug}`));
    assert.equal(response.status, 404, slug);
  }
});

test("on-demand phrase from quick setup never schedules", () => {
  const r = getRoutine("back-from-time-off-brief")!;
  const p = buildQuickSetupPhrase(r.slug, r.prompt, {}, { onDemand: true });
  assert.ok(p.includes("don't schedule it"));
  assert.ok(!p.includes("test run"));
});

test("every published routine with assistant setup builds a non-empty public phrase", () => {
  for (const r of getRoutines()) {
    if (!hasAssistantSetup(r.slug)) continue;
    const onDemand = /^on demand/i.test(r.schedule);
    const p = buildQuickSetupPhrase(r.slug, r.prompt, {}, { onDemand });
    assert.ok(p.length > 80, r.slug);
    assert.ok(p.includes(`routines/${r.slug}`), r.slug);
    assert.ok(!p.includes("?k="), r.slug);
  }
});

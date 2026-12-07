import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseSchedule, buildPrompt, placeholders, schedSentence } from "../lib/customize";

const all = fs.readdirSync("content/routines").map((f) => JSON.parse(fs.readFileSync(`content/routines/${f}`, "utf8")));
test("schedule field parses for the setup card; task text is never rewritten with a schedule", () => {
  const fixed: string[] = [];
  for (const r of all) {
    const s = parseSchedule(r.schedule);
    if (/^On demand/i.test(r.schedule)) {
      assert.equal(s, null, r.slug);
      assert.equal(buildPrompt(r.prompt, null, {}), r.prompt, r.slug);
      continue;
    }
    if (!s) { fixed.push(r.slug); continue; }
    const rebuilt = buildPrompt(r.prompt, s, { days: s.days, time: s.time });
    assert.equal(rebuilt, r.prompt, r.slug);
  }
  console.log("fixed:", fixed.join(", "));
  assert.ok(fixed.length < 12); // nonstandard recurrences can't be rescheduled in the customizer
});
test("sentence", () => {
  assert.equal(schedSentence(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], "07:00"), "Every weekday at 7:00 AM");
  assert.equal(schedSentence(["Monday", "Thursday"], "13:05"), "Every Monday and Thursday at 1:05 PM");
});
test("placeholders", () => {
  const p = placeholders("x [TOWN] y [TOPIC 2] (optional) [GROUP, e.g. \"Ava\"] [e.g. mid-level]");
  assert.deepEqual(p.map((x) => x.label), ["TOWN", "TOPIC 2", "GROUP"]);
  assert.equal(buildPrompt("in [TOWN].", null, { values: { "[TOWN]": "Austin" } }), "in Austin.");
});

import { loadValues, saveValues } from "../lib/prefs";
import { insertAfterOpening } from "../lib/customize";
test("customizer values are isolated per routine; shared labels fill across", () => {
  const m = new Map<string, string>(); const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  assert.ok(saveValues(s, "topic-watch", "topic-watch", { "TOPIC 1": "AI", TOWN: "Austin" }));
  // Navigation: component now shows routine B but still holds A's values and A's loadedFor -> must not save.
  assert.equal(saveValues(s, "daily-word-and-idea", "topic-watch", { "TOPIC 1": "AI" }), false);
  // Shared TOWN is available on other routines; TOPIC 1 from A also lands via shared map.
  assert.equal(loadValues(s, "daily-word-and-idea").TOWN, "Austin");
  assert.deepEqual(loadValues(s, "topic-watch").TOWN, "Austin");
  assert.equal(loadValues(s, "topic-watch")["TOPIC 1"], "AI");
  // Per-routine override wins over shared.
  assert.ok(saveValues(s, "daily-word-and-idea", "daily-word-and-idea", { TOWN: "Denver", FIELD: "astronomy" }));
  assert.equal(loadValues(s, "daily-word-and-idea").TOWN, "Denver");
  // Old prefs key is ignored for values.
  m.set("cr_prefs_v1", JSON.stringify({ values: { FIELD: "x" } }));
  assert.equal(loadValues(s, "daily-word-and-idea").FIELD, "astronomy");
});
test("service line placement", () => {
  assert.equal(insertAfterOpening("Every day at 8:00 AM, do X.\n- a\n- b", "L"), "Every day at 8:00 AM, do X.\nL\n- a\n- b");
  assert.equal(insertAfterOpening("Every day, from my list:\n[MY LIST]\nIf unfilled, stop.\n\nMore", "L"), "Every day, from my list:\n[MY LIST]\nIf unfilled, stop.\nL\n\nMore");
});

test("moved routines stay unlocked for buyers of their old pack", async () => {
  const { getRoutine, unlockedBy } = await import("../lib/content");
  const j = getRoutine("job-search-scout")!;
  assert.equal(j.pack, "learn-grow-pack");
  assert.ok(unlockedBy(j, new Set(["work-inbox-pack"])));
  assert.ok(unlockedBy(j, new Set(["learn-grow-pack"])));
  assert.ok(!unlockedBy(j, new Set(["gaming-pack"])));
});

test("all-access bundle includes every single pack", async () => {
  const { getPacks } = await import("../lib/content");
  const packs = getPacks(); const all = packs.find((p) => p.slug === "all-access-bundle")!;
  for (const p of packs) if (!p.includes) assert.ok(all.includes!.includes(p.slug), p.slug);
});

test("tags: 2-4 per routine, Uses matches needs", async () => {
  const { getRoutines } = await import("../lib/content"); const { tagsFor } = await import("../lib/tags"); const { needsFor } = await import("../lib/compat");
  for (const r of getRoutines()) { const t = tagsFor(r), n = needsFor(r.slug);
    assert.ok(t.length >= 2 && t.length <= 4, r.slug);
    assert.equal(t.includes("Email"), !!n.email, r.slug); assert.equal(t.includes("Calendar"), !!n.calendar, r.slug); assert.equal(t.includes("Web"), !!n.web, r.slug); }
});

test("Gmail pack is published, tested and in the All-Access Bundle", async () => {
  delete process.env.SHOW_HIDDEN_PACKS;
  const { getPacks, getPack, getRoutines, getRoutine } = await import("../lib/content");
  assert.ok(getPacks().some((p) => p.slug === "gmail-pack"));
  assert.ok(getRoutine("needs-reply-list"));
  const g = getRoutines().filter((r) => r.pack === "gmail-pack");
  assert.equal(g.length, 12);
  for (const r of g) assert.match(r.lastTested ?? "", /^Tested on Grok Bot with sample data/, r.slug);
  assert.ok(getPack("all-access-bundle")?.includes?.includes("gmail-pack"));
});

test("Outlook pack is published, tested and in the All-Access Bundle", async () => {
  delete process.env.SHOW_HIDDEN_PACKS;
  const { getPacks, getPack, getRoutines, getRoutine } = await import("../lib/content");
  assert.ok(getPacks().some((p) => p.slug === "outlook-pack"));
  assert.ok(getRoutine("calendar-overload-check"));
  const o = getRoutines().filter((r) => r.pack === "outlook-pack");
  assert.equal(o.length, 12);
  for (const r of o) assert.equal(r.lastTested, "Tested on Grok Bot with sample data", r.slug);
  assert.ok(getPack("all-access-bundle")?.includes?.includes("outlook-pack"));
});

test("hidden Google Calendar pack: 10 new untested routines, out of listings and the bundle", async () => {
  delete process.env.SHOW_HIDDEN_PACKS;
  const { getPacks, getPack, getRoutines, getRoutine, getArea } = await import("../lib/content");
  assert.ok(!getPacks().some((p) => p.slug === "google-calendar-pack"));
  assert.equal(getPack("google-calendar-pack"), undefined);
  assert.equal(getRoutine("tomorrow-at-a-glance"), undefined);
  assert.ok(!getPack("all-access-bundle")?.includes?.includes("google-calendar-pack"));
  assert.ok(getArea("google-calendar"));
  process.env.SHOW_HIDDEN_PACKS = "1";
  const pk = getPack("google-calendar-pack");
  const g = getRoutines().filter((r) => r.pack === "google-calendar-pack");
  assert.equal(g.length, 10);
  assert.deepEqual([...(pk?.order ?? [])].sort(), g.map((r) => r.slug).sort());
  for (const r of g) { assert.equal(r.lastTested, "Not yet tested", r.slug); assert.equal(r.area, "google-calendar", r.slug);
    assert.ok(r.prompt.includes("Google Calendar") && !/Outlook/.test(r.prompt), r.slug); }
  delete process.env.SHOW_HIDDEN_PACKS;
});

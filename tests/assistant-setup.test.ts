import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ASSISTANT_SETUP_OPT_OUT, hasAssistantSetup, assistantPhrase, assistantSetupTested, routineUrl } from "../lib/assistantSetup";
import { parseSchedule } from "../lib/customize";

const load = (s: string) => JSON.parse(fs.readFileSync(`content/routines/${s}.json`, "utf8"));

test("Option 1 is on for every routine", () => {
  assert.deepEqual([...ASSISTANT_SETUP_OPT_OUT], []);
  for (const f of fs.readdirSync("content/routines")) assert.ok(hasAssistantSetup(f.replace(/\.json$/, "")));
});
test("tested line: exact only on daily-word-and-idea", () => {
  assert.equal(assistantSetupTested("daily-word-and-idea"), "The earlier page-link setup for this routine was tested on Grok Bot (Oct 2026). This customized setup request has not been live-tested.");
  assert.equal(assistantSetupTested("local-events-weekly"), "The earlier page-link setup method was tested on Grok Bot (Oct 2026), not every routine. This customized setup request has not been live-tested.");
});
test("on-demand routines: saved task, never scheduled", () => {
  for (const s of ["back-from-time-off-brief", "free-slot-finder"]) {
    const r = load(s); assert.match(r.schedule, /^On demand/);
    const p = assistantPhrase(s, r.prompt, {}, new Set(), { onDemand: true });
    assert.ok(p.includes("as a task I can run when I want") && p.includes("don't schedule it") && !p.includes("test run"), s);
  }
});
test("paid phrase uses the private link, not the public URL", () => {
  const p = assistantPhrase("x", "", {}, new Set(), { url: "https://copyroutines.com/r/x?k=abc.def" });
  assert.ok(p.startsWith("Read https://copyroutines.com/r/x?k=abc.def ") && !p.includes("/routines/x"));
});

const ASK = "If any detail in brackets is still missing, ask me for each one here in the chat first (one short question each, all at once), fill my answers into the task text, then set it up. When it's created, show me the task's name, schedule and instructions.";

test("phrase has URL, ask-me rule; no test run, ___ or don't-run (all routines)", () => {
  for (const f of fs.readdirSync("content/routines").filter((x) => x.endsWith(".json"))) {
    const r = JSON.parse(fs.readFileSync(`content/routines/${f}`, "utf8"));
    if (/^on demand/i.test(r.schedule)) continue;
    const p = assistantPhrase(r.slug, r.prompt);
    assert.ok(p.includes(`https://copyroutines.com/routines/${r.slug} `), r.slug);
    assert.ok(p.endsWith(ASK), r.slug);
    assert.ok(!p.includes("test run"), r.slug);
    assert.ok(!p.includes("___") && !/run it yet/i.test(p) && !p.includes("filling in my details"), r.slug);
  }
});

test("daily-word-and-idea phrase, blank, bracketed and filled", () => {
  const r = load("daily-word-and-idea");
  assert.equal(routineUrl(r.slug), "https://copyroutines.com/routines/daily-word-and-idea");
  const blank = "Read https://copyroutines.com/routines/daily-word-and-idea and set up its routine for me as a scheduled task. Use the page's task name and schedule from its setup card, and use its task text word for word as the task's instructions. " + ASK;
  assert.equal(assistantPhrase(r.slug, r.prompt), blank);
  assert.equal(assistantPhrase(r.slug, r.prompt, { FIELD: "[FIELD]" }), blank);
  assert.equal(assistantPhrase(r.slug, r.prompt, { FIELD: "astronomy" }), "Read https://copyroutines.com/routines/daily-word-and-idea and set up its routine for me as a scheduled task. Use the page's task name and schedule from its setup card, and use its task text word for word as the task's instructions, filling in my details: [FIELD] = astronomy. " + ASK);
});

test("Option 1 phrase keeps default schedule wording; custom when is embedded", () => {
  const r = load("daily-word-and-idea");
  const sched = parseSchedule(r.schedule)!;
  assert.equal(sched.time, "07:30");
  const defaultPhrase = assistantPhrase(r.slug, r.prompt);
  assert.ok(defaultPhrase.includes("schedule from its setup card"));
  assert.ok(!defaultPhrase.includes("6:30 AM"));
  const custom = "Every weekday at 6:30 AM";
  const customPhrase = assistantPhrase(r.slug, r.prompt, {}, new Set(), { when: custom });
  assert.ok(customPhrase.includes("schedule it for every weekday at 6:30 AM"));
  assert.ok(!customPhrase.includes("schedule from its setup card"));
  assert.equal(
    assistantPhrase(r.slug, r.prompt, {}, new Set(), { when: custom, url: "https://copyroutines.com/r/daily-word-and-idea?k=x" }),
    customPhrase.replace("https://copyroutines.com/routines/daily-word-and-idea", "https://copyroutines.com/r/daily-word-and-idea?k=x"),
  );
  assert.deepEqual(sched.days.length, 7);
});

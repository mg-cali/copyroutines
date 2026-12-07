import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { ALLOW, FORBID, GUARD, GUARD_OD, buildPrompt, splitGuard } from "../lib/customize";

const all = fs.readdirSync("content/routines").filter((f) => f.endsWith(".json")).map((f) => JSON.parse(fs.readFileSync(`content/routines/${f}`, "utf8")));
const onDemand = (r: { schedule: string }) => /^on demand/i.test(r.schedule);

test("100 routines", () => assert.equal(all.length, 100));

test("every task text opens with the guard line", () => {
  for (const r of all) {
    const g = onDemand(r) ? GUARD_OD : GUARD;
    assert.ok(r.prompt.startsWith(g + "\n\n"), r.slug);
    assert.equal(r.prompt.split(g).length, 2, `${r.slug}: guard appears once`);
  }
});

test("no task text contains schedule or routine-creation wording", () => {
  for (const r of all) {
    const [, body] = splitGuard(r.prompt);
    const m = FORBID.exec(body.replace(ALLOW, " "));
    assert.equal(m, null, `${r.slug}: "${m?.[0]}"`);
    assert.doesNotMatch(body, /^(Every|Each|On the|On (Mon|Tue|Wed|Thu|Fri|Sat|Sun)|Daily)/, r.slug);
    assert.doesNotMatch(body, /make (this|it) a routine|recurring routine|schedule this/i, r.slug);
  }
});

test("customized task text (all choices) never gains schedule wording", () => {
  for (const r of all) {
    const out = buildPrompt(r.prompt, null, { days: ["Monday"], time: "09:00", tz: "America/Los_Angeles", service: "google", calendar: true });
    assert.ok(out.startsWith(onDemand(r) ? GUARD_OD : GUARD), r.slug);
    assert.equal(FORBID.exec(splitGuard(out)[1].replace(ALLOW, " ")), null, r.slug);
  }
});

test("every routine has a setup card: name, schedule, connect", () => {
  for (const r of all) {
    assert.ok(r.name && r.name.length > 2, r.slug);
    assert.ok(r.schedule, r.slug);
    assert.equal(typeof r.connect, "string", r.slug);
  }
});

test("instructions no longer point at per-assistant steps or menus", () => {
  for (const r of all) {
    const txt = [...r.instructions, ...Object.values(r.setup as Record<string, string>)].join(" ");
    assert.doesNotMatch(txt, /steps below|Copy setup message|official help|Scheduled →|Automations|Cowork|Connected Apps/i, r.slug);
    assert.doesNotMatch(txt, /recurring routine|make this a routine|schedule this|paste the routine|copy-ready prompt/i, r.slug);
  }
});

test("tested labels unchanged and honest", () => {
  for (const r of all) assert.match(r.lastTested, /^(Tested on Grok Bot with sample data|Not yet tested)/, r.slug);
});

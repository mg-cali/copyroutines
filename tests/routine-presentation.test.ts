import { test } from "node:test";
import assert from "node:assert/strict";
import { getRoutines, getRoutine } from "../lib/content";
import { routineLimitations, routineNotes } from "../lib/routinePresentation";
import { routineFaq, faqJsonLd } from "../components/RoutineFaq";
import { needsFor, worksWith } from "../lib/compat";
import { connectFirstLabel } from "../lib/quickSetup";

test("all 90 published pages retain useful limits without testing-history FAQs or notes", () => {
  const routines = getRoutines(); assert.equal(routines.length, 90);
  for (const r of routines) {
    const display = JSON.stringify([routineLimitations(r), faqJsonLd(routineFaq(r))]);
    assert.doesNotMatch(display, /not yet tested|untested|sample data|sample runs|Has this routine been tested|Is it free|How often does it run/i, r.slug);
    assert.ok(routineLimitations(r).length > 0, r.slug);
  }
  assert.ok(routineNotes(getRoutine("back-from-time-off-brief")!).some(note => note.includes("paste")));
  assert.match(routineLimitations(getRoutine("meeting-prep-brief")!).join(" "), /only when stated/);
});
test("provider-specific pages and Quick setup keep the intended mailbox/calendar", () => {
  for (const r of getRoutines()) {
    if (!["gmail", "outlook"].includes(r.area)) continue;
    const n = needsFor(r.slug);
    assert.equal(n.provider, r.area === "gmail" ? "google" : "outlook", r.slug);
    const label = worksWith(n)!;
    assert.ok(!label.includes(r.area === "gmail" ? "Outlook" : "Gmail"), r.slug);
    assert.ok(!connectFirstLabel(r.connect ?? "", n).includes(r.area === "gmail" ? "Outlook" : "Gmail"), r.slug);
  }
});
test("fantasy recaps can use pasted scores without a recap email", () => {
  for (const sport of ["baseball", "basketball", "football", "hockey"]) {
    const r = getRoutine(sport + "-weekly-matchup-recap")!;
    assert.equal(needsFor(r.slug).email, "optional");
    assert.match(r.prompt, /If no recap email or pasted recap or scores are available/);
    assert.doesNotMatch(r.prompt, /If no recap email is found/);
    assert.match(r.connect!, /optional/);
    assert.match(routineLimitations(r).join(" "), /either connected recap\/score emails or a recap or scores you paste/);
    assert.match(routineLimitations(r).join(" "), /Missing details are left out/);
    assert.doesNotMatch(routineLimitations(r).join(" "), /Depends on your platform emailing/);
  }
});
test("Game Night has one planning schedule and discloses separate reminder setup", () => {
  const r = getRoutine("game-night-planner")!;
  assert.equal(r.schedule, "Every Monday at 7:00 PM");
  assert.doesNotMatch(r.summary, /reminds/);
  assert.match(r.limitations.join(" "), /does not create pre-session reminders/);
});

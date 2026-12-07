import { fieldLabel, fieldExample } from "../lib/fieldLabels";
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { matchesSearch, dailyPicks, relatedRoutines, categoryHref, FEATURED_ROUTINE_SLUGS } from "../lib/discovery";
import { getRoutines, getRoutine, getPacks } from "../lib/content";
import { EXAMPLES } from "../lib/examples";
import { applyOptionals, buildPrompt } from "../lib/customize";
import { buildQuickSetupPhrase } from "../lib/quickSetup";
import { assistantPhrase } from "../lib/assistantSetup";

test("everyday search finds dinner, vacation and exercise; combines words", () => {
  assert.ok(matchesSearch(getRoutine("weekly-dinner-plan-and-grocery-list")!, "meal planning"));
  assert.ok(matchesSearch(getRoutine("trip-planner")!, "vacation"));
  assert.ok(matchesSearch(getRoutine("workout-scheduler")!, "exercise"));
  assert.ok(!matchesSearch(getRoutine("trip-planner")!, "zznonexistent"));
});
test("daily discovery spans topics and never fills the page with fantasy sports", () => {
  for (let day=20000; day<20100; day++) {
    const picks=dailyPicks(getRoutines(),day);
    assert.equal(picks.length,6);
    assert.equal(new Set(picks.map(r=>r.slug)).size,6);
    assert.ok(picks.filter(r=>r.area.startsWith("fantasy")).length<=1);
    assert.deepEqual(picks,dailyPicks(getRoutines(),day));
  }
});
test("ten editorial examples belong to published routines; related recommendations exclude self", () => {
  assert.equal(Object.keys(EXAMPLES).length,10);
  for (const slug of Object.keys(EXAMPLES)) {
    const r=getRoutine(slug)!; assert.ok(r,slug);
    const related=relatedRoutines(r,getRoutines());
    assert.equal(related.length,3);assert.ok(related.every(x=>x.slug!==slug));
  }
});
test("published catalog remains 90 with 10 unpublished routine records", () => {
  assert.equal(getRoutines().length,90);
  assert.equal(fs.readdirSync("content/routines").filter(f=>f.endsWith(".json")).length,100);
  assert.equal(categoryHref(getPacks().find(p=>p.slug==="all-access-bundle")!),"/routines");
});
test("recommended setup carries enabled optional text, removes disabled clauses, and preserves selected service", () => {
  const dinner=getRoutine("weekly-dinner-plan-and-grocery-list")!;
  const optional=dinner.optionals![0];
  const on=applyOptionals(dinner.prompt,dinner.optionals!,{kitchen:true});
  const text=buildPrompt(on,null,{days:[],time:"08:00",service:null,calendar:false,values:{[optional.key!]:"rice and eggs"}});
  const phrase=assistantPhrase(dinner.slug,on,{},new Set(),{taskText:text,taskName:dinner.title,when:dinner.schedule});
  assert.ok(buildQuickSetupPhrase(dinner.slug,on,{}, {taskText:text}).endsWith(text));
  assert.ok(phrase.endsWith(text));assert.ok(phrase.includes("rice and eggs"));
  const off=applyOptionals(dinner.prompt,dinner.optionals!,{});
  assert.ok(!off.includes("Already in the kitchen"));
  const mail=getRoutine("meeting-prep-brief")!;
  const outlook=buildPrompt(mail.prompt,null,{days:[],time:"08:00",service:"outlook",calendar:true,email:true,values:{}});
  assert.ok(assistantPhrase(mail.slug,mail.prompt,{},new Set(),{taskText:outlook}).includes("Use my Outlook"));
  const demand=assistantPhrase(mail.slug,mail.prompt,{},new Set(),{taskText:outlook,onDemand:true});
  assert.ok(demand.includes("do not create a schedule"));
});

test("starter field presentation clarifies meaning without changing placeholder keys", () => {
  assert.equal(fieldLabel("weekly-dinner-plan-and-grocery-list", "LIST"), "Foods you enjoy");
  assert.equal(fieldLabel("weekly-dinner-plan-and-grocery-list", "DINNERS"), "How many dinners?");
  assert.equal(fieldExample("weekly-dinner-plan-and-grocery-list", "LIST"), "e.g. pasta, chicken, beans");
  assert.equal(fieldLabel("another-routine", "LIST"), "List");
});

test("dated discovery keeps six varied picks without featured overlap, including October 24", () => {
  const routines = getRoutines(), original = routines.map(r => r.slug);
  assert.deepEqual([...FEATURED_ROUTINE_SLUGS], ["weekly-dinner-plan-and-grocery-list", "daily-word-and-idea", "language-practice-drill"]);
  const oct24 = Math.floor(Date.UTC(2026, 9, 24) / 86400000);
  for (const day of [oct24, ...Array.from({ length: 180 }, (_, i) => oct24 - 60 + i)]) {
    const picks = dailyPicks(routines, day);
    assert.equal(picks.length, 6);
    assert.equal(new Set(picks.map(r => r.slug)).size, 6);
    assert.equal(new Set(picks.map(r => r.area.startsWith("fantasy") ? "fantasy" : r.area)).size, 6);
    assert.ok(picks.every(r => !FEATURED_ROUTINE_SLUGS.some(slug => slug === r.slug)));
    assert.deepEqual(picks, dailyPicks(routines, day));
  }
  assert.deepEqual(routines.map(r => r.slug), original);
  assert.equal(getRoutines().length, 90);
});

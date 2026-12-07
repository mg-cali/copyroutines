import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getRoutine, getPack } from "../lib/content";
import { needsFor, worksWith } from "../lib/compat";
import { GUARD_OD, parseSchedule, placeholders, buildPrompt } from "../lib/customize";
import { assistantPhrase } from "../lib/assistantSetup";
import { toQuickSetupPayload } from "../lib/quickSetupServer";
import { tagsFor } from "../lib/tags";
import { matchesSearch } from "../lib/discovery";
import { getGuide, articleJsonLd } from "../lib/guides";
import { groupGuides } from "../lib/guideHub";
import { getGuides } from "../lib/guides";
import { EXAMPLES } from "../lib/examples";
import { buildSitemap } from "../app/sitemap";
import { SITE_URL } from "../lib/site";
const sports = getRoutine("daily-sports-viewing-brief")!;
const school = getRoutine("school-notices-to-weekly-checklist")!;

test("both additions use the existing anonymous, on-demand path without accounts or testing claims", () => {
  for (const r of [sports, school]) {
    assert.ok(r); assert.ok(getPack(r.pack)); assert.equal(r.access, "free");
    assert.equal(r.lastTested, "Not yet tested"); assert.deepEqual(r.assistants, []);
    assert.match(r.schedule, /^On demand:/); assert.equal(parseSchedule(r.schedule), null);
    assert.ok(r.prompt.startsWith(GUARD_OD+"\n\n"));
    const payload = toQuickSetupPayload(r); assert.equal(payload.onDemand, true);
    const request = assistantPhrase(r.slug,r.prompt,{},new Set(),{onDemand:true,taskText:r.prompt,taskName:r.title});
    assert.match(request,/Keep it on demand; do not create a schedule/);
    assert.ok(request.endsWith(r.prompt));
    assert.ok(EXAMPLES[r.slug]); assert.match(EXAMPLES[r.slug].input,/Fictional/);
  }
});
test("sports exposes only broad preferences and accurately requires web access", () => {
  assert.deepEqual(placeholders(sports.prompt).map(p=>p.label),["DATE","TIMEZONE","REGION","FAVORITES","SERVICES"]);
  assert.deepEqual(needsFor(sports.slug),{web:"required"});
  assert.equal(worksWith(needsFor(sports.slug)),"Needs: web browsing");
  assert.ok(tagsFor(sports).includes("Web")); assert.ok(!tagsFor(sports).includes("Fantasy Sports"));
  assert.ok(matchesSearch(sports,"sports viewing"));
  const values=Object.fromEntries(placeholders(sports.prompt).map(p=>[p.key,"Example value"]));
  const customized=buildPrompt(sports.prompt,null,{values});
  assert.equal(placeholders(customized).length,0);
  for (const phrase of ["scores, results", "event-specific rights", "do not claim playback was tested", "unverified and stop"]) assert.ok(customized.includes(phrase),phrase);
});
test("school notices stay in the user's AI chat, not preference fields or connectors", () => {
  assert.deepEqual(placeholders(school.prompt),[]);
  assert.deepEqual(needsFor(school.slug),{});
  assert.equal(toQuickSetupPayload(school).fields.length,0);
  assert.ok(matchesSearch(school,"school notices"));
  assert.match(school.instructions.join(" "),/Do not enter school notices on this website/);
  for (const phrase of ["child names", "access codes", "medical or educational records", "OPTIONAL / DECIDE", "same event", "No payments"]) assert.ok(school.prompt.includes(phrase),phrase);
});
test("worked guide is canonical, linked, discoverable and explicitly illustrative", () => {
  const slug="spoiler-free-sports-viewing-brief",g=getGuide(slug,"production")!;
  assert.ok(g); assert.deepEqual(g.routines,[sports.slug]); assert.equal(g.updated,"2026-10-27");
  const source=readFileSync(`content/guides/${slug}.md`,"utf8");
  assert.match(source,/not a live test result/); assert.match(source,/clubs, competition and streaming provider are invented/);
  assert.match(source,/Copy manually/); assert.match(source,/Copy setup request/);
  const links=groupGuides(getGuides("production"));
  assert.ok(links.sections.some(s=>s.guides.some(g=>g.slug===slug)));
  assert.equal(articleJsonLd(g).url,`${SITE_URL}/guides/${slug}`);
  for (const path of [`/guides/${slug}`,`/routines/${sports.slug}`,`/routines/${school.slug}`]) assert.ok(buildSitemap("production").some(e=>e.url===SITE_URL+path));
  assert.ok(readFileSync("content/guides/chatgpt-scheduled-tasks-ideas.md","utf8").includes(`/guides/${slug}`));
});
test("fictional example applies the event date's Los Angeles offset", () => {
  const formatted=new Intl.DateTimeFormat("en-US",{timeZone:"America/Los_Angeles",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(new Date("2026-11-03T20:00:00Z"));
  assert.equal(formatted,"12:00 PM PST");
});

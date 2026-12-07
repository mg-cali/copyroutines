import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getRoutine, getRoutines } from "../lib/content";
import { needsFor } from "../lib/compat";
import { buildPrompt, GUARD_OD, parseSchedule, placeholders } from "../lib/customize";
import { assistantPhrase } from "../lib/assistantSetup";
import { canExposeSetup, toQuickSetupPayload } from "../lib/quickSetupServer";
import { NOTHING_TO_CONNECT, NOTHING_TO_CONNECT_PATH } from "../lib/collections";
import Collection, { metadata as collectionMetadata } from "../app/collections/nothing-to-connect/page";
import Collections from "../app/collections/page";
import { Header } from "../components/Chrome";
import Browse from "../app/routines/page";
import Home from "../app/page";
import { buildSitemap } from "../app/sitemap";
import { getGuide } from "../lib/guides";

const added = ["turn-messy-notes-into-next-steps", "make-this-message-clearer"];
test("two text routines are public, on demand and have no connector or raw-text preference fields", () => {
  assert.equal(getRoutines().length,90);
  for (const slug of added) {
    const r=getRoutine(slug)!; assert.ok(r);
    assert.equal(r.access,"free"); assert.equal(r.lastTested,"Not yet tested");
    assert.match(r.schedule,/^On demand:/); assert.equal(parseSchedule(r.schedule),null);
    assert.ok(r.prompt.startsWith(GUARD_OD+"\n\n")); assert.deepEqual(needsFor(slug),{});
    assert.equal(r.connect,""); assert.equal(canExposeSetup(r),true);
    const payload=toQuickSetupPayload(r);
    assert.equal(payload.onDemand,true); assert.equal(payload.connectFirst,"Nothing to connect");
    assert.ok(!payload.fields.some(f=>/NOTES|MESSAGE|SOURCE/.test(f.label)));
  }
});
test("message preferences survive copying without creating a schedule or connecting an inbox", () => {
  const r=getRoutine(added[1])!, fields=placeholders(r.prompt);
  assert.deepEqual(fields.map(p=>p.label),["AUDIENCE","TONE"]);
  const text=buildPrompt(r.prompt,null,{values:Object.fromEntries(fields.map(p=>[p.key,p.label==="AUDIENCE"?"a project teammate":"direct and considerate"]))});
  assert.match(text,/Audience: a project teammate/); assert.match(text,/Tone: direct and considerate/);
  assert.match(text,/Do not add new promises/);
  const request=assistantPhrase(r.slug,r.prompt,{},new Set(),{onDemand:true,taskName:r.title,taskText:text});
  assert.ok(request.endsWith(text)); assert.match(request,/Keep it on demand; do not create a schedule/);
  assert.doesNotMatch(request,/Use this schedule:|Use my Gmail|Use my Outlook/);
  const notes=getRoutine(added[0])!;
  assert.match(notes.prompt,/Use "Not stated" for any owner or deadline/);
  assert.match(notes.prompt,/Do not borrow a date from another action/);
});
test("editorial collection has five truly unconnected ideas and explains manual adaptations", () => {
  assert.equal(NOTHING_TO_CONNECT.length,5);
  for(const item of NOTHING_TO_CONNECT){assert.ok(getRoutine(item.slug));assert.deepEqual(needsFor(item.slug),{});}
  const html=renderToStaticMarkup(createElement(Collection));
  for(const item of NOTHING_TO_CONNECT)assert.ok(html.includes("/routines/"+item.slug+"#opt2-h"));
  assert.match(html,/your own AI chat/); assert.match(html,/without a CopyRoutines account/);
  assert.match(html,/replace the opening paragraph/i);
  assert.doesNotMatch(html,/\/packs\/|All-Access|purchase|Has this routine been tested/);
});
test("collection and worked guide are reachable from browse/home/guides and sitemap", async () => {
  const home=renderToStaticMarkup(createElement(Home)),browse=renderToStaticMarkup(await Browse({searchParams:Promise.resolve({})}));
  assert.ok(home.includes(NOTHING_TO_CONNECT_PATH));assert.ok(browse.includes(NOTHING_TO_CONNECT_PATH));
  const guide=getGuide("turn-notes-into-next-steps","production")!;
  assert.ok(guide);assert.deepEqual(guide.routines,[added[0]]);assert.deepEqual(guide.packs,[]);
  const urls=buildSitemap("production").map(x=>x.url);
  for(const path of [NOTHING_TO_CONNECT_PATH,"/guides/turn-notes-into-next-steps",...added.map(s=>"/routines/"+s)])assert.ok(urls.includes("https://copyroutines.com"+path),path);
});

test("Collections navigation leads to one accurately named collection at its existing URL", () => {
  const header=renderToStaticMarkup(createElement(Header));
  assert.equal((header.match(/href="\/collections"/g)||[]).length,2);
  const index=renderToStaticMarkup(createElement(Collections));
  assert.equal((index.match(/class="card gcard"/g)||[]).length,1);
  assert.ok(index.includes('href="'+NOTHING_TO_CONNECT_PATH+'"'));
  const detail=renderToStaticMarkup(createElement(Collection));
  assert.match(detail,/<h1>Try AI with no app connections<\/h1>/);
  assert.match(detail,/without linking email, calendar or other apps/);
  assert.match(detail,/You still need access to an AI chat/);
  assert.match(detail,/href="\/collections"/);
  assert.equal(collectionMetadata.title,"Try AI with no app connections");
  assert.deepEqual(collectionMetadata.alternates,{canonical:NOTHING_TO_CONNECT_PATH});
  assert.ok(buildSitemap("production").some(entry=>entry.url==="https://copyroutines.com/collections"));
});

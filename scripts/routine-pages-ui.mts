/** Production-mode local checks only; no real account, database, email or scheduling. */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getRoutines } from "../lib/content";
const base="http://127.0.0.1:3091",out="screens/discovery-refresh/routine-feedback";fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:"msedge"});
try{
const c=await browser.newContext({viewport:{width:1440,height:1000},permissions:["clipboard-read","clipboard-write"]});
await c.addInitScript(()=>localStorage.setItem("cr_prefs_v1",JSON.stringify({service:"google",tz:"UTC"})));
const p=await c.newPage();p.setDefaultTimeout(12000);const errors:string[]=[],writes:string[]=[];
p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>{if(!["GET","HEAD","OPTIONS"].includes(r.method()))writes.push(r.url());});
for(const r of getRoutines()){
assert.equal((await p.goto(base+"/routines/"+r.slug,{waitUntil:"load"}))!.status(),200,r.slug);
const text=await p.locator("main").innerText();
assert.doesNotMatch(text,/Tested on Grok Bot|not yet tested|untested|sample runs|test notes|not a test result|earlier page-link setup/i,r.slug);
assert.equal(await p.locator("main .free, .rhead .badges").count(),0,r.slug);
assert.equal(await p.getByRole("button",{name:"Report a problem with this routine",exact:true}).count(),1);
assert.ok(await p.getByRole("heading",{name:"Limitations",exact:true}).count());
const schema=await p.locator('script[type="application/ld+json"]').allTextContents();assert.doesNotMatch(schema.join(""),/Has this routine been tested|Is it free|How often does it run/);
}
await p.goto(base+"/routines/flagged-email-roundup",{waitUntil:"load"});
assert.equal(await p.locator(".mk").getByRole("button",{name:"Gmail",exact:true}).count(),0);
assert.equal(await p.locator(".mk").getByRole("button",{name:"Outlook",exact:true}).getAttribute("aria-pressed"),"true");
await p.locator(".desk-only .copybtn").click();let text=await p.evaluate(()=>navigator.clipboard.readText());assert.match(text,/Search my Outlook email/);assert.match(text,/Use my Outlook email/);assert.doesNotMatch(text,/Use my Gmail/);
await p.getByRole("button",{name:"Copy setup request",exact:true}).click();text=await p.evaluate(()=>navigator.clipboard.readText());assert.match(text,/Search my Outlook email/);assert.doesNotMatch(text,/Use my Gmail/);
await p.screenshot({path:out+"/outlook-desktop.png",fullPage:true});
await p.getByRole("button",{name:"Report a problem with this routine",exact:true}).click();assert.match(await p.getByRole("dialog").innerText(),/Flagged Email Roundup/);assert.ok(await p.getByRole("button",{name:"Send report",exact:true}).isDisabled());await p.screenshot({path:out+"/report-desktop.png",fullPage:false});await p.keyboard.press("Escape");
await p.evaluate(()=>localStorage.setItem("cr_prefs_v1",JSON.stringify({service:"outlook",tz:"UTC"})));
await p.goto(base+"/routines/needs-reply-list",{waitUntil:"load"});assert.equal(await p.locator(".mk").getByRole("button",{name:"Outlook",exact:true}).count(),0);assert.equal(await p.locator(".mk").getByRole("button",{name:"Gmail",exact:true}).getAttribute("aria-pressed"),"true");
await p.locator(".desk-only .copybtn").click();assert.doesNotMatch(await p.evaluate(()=>navigator.clipboard.readText()),/Use my Outlook/);
await p.setViewportSize({width:390,height:844});
for(const slug of ["daily-word-and-idea","flagged-email-roundup","back-from-time-off-brief","game-night-planner"]){
await p.goto(base+"/routines/"+slug,{waitUntil:"load"});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),slug+" overflow");
if(slug==="back-from-time-off-brief"){const copy=await p.locator(".mk").innerText();assert.match(copy,/When to use it/);assert.match(copy,/No schedule is needed/);assert.doesNotMatch(copy,/Set a different time/);}
if(slug==="daily-word-and-idea")await p.screenshot({path:out+"/learning-mobile.png",fullPage:true});
if(slug==="game-night-planner"){assert.match(await p.locator("main").innerText(),/does not create pre-session reminders/);await p.getByRole("button",{name:"Report a problem with this routine",exact:true}).click();await p.screenshot({path:out+"/report-mobile.png",fullPage:false});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.keyboard.press("Escape");}
}
assert.equal((await p.goto(base+"/routines/tomorrow-at-a-glance"))!.status(),404);
const od=await c.request.get(base+"/r/back-from-time-off-brief");assert.match(await od.text(),/on-demand use without a schedule/);
assert.equal(errors.length,0,errors.join("\n"));assert.equal(writes.length,0,writes.join("\n"));
console.log(JSON.stringify({status:"passed",publishedPages:getRoutines().length,mobilePages:4,historyAndFreeBadgesRemoved:true,faqSchemaClean:true,providerPreferenceConflictsFixed:true,manualAndSetupCopy:true,disabledFeedback:true,onDemandSetup:true,hidden404:true,pageErrors:errors,writeRequests:writes,screenshots:4}));
}finally{await browser.close();}

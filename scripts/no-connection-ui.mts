/** Read-only local browser checks. Clipboard/local preferences only; no email, account or AI-provider actions. */
import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base="http://127.0.0.1:3091",out="screens/discovery-refresh/no-connection";fs.mkdirSync(out,{recursive:true});
const added=["turn-messy-notes-into-next-steps","make-this-message-clearer"];
const browser=await chromium.launch({headless:true,channel:"msedge"});
try{
const context=await browser.newContext({permissions:["clipboard-read","clipboard-write"]});
await context.addInitScript(()=>{localStorage.setItem("cr_prefs_v1",JSON.stringify({service:"outlook",tz:"America/Los_Angeles"}));for(const slug of ["turn-messy-notes-into-next-steps","make-this-message-clearer"])localStorage.setItem("cr_sched_v1:"+slug,JSON.stringify({days:["Monday"],time:"07:00"}));});
const page=await context.newPage(),errors:string[]=[],writes:string[]=[];
page.on("pageerror",e=>errors.push(e.message));await context.route("**/*",route=>{const r=route.request();if(!["GET","HEAD","OPTIONS"].includes(r.method())){writes.push(r.url());return route.abort();}return route.continue();});
for(const width of[1440,390]){
await page.setViewportSize({width,height:950});
for(const slug of added){
assert.equal((await page.goto(base+"/routines/"+slug,{waitUntil:"load"}))!.status(),200);
assert.equal(await page.locator(".mk input[type=time], .mk select").count(),0);
assert.equal(await page.locator(".mk").getByText("Email & calendar",{exact:true}).count(),0);
assert.match(await page.locator(".mk").innerText(),/No schedule is needed/);
assert.equal(await page.getByRole("button",{name:"Report a problem with this routine",exact:true}).count(),1);
await page.getByRole("link",{name:"Save with a free account",exact:true}).waitFor();
if(slug===added[1]){await page.getByRole("textbox",{name:"Who will read it?",exact:true}).fill("my project teammate");await page.getByRole("textbox",{name:"How should it sound?",exact:true}).fill("direct and kind");}
else assert.equal(await page.locator(".mk input[type=text]").count(),0);
const copy=page.locator(".copy .copybtn:visible").first();await copy.click();const text=(await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,"\n");
assert.ok(text.startsWith("This is a single run."));assert.doesNotMatch(text,/Use my|All times are|Every Monday|7:00 AM|already-scheduled/);
if(slug===added[1]){assert.match(text,/Audience: my project teammate/);assert.match(text,/Tone: direct and kind/);}else assert.match(text,/Use "Not stated" for any owner or deadline/);
await copy.click();assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,"\n"),text);
await page.getByRole("button",{name:"Copy setup request",exact:true}).click();const request=(await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,"\n");assert.ok(request.endsWith(text));assert.match(request,/Keep it on demand; do not create a schedule/);assert.doesNotMatch(request,/Use this schedule:|Use my Outlook|All times are/);
const res=await context.request.get(base+"/api/library/setup?slug="+slug);assert.equal(res.status(),200);const payload=await res.json();assert.equal(payload.onDemand,true);assert.equal(payload.connectFirst,"Nothing to connect");assert.ok(!payload.fields.some((f:{label:string})=>/NOTES|MESSAGE/.test(f.label)));
assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:out+"/"+slug+"-"+width+".png",fullPage:true});
}
await page.goto(base+"/collections/nothing-to-connect",{waitUntil:"load"});assert.equal(await page.locator(".gcard").count(),5);assert.match(await page.locator("main").innerText(),/your own AI chat/);assert.match(await page.locator("main").innerText(),/replace the opening paragraph/i);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:out+"/collection-"+width+".png",fullPage:true});
await page.getByRole("link",{name:"turn rough notes into decisions and next steps",exact:true}).click();await page.waitForURL("**/guides/turn-notes-into-next-steps");
assert.match(await page.locator(".gbody").innerText(),/deliberate deadline error/);assert.match(await page.locator(".gbody").innerText(),/Maya's invitation deadline is not agreed/);assert.equal(await page.locator(".related .card").count(),1);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:out+"/guide-"+width+".png",fullPage:true});
await page.locator(".related .card").click();await page.waitForURL("**/routines/turn-messy-notes-into-next-steps");await page.goBack({waitUntil:"load"});assert.ok(page.url().includes("/guides/turn-notes-into-next-steps"));
}
await page.goto(base+"/routines",{waitUntil:"load"});assert.equal(await page.locator(".rcard").count(),88);assert.equal(await page.getByRole("link",{name:"Try AI with no app connections",exact:true}).count(),1);
await page.goto(base,{waitUntil:"load"});assert.equal(await page.locator(".starter-card").count(),3);assert.equal(await page.getByRole("link",{name:"Try AI with no app connections",exact:true}).count(),1);assert.match(await page.locator(".facts").innerText(),/88 free routines/);
await page.goto(base+"/guides",{waitUntil:"load"});assert.equal(await page.locator(".gcard").count(),9);assert.equal(await page.locator('a[href="/guides/turn-notes-into-next-steps"]').count(),1);
await page.goto(base+"/routines?q=messy%20notes",{waitUntil:"load"});assert.equal(await page.locator('.rcard[href="/routines/turn-messy-notes-into-next-steps"]').count(),1);
await page.goto(base+"/routines/flagged-email-roundup",{waitUntil:"load"});assert.equal(await page.locator(".mk").getByRole("button",{name:"Outlook",exact:true}).getAttribute("aria-pressed"),"true");assert.equal(await page.locator(".mk").getByRole("button",{name:"Gmail",exact:true}).count(),0);
await page.goto(base+"/routines/meeting-prep-brief",{waitUntil:"load"});await page.locator(".copy .copybtn:visible").first().click();assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Use my Outlook email and Outlook Calendar/);
assert.equal((await page.goto(base+"/routines/tomorrow-at-a-glance"))!.status(),404);assert.equal((await page.goto(base+"/guides/placeholder-sample"))!.status(),404);
const sitemap=await (await context.request.get(base+"/sitemap.xml")).text();for(const path of ["/collections/nothing-to-connect","/guides/turn-notes-into-next-steps",...added.map(s=>"/routines/"+s)])assert.ok(sitemap.includes(path));
assert.equal(errors.length,0,errors.join("\n"));assert.equal(writes.length,0,writes.join("\n"));
console.log(JSON.stringify({status:"passed",viewports:[1440,390],publicCount:88,hiddenCount:10,collectionLinks:5,guideCount:9,onDemandWithoutConnections:true,noDefaultTimeZoneOrSchedule:true,manualAndCustomizedCopy:true,repeatedCopy:true,publicQuickSetup:true,backNavigation:true,existingProviderBehavior:true,sitemap:true,hidden404:true,pageErrors:errors,writeRequests:writes,screenshots:8}));
}finally{await browser.close();}

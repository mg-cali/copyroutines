/** Local-only component fixtures. All feedback and setup responses are mocked; no real mail, accounts or database. */
import { createServer } from "node:http";
import fs from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { getRoutine } from "../lib/content";
import { toQuickSetupPayload } from "../lib/quickSetupServer";
const out="screens/discovery-refresh/routine-feedback";fs.mkdirSync(out,{recursive:true});
const entry=`import React,{useState} from "react";import{createRoot}from"react-dom/client";import{ReportRoutineProblem}from"./components/ReportRoutineProblem";import{QuickSetupDrawer}from"./components/QuickSetupDrawer";
function Fixture(){const[open,setOpen]=useState(false);return <main className="wrap"><h1>Isolated report and setup fixture</h1><ReportRoutineProblem slug="daily-word-and-idea" title="Daily Word & Idea" available={new URLSearchParams(location.search).has("ready")}/><button onClick={()=>setOpen(true)}>Open Quick setup fixture</button>{open&&<QuickSetupDrawer slug="weekly-dinner-plan-and-grocery-list" setupStatus="not_started" onClose={()=>setOpen(false)} onMarked={()=>{}}/>}</main>;}createRoot(document.getElementById("root")).render(<Fixture/>);`;
const bundle=await build({stdin:{contents:entry,loader:"tsx",resolveDir:process.cwd()},bundle:true,write:false,platform:"browser",format:"iife",jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"fixture-link",setup(b){b.onResolve({filter:/^next\/link$/},()=>({path:"next/link",namespace:"fixture"}));b.onLoad({filter:/.*/,namespace:"fixture"},()=>({loader:"js",resolveDir:process.cwd(),contents:"import React from 'react';export default function Link({href,children,...props}){return React.createElement('a',{href,...props},children)}"}));}}]});
const server=createServer((req,res)=>{
if(req.url==="/bundle.js"){res.setHeader("Content-Type","text/javascript");res.end(bundle.outputFiles[0].contents);return;}
if(req.url==="/style.css"){res.setHeader("Content-Type","text/css");res.end(fs.readFileSync("app/globals.css"));return;}
res.setHeader("Content-Type","text/html");res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>');
});
await new Promise<void>(resolve=>server.listen(3096,"127.0.0.1",resolve));
const browser=await chromium.launch({headless:true,channel:"msedge"});
try{
const context=await browser.newContext({viewport:{width:1440,height:1000},permissions:["clipboard-read","clipboard-write"]});
const page=await context.newPage();page.setDefaultTimeout(12000);const errors:string[]=[],payloads:Record<string,string>[]=[];
page.on("pageerror",e=>errors.push(e.message));
await page.route("**/api/library/setup?*",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(toQuickSetupPayload(getRoutine("weekly-dinner-plan-and-grocery-list")!))}));
await page.route("**/api/routine-feedback",route=>{payloads.push(route.request().postDataJSON());const n=payloads.length;return n===1?route.fulfill({status:502,contentType:"application/json",body:JSON.stringify({ok:false,error:"Couldn’t confirm delivery. Your text is still here."})}):n===2?route.abort("failed"):route.fulfill({status:200,contentType:"application/json",body:'{"ok":true}'});});
await page.goto("http://127.0.0.1:3096",{waitUntil:"load"});
const open=page.getByRole("button",{name:"Report a problem with this routine"});
await open.click();assert.ok(await page.getByRole("dialog").isVisible());assert.ok(await page.getByRole("button",{name:"Send report",exact:true}).isDisabled());
await page.getByRole("textbox",{name:"What went wrong?"}).fill("The copied instructions have a missing topic.");
await page.getByRole("button",{name:"Copy report",exact:true}).click();assert.match(await page.evaluate(()=>navigator.clipboard.readText()),/Daily Word & Idea/);
for(let n=0;n<20;n++){await page.keyboard.press("Tab");assert.ok(await page.evaluate(()=>document.querySelector("dialog")!.contains(document.activeElement)));}
await page.screenshot({path:out+"/report-disabled-desktop.png",fullPage:true});
await page.keyboard.press("Escape");assert.ok(!await page.getByRole("dialog").isVisible());assert.ok(await open.evaluate(el=>el===document.activeElement));assert.equal(payloads.length,0);
await page.goto("http://127.0.0.1:3096?ready",{waitUntil:"load"});
await page.evaluate(()=>localStorage.setItem("cr_shared_vals_v1",JSON.stringify({PRIVATE:"never attach this saved secret"})));
await open.click();await page.getByRole("button",{name:"Send report",exact:true}).click();assert.equal(payloads.length,0);
await page.getByRole("textbox",{name:"What went wrong?"}).fill("The copied instructions have a missing topic.");
await page.getByRole("textbox",{name:"Reply email (optional)"}).fill("bad");await page.getByRole("button",{name:"Send report",exact:true}).click();assert.equal(payloads.length,0);
await page.getByRole("textbox",{name:"Reply email (optional)"}).fill("fixture@example.invalid");
await page.getByRole("button",{name:"Send report",exact:true}).click();await page.getByRole("alert").waitFor();assert.equal(await page.getByRole("textbox",{name:"What went wrong?"}).inputValue(),"The copied instructions have a missing topic.");
await page.getByRole("button",{name:"Send report",exact:true}).click();await page.getByRole("alert").waitFor();await page.getByRole("button",{name:"Send report",exact:true}).click();await page.getByText("Your report was accepted for delivery.",{exact:true}).waitFor();
assert.equal(payloads.length,3);assert.equal(new Set(payloads.map(p=>p.requestId)).size,1);
assert.deepEqual(Object.keys(payloads[0]).sort(),["slug","category","message","email","website","requestId"].sort());assert.ok(!JSON.stringify(payloads).includes("never attach"));
await page.setViewportSize({width:390,height:844});await page.screenshot({path:out+"/report-success-mobile-fixture.png",fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await page.keyboard.press("Escape");await page.getByRole("button",{name:"Open Quick setup fixture"}).click();await page.getByRole("heading",{name:"Weekly Dinner Plan & Grocery List",exact:true}).waitFor();
await page.getByRole("textbox",{name:"How many dinners?",exact:true}).fill("3");await page.getByRole("textbox",{name:"How many people?",exact:true}).fill("2");await page.getByRole("textbox",{name:"Foods you enjoy",exact:true}).fill("chickpeas and rice");await page.getByRole("textbox",{name:"Foods to leave out",exact:true}).fill("mushrooms");
await page.getByRole("switch",{name:"What's already in the kitchen",exact:true}).check();await page.getByRole("textbox",{name:"What's already in the kitchen",exact:true}).fill("150 g rice");
await page.locator(".qs-manual summary").click();await page.locator(".qs-manual .copybtn").click();
const manual=(await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,"\n");assert.equal(manual,(await page.locator(".qs-tasktext").innerText()).replace(/\r\n/g,"\n"));assert.match(manual,/Dinners to plan: 3/);assert.match(manual,/150 g rice/);
await page.getByRole("button",{name:"Copy phrase",exact:true}).click();const phrase=await page.evaluate(()=>navigator.clipboard.readText());assert.ok(phrase.replace(/\r\n/g,"\n").includes(manual));
assert.equal(errors.length,0,errors.join("\n"));console.log(JSON.stringify({status:"passed",disabledNoPosts:true,dialogFocusTrap:true,escapeRestoresFocus:true,validation:true,failureRetainsText:true,uncertainRetryKey:true,mockedSuccess:true,noSavedContext:true,mobile:true,quickManualEqualsDisplayAndRequest:true,pageErrors:errors}));
}finally{await browser.close();await new Promise<void>(resolve=>server.close(()=>resolve()));}

import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
const base = process.env.GUIDES_URL || "http://127.0.0.1:3091";
const out = "screens/discovery-refresh/guides";
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true, channel: "msedge" });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await context.newPage();
const errors = [], writes = [];
page.on("pageerror", e => errors.push(e.message));
page.on("request", r => { if (!["GET", "HEAD", "OPTIONS"].includes(r.method())) writes.push(r.method() + " " + r.url()); });
const slugs = ["your-first-useful-ai-result", "let-your-assistant-set-it-up", "turn-notes-into-next-steps", "plan-dinners-and-fix-the-grocery-list", "gmail-ai-email-routines", "outlook-calendar-ai-routines", "chatgpt-scheduled-tasks-ideas", "gemini-scheduled-actions", "grok-bot-routines-usage"];
for (const size of [{ width:1440, height:1000 },{ width:390, height:844 }]) {
  await page.setViewportSize(size);
  await page.goto(base + "/guides", { waitUntil:"load" });
  assert.deepEqual(await page.locator(".guide-section>h2").allTextContents(), ["Start here","Try something useful","Get better results"]);
  const links = await page.locator(".guide-section .gcard").evaluateAll(els => els.map(el=>el.getAttribute("href")));
  assert.deepEqual(links, slugs.map(slug=>"/guides/"+slug));
  await page.screenshot({ path:out+"/hub-"+size.width+".png",fullPage:true });
  for (const slug of slugs) {
    const response = await page.goto(base+"/guides/"+slug,{waitUntil:"load"});
    assert.equal(response.status(),200,slug);
    assert.equal(await page.locator("main h1").count(),1,slug);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"),"https://copyroutines.com/guides/"+slug);
    assert.equal(await page.locator("main").getByText(/Option ?[12]/).count(),0,slug);
    assert.equal(await page.locator('main a[href^="/packs/"]').count(),0);
    assert.ok(await page.locator("main .gbody h2").count()>2);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),slug+" overflow");
    if (["your-first-useful-ai-result","plan-dinners-and-fix-the-grocery-list"].includes(slug)) {
      assert.equal(await page.locator(".related .card").count(),1);
      assert.ok((await page.locator(".gbody").innerText()).includes("illustrative"));
      await page.screenshot({path:out+"/"+slug+"-"+size.width+".png",fullPage:true});
    }
  }
}
assert.equal((await page.goto(base+"/guides/placeholder-sample")).status(),404);
await page.setViewportSize({width:1440,height:1000});
await page.goto(base+"/routines/weekly-dinner-plan-and-grocery-list",{waitUntil:"load"});
await page.getByLabel("How many dinners?",{exact:true}).fill("3");
await page.getByLabel("How many people?",{exact:true}).fill("2");
await page.getByLabel("Foods you enjoy",{exact:true}).fill("rice bowls, tomato pasta, eggs, chickpeas, peppers and spinach");
await page.getByLabel("Foods to leave out",{exact:true}).fill("mushrooms, including sauces or stocks containing them");
await page.getByLabel("How long can dinner take?",{exact:true}).fill("30 minutes including preparation");
const kitchen = page.getByRole("switch",{name:"What's already in the kitchen",exact:true});
await kitchen.check();
const optional = page.getByRole("textbox",{name:"What's already in the kitchen",exact:true});
await optional.fill("at least 150 g dry rice; do not assume other staples");
await page.locator(".desk-only .copybtn").click();
const text = await page.evaluate(()=>navigator.clipboard.readText());
assert.ok(text.includes("Dinners to plan: 3"));
assert.ok(text.includes("150 g dry rice"));
assert.ok(text.includes("Leave out what I said is already in the kitchen."));
await kitchen.uncheck();
await page.locator(".desk-only .copybtn").click();
const off = await page.evaluate(()=>navigator.clipboard.readText());
assert.ok(!off.includes("Leave out what I said is already in the kitchen."));
assert.ok(!off.includes("150 g dry rice"));
assert.equal(errors.length,0,errors.join("\n"));
assert.equal(writes.length,0,writes.join("\n"));
console.log(JSON.stringify({status:"passed",routes:slugs.length,viewports:[1440,390],draft404:true,canonical:true,links:true,dinnerManualCopy:true,kitchenToggle:true,pageErrors:errors,nonReadRequests:writes,screenshots:6}));
await browser.close();

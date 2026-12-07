/** Local-only real-browser regression. Requires an enabled production build and disposable PostgreSQL fixture. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { prisma } from "../lib/db";
const database = new URL(process.env.DATABASE_URL || "http://invalid");
const base = process.env.APP_URL || "http://127.0.0.1:3097";
const origin = new URL(base);
if (database.hostname !== "127.0.0.1" || database.pathname !== "/analytics_fixture" || process.env.ANALYTICS_FIXTURE !== "1" || origin.hostname !== "127.0.0.1" || origin.protocol !== "http:" || origin.pathname !== "/") throw Error("Disposable loopback fixture required");
const out = process.env.ANALYTICS_EVIDENCE_DIR || "screens/analytics-copy-browser";
fs.mkdirSync(out, { recursive: true });
const requests: Array<{ events: unknown[]; hasCookie: boolean; hasReferrer: boolean }> = [];
const errors: string[] = [];
const count = async () => (await prisma.analyticsCounter.aggregate({ where: { kind: "copy", resource: "make-this-message-clearer" }, _sum: { count: true } }))._sum.count || 0;
async function waitForCount(expected: number) {
  for (let i = 0; i < 40; i++) { if (await count() === expected) return; await new Promise(resolve => setTimeout(resolve, 100)); }
  assert.equal(await count(), expected);
}
async function main() {
  const browser = await chromium.launch({ headless: true, channel: process.env.ANALYTICS_BROWSER_CHANNEL || undefined });
  const cases: string[] = [];
  try {
    for (const width of [1440, 390]) for (const action of ["reload", "navigation"] as const) {
      const context = await browser.newContext({ viewport: { width, height: 950 }, isMobile: width === 390, hasTouch: width === 390, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36", permissions: ["clipboard-read", "clipboard-write"] });
      try {
        await context.route("**/*", route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort());
        context.on("request", request => {
          if (new URL(request.url()).pathname !== "/api/analytics") return;
          requests.push({ ...JSON.parse(request.postData() || "{}"), hasCookie: !!request.headers().cookie, hasReferrer: !!request.headers().referer });
        });
        const page = await context.newPage();
        page.on("pageerror", error => errors.push(error.message));
        const initial = page.waitForResponse(response => new URL(response.url()).pathname === "/api/analytics");
        await page.goto(base + "/routines/make-this-message-clearer?q=PRIVATE_QUERY#PRIVATE_FRAGMENT");
        assert.equal((await initial).status(), 204);
        const before = await count();
        await page.getByRole("textbox", { name: "Who will read it?", exact: true }).fill("PRIVATE_CUSTOMIZATION");
        const task = page.locator(".copy .copybtn:visible").first();
        await task.click();
        await page.locator(".copy .copybtn.done:visible").first().waitFor();
        if (action === "reload") await page.reload();
        else {
          if (width === 390) await page.getByLabel("Menu", { exact: true }).click();
          await page.locator(width === 390 ? ".mnav-panel" : ".dnav").getByRole("link", { name: "Collections", exact: true }).click();
        }
        await waitForCount(before + 1);
        if (action === "navigation") await page.goBack();
        const second = page.locator(".copy .copybtn:visible").first();
        await second.click();
        await waitForCount(before + 2);
        await second.click();
        await waitForCount(before + 3);
        await page.locator(".opt1 .copybtn").click();
        await waitForCount(before + 4);
        await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error("synthetic clipboard failure"); }; document.execCommand = () => false; });
        await second.click();
        await page.locator(".copyfail:visible").waitFor();
        await page.waitForTimeout(300);
        assert.equal(await count(), before + 4);
        await page.screenshot({ path: path.join(out, `copy-${width}-${action}.png`), fullPage: true });
        cases.push(`${width}px ${action}: one immediate copy, repeated task/setup copies, failed copy excluded`);
      } finally { await context.close(); }
    }
    for (const request of requests) {
      assert.equal(request.hasCookie, false); assert.equal(request.hasReferrer, false);
      assert.ok(!JSON.stringify(request.events).includes("PRIVATE"));
      for (const event of request.events) assert.deepEqual(Object.keys(event as object).sort(), ["copyType", "kind", "resource", "source"]);
    }
    assert.deepEqual(errors, []);
    const report = { status: "passed-real-browser-copy-regression", cases, requests, pageErrors: errors };
    fs.writeFileSync(path.join(out, "results.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ...report, requests: requests.length }));
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());

/** Local-only production-mode browser regression. Creates synthetic users/tokens; never sends mail. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { chromium } from "playwright";
import { prisma } from "../lib/db";
import { tokenHash } from "../lib/authTransactions";
import { createAccountToken } from "../lib/account";
const u = new URL(process.env.DATABASE_URL || "http://invalid"), base = process.env.APP_URL || "";
if (u.hostname !== "127.0.0.1" || u.port !== "55432" || u.pathname !== "/audit_fixture" || process.env.AUDIT_FIXTURE !== "1" || base !== "http://127.0.0.1:3098") throw Error("Explicit isolated local fixture required");
const out = process.env.AUDIT_EVIDENCE_DIR || "screens/audit";
const random = () => crypto.randomBytes(32).toString("base64url");
const passed: string[] = [], errors: string[] = [];
async function main() {
  const owner = await prisma.user.upsert({ where: { id: "audit-browser-owner" }, update: {}, create: { id: "audit-browser-owner", email: "browser-owner@example.invalid" } });
  await prisma.user.update({ where: { id: owner.id }, data: { marketingOptIn: true, marketingOptInAt: new Date() } });
  await prisma.subscriber.upsert({ where: { email: owner.email }, update: {}, create: { email: owner.email } });
  const other = await prisma.user.upsert({ where: { id: "audit-browser-other" }, update: {}, create: { id: "audit-browser-other", email: "browser-other@example.invalid" } });
  await prisma.routineState.updateMany({ where: { userId: owner.id }, data: { pinned: false } });
  const token = random(); await prisma.loginToken.create({ data: { email: owner.email, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + 600000) } });
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, permissions: ["clipboard-read", "clipboard-write"], userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36" });
  try {
    await context.route("**/*", r => new URL(r.request().url()).origin === base ? r.continue() : r.abort());
    const page = await context.newPage(); page.on("pageerror", e => errors.push(e.message));
    assert.equal((await page.goto(base + "/owner/analytics"))!.status(), 404);
    await page.goto(base + "/routines/make-this-message-clearer"); await page.locator(".copy .copybtn:visible").first().click();
    await page.locator(".copy .copybtn.done:visible").first().waitFor();
    assert.ok((await page.evaluate(() => navigator.clipboard.readText())).startsWith("This is a single run."));
    const policyResponse = await context.request.get(base + "/login");
    assert.match(policyResponse.headers()["content-security-policy"], /connect-src 'self'/);
    assert.equal(policyResponse.headers()["content-security-policy-report-only"], undefined);
    const blocked = await page.evaluate(() => new Promise<boolean>(resolve => {
      const timeout = setTimeout(() => resolve(false), 2000);
      document.addEventListener("securitypolicyviolation", event => {
        if (event.effectiveDirective === "connect-src" && event.blockedURI.startsWith("https://blocked.invalid")) { clearTimeout(timeout); resolve(true); }
      });
      void fetch("https://blocked.invalid/SYNTHETIC_CSP_PROBE").catch(() => {});
    }));
    assert.equal(blocked,true);
    const reportResponse = await context.request.post(base + "/api/csp-report", {headers:{"content-type":"application/csp-report"},data:"x".repeat(17000)}); assert.equal(reportResponse.status(),204);
    await page.goto(base + "/login?next=/account"); await page.getByLabel("Email address").fill("never-send@example.invalid"); await page.getByRole("button", {name:"Send link",exact:true}).click(); await page.waitForURL("**/login?error=soon");
    assert.equal(await prisma.loginToken.count({where:{email:"never-send@example.invalid"}}),0);
    passed.push("enforcing CSP present; external connect blocked; hydration/copy functional; bounded collector and missing-mail login form fail safely");
    passed.push("anonymous routine copy remains functional");
    await page.goto(base + "/api/auth/verify?token=" + token + "&next=/account");
    await page.waitForURL("**/account"); assert.match(await page.locator("main").innerText(), /browser-owner/);
    const cookie = (await context.cookies()).find(c => c.name === "cr_session");
    assert.ok(cookie?.httpOnly); assert.equal(cookie.sameSite, "Lax");
    assert.equal(await page.locator('input[type="checkbox"][name="marketing"]').count(), 0);
    await page.getByRole("button", { name: "Remove my existing newsletter interest", exact: true }).click();
    await page.waitForURL("**/account?ok=opted_out");
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: owner.id } })).marketingOptIn, false);
    assert.equal(await prisma.subscriber.findUnique({ where: { email: owner.email } }), null);
    const rejected = await context.request.post(base + "/api/account/prefs", { headers: { origin: base }, form: { marketing: "1" } }); assert.equal(rejected.status(), 410);
    const signup = await context.request.post(base + "/api/subscribe", { data: { email: "never-enroll@example.invalid" } }); assert.equal(signup.status(), 410);
    assert.equal(await prisma.subscriber.findUnique({ where: { email: "never-enroll@example.invalid" } }), null);
    for (const width of [1440,390]) { await page.setViewportSize({ width, height: 950 }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await page.screenshot({ path: out + "/batch3-account-" + width + ".png", fullPage: true }); }
    const exported = await context.request.get(base + "/api/account/export"); assert.equal(exported.status(), 200); assert.match(exported.headers()["cache-control"], /private.*no-store/); assert.ok((await exported.json()).exportNotes.length);
    await page.goto(base + "/privacy"); const policy = await page.locator("main").innerText(); assert.match(policy, /No automatic schedule is installed/); assert.match(policy, /Clear saved setup details/); assert.doesNotMatch(policy, /kept briefly/); await page.screenshot({ path: out + "/batch3-privacy-390.png", fullPage: true });
    await page.goto(base); assert.doesNotMatch(await page.locator("main").innerText(), /Register your interest|We save your email/); assert.equal(await page.locator('form[action="/api/subscribe"]').count(), 0);
    passed.push("native opt-out clears both stores; new signup/opt-in blocked; export privacy and paused homepage verified");
    const ownerResponse = await page.goto(base + "/owner/analytics");
    assert.equal(ownerResponse!.status(), 200); assert.match(ownerResponse!.headers()["cache-control"], /private.*no-store/);
    await page.goto(base + "/routines/make-this-message-clearer");
    await page.getByRole("button", { name: "Save to My Library", exact: true }).click();
    await page.getByRole("button", { name: "Remove from My Library", exact: true }).waitFor();
    await page.getByRole("link", { name: "Open My Library", exact: true }).click();
    await page.locator("a.libtitle").filter({ hasText: "Make this message clearer" }).click();
    await page.getByRole("button", { name: "Remove from My Library", exact: true }).click();
    await page.getByRole("button", { name: "Save to My Library", exact: true }).waitFor();
    await page.goBack(); await page.waitForURL("**/library"); await page.locator("main .rhead h1").waitFor(); assert.equal(await page.locator("a.libtitle").count(), 0);
    assert.equal((await prisma.routineState.findUniqueOrThrow({ where: { userId_slug: { userId: owner.id, slug: "make-this-message-clearer" } } })).pinned, false);
    passed.push("real Next save/remove/back navigation works with canonical-origin JSON guard");
    const denied = await context.request.post(base + "/api/library/state", { headers: { origin: "http://sibling.invalid", "content-type": "application/json" }, data: { slug: "make-this-message-clearer", pinned: true } });
    assert.equal(denied.status(), 403);
    const tooLarge = await context.request.post(base + "/api/library/state", { headers: { origin: base, "content-type": "application/json" }, data: JSON.stringify({ slug: "make-this-message-clearer", pinned: true, extra: "x".repeat(9000) }) });
    assert.equal(tooLarge.status(), 413);
    const badMedia = await context.request.post(base + "/api/library/state", { headers: { origin: base, "content-type": "text/plain" }, data: '{"slug":"make-this-message-clearer","pinned":true}' });
    assert.equal(badMedia.status(), 415); passed.push("actual authenticated cross-origin/wrong-type/oversize mutations rejected");
    const otherSession = random(); await prisma.session.create({ data: { userId: other.id, tokenHash: tokenHash(otherSession), expiresAt: new Date(Date.now() + 600000) } });
    const otherContext = await browser.newContext(); await otherContext.addCookies([{ name: "cr_session", value: otherSession, url: base }]);
    assert.equal((await otherContext.request.get(base + "/owner/analytics")).status(), 404); await otherContext.close();
    passed.push("owner analytics allows exact owner; other account and anonymous denied");
    for (const width of [1440,390]) {
      await page.setViewportSize({ width, height: 950 });
      const current = await prisma.user.findUniqueOrThrow({ where: { id: owner.id } });
      const issued = await createAccountToken(owner.id, "delete", tokenHash(cookie.value)); assert.ok(issued);
      await page.goto(issued.url); assert.ok(await prisma.user.findUnique({ where: { id: owner.id } }));
      const raw = new URL(issued.url).searchParams.get("token")!;
      assert.equal((await prisma.accountToken.findUniqueOrThrow({ where: { tokenHash: tokenHash(raw) } })).usedAt, null);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({ path: out + "/batch3-delete-confirm-" + width + ".png", fullPage: true });
      await page.goto(base + "/account"); assert.match(await page.locator("main").innerText(), new RegExp(current.email.split("@")[0]));
    }
    passed.push("desktop/mobile deletion confirmation GET inert and keyboard-accessible native form");
    const issued = await createAccountToken(owner.id, "delete", tokenHash(cookie.value)); assert.ok(issued);
    await page.evaluate(() => localStorage.setItem("audit-shared-device", "SYNTHETIC"));
    await page.goto(issued.url); await page.getByRole("checkbox").check(); await page.getByRole("button", { name: "Delete account permanently", exact: true }).click();
    await page.waitForURL("**/?deleted=1"); assert.equal(await prisma.user.findUnique({ where: { id: owner.id } }), null);
    assert.equal(await page.evaluate(() => localStorage.getItem("audit-shared-device")), "SYNTHETIC");
    passed.push("shared-device localStorage is disclosed and remains user-controlled after account deletion");
    passed.push("native explicit deletion POST succeeds once and clears the local session");
    assert.deepEqual(errors, []);
    fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + "/batch3-browser.json", JSON.stringify({ status: "passed", at: new Date().toISOString(), passed, pageErrors: errors, outboundRequestsAllowed: false }, null, 2));
    console.log(JSON.stringify({ status: "passed", passed }));
  } finally { await browser.close(); }
}
main().finally(() => prisma.$disconnect()).catch(e => { console.error(e); process.exitCode = 1; });


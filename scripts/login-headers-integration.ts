/** Local fixture only. Exercises the real Next HTTP route; no email or provider access. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { prisma } from "../lib/db";
import { tokenHash } from "../lib/authTransactions";

const database = new URL(process.env.DATABASE_URL || "http://invalid");
const base = process.env.APP_URL;
if (database.hostname !== "127.0.0.1" || database.port !== "55432" || database.pathname !== "/audit_fixture" || process.env.AUDIT_FIXTURE !== "1" || base !== "http://127.0.0.1:3098") throw Error("Explicit independent localhost audit_fixture required");
const prefix = "login-headers-" + crypto.randomBytes(8).toString("hex");
const email = prefix + "@example.invalid";
const expiredEmail = prefix + "-expired@example.invalid";
const valid = crypto.randomBytes(32).toString("base64url");
const expired = crypto.randomBytes(32).toString("base64url");
const passed: string[] = [];
function privateResponse(response: Response) {
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}
async function rejected(token: string | null, label: string) {
  const url = new URL("/api/auth/verify", base);
  if (token !== null) url.searchParams.set("token", token);
  const response = await fetch(url, { redirect: "manual" });
  privateResponse(response);
  assert.equal(response.headers.get("location"), base + "/login?error=expired");
  assert.equal(response.headers.get("set-cookie"), null);
  passed.push(label);
}
async function main() {
  try {
    await prisma.loginToken.createMany({ data: [
      { email, tokenHash: tokenHash(valid), expiresAt: new Date(Date.now() + 600000) },
      { email: expiredEmail, tokenHash: tokenHash(expired), expiresAt: new Date(Date.now() - 60000) },
    ] });
    await rejected(null, "missing token");
    await rejected("malformed", "malformed token");
    await rejected(crypto.randomBytes(32).toString("base64url"), "unknown token");
    await rejected(expired, "expired token");
    const success = await fetch(base + "/api/auth/verify?token=" + valid + "&next=%2Flibrary", { redirect: "manual" });
    privateResponse(success);
    assert.equal(success.headers.get("location"), base + "/library");
    const cookie = success.headers.get("set-cookie") || "";
    assert.match(cookie, /cr_session=/);
    assert.match(cookie, /HttpOnly/i);
    assert.match(cookie, /SameSite=lax/i);
    assert.match(cookie, /Secure/i);
    assert.equal(await prisma.session.count({ where: { user: { email } } }), 1);
    passed.push("valid token retains private headers, one secure session and requested internal destination");
    await rejected(valid, "reused token");
    assert.equal(await prisma.session.count({ where: { user: { email } } }), 1);
    assert.equal(await prisma.user.count({ where: { email: expiredEmail } }), 0);
    const report = { at: new Date().toISOString(), passed, count: passed.length, productionWrites: 0, emailsSent: 0 };
    const out = process.env.AUDIT_EVIDENCE_DIR;
    if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + "/login-headers-http.json", JSON.stringify(report, null, 2)); }
    console.log(JSON.stringify(report));
  } finally {
    await prisma.session.deleteMany({ where: { user: { email } } });
    await prisma.user.deleteMany({ where: { email: { in: [email, expiredEmail] } } });
    await prisma.loginToken.deleteMany({ where: { tokenHash: { in: [tokenHash(valid), tokenHash(expired)] } } });
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());

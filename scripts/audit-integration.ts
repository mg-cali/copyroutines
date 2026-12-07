/** Destructive only inside the explicitly named local synthetic fixture. No mail/network sends. */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { prisma } from "../lib/db";
import { redeemLoginToken, tokenHash } from "../lib/authTransactions";
import { createAccountToken, verifyEmailChange, deleteAccountFromToken } from "../lib/account";
import { checkAndHit, LOGIN_RULES, FEEDBACK_RULES } from "../lib/rateLimit";
import { prismaRateStore } from "../lib/rateStore";
import { GET as deletionGet, POST as deletionPost } from "../app/api/account/delete/confirm/route";
import { POST as requestLogin } from "../app/api/auth/request/route";
import { feedbackHandler } from "../lib/feedbackRoute";
const u = new URL(process.env.DATABASE_URL || "http://invalid");
if (u.hostname !== "127.0.0.1" || u.port !== "55432" || u.pathname !== "/audit_fixture" || process.env.AUDIT_FIXTURE !== "1") throw Error("Independent local audit_fixture required");
const origin = "http://127.0.0.1:3098";
if (process.env.APP_URL !== origin) throw Error("Exact local origin required");
const out = process.env.AUDIT_EVIDENCE_DIR || "screens/audit";
const passed: string[] = [];
const random = () => crypto.randomBytes(32).toString("base64url");
const actionToken = (url: string) => new URL(url).searchParams.get("token")!;
async function login(email: string) {
  const token = random();
  await prisma.loginToken.create({ data: { email, tokenHash: tokenHash(token), expiresAt: new Date(Date.now() + 60000) } });
  return token;
}
async function user(email: string) { return prisma.user.create({ data: { email } }); }
async function session(userId: string) { const t = random(); await prisma.session.create({ data: { userId, tokenHash: tokenHash(t), expiresAt: new Date(Date.now() + 60000) } }); return t; }
async function trigger(table: string, name: string, body: string) {
  await prisma.$executeRawUnsafe('CREATE FUNCTION "' + name + '"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN ' + body + '; RETURN NEW; END $$');
  await prisma.$executeRawUnsafe('CREATE TRIGGER "' + name + '" BEFORE INSERT OR UPDATE OR DELETE ON "' + table + '" FOR EACH ROW EXECUTE FUNCTION "' + name + '"()');
}
async function drop(table: string, name: string) { await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "' + name + '" ON "' + table + '"'); await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS "' + name + '"()'); }
async function main() {
  await prisma.accountToken.deleteMany(); await prisma.session.deleteMany(); await prisma.routineState.deleteMany();
  await prisma.loginToken.deleteMany(); await prisma.user.deleteMany(); await prisma.purchase.deleteMany(); await prisma.subscriber.deleteMany(); await prisma.rateHit.deleteMany();
  const t = await login("login@example.invalid");
  const results = await Promise.all(Array.from({ length: 8 }, () => redeemLoginToken(t)));
  assert.equal(results.filter(Boolean).length, 1); assert.equal(await prisma.session.count(), 1);
  assert.equal(await redeemLoginToken(t), null);
  const expired = await login("expired@example.invalid");
  await prisma.loginToken.update({ where: { tokenHash: tokenHash(expired) }, data: { expiresAt: new Date(Date.now() - 1000) } });
  assert.equal(await redeemLoginToken(expired), null); assert.equal(await redeemLoginToken("invalid"), null);
  passed.push("expired and malformed login links rejected");
  passed.push("8 concurrent login redemptions -> exactly 1 session; replay rejected");
  const failed = await login("rollback@example.invalid");
  await trigger("Session", "fixture_session_failure", "RAISE EXCEPTION 'synthetic session failure'");
  try {
    await assert.rejects(redeemLoginToken(failed));
    assert.equal((await prisma.loginToken.findUniqueOrThrow({ where: { tokenHash: tokenHash(failed) } })).usedAt, null);
    assert.equal(await prisma.user.count({ where: { email: "rollback@example.invalid" } }), 0);
  } finally { await drop("Session", "fixture_session_failure"); }
  assert.ok(await redeemLoginToken(failed));
  passed.push("session failure rolls back login claim and user creation; same link remains usable");
  const who = await user("before@example.invalid"), keep = await session(who.id);
  const revoked = await session(who.id);
  const purchase = await prisma.purchase.create({ data: { email: who.email, packSlug: "fixture", saleId: "fixture-sale", raw: '{"buyer":"synthetic"}' } });
  await prisma.subscriber.create({ data: { email: who.email } });
  await login(who.email); await login("after@example.invalid");
  const deletion = actionToken((await createAccountToken(who.id, "delete", tokenHash(keep)))!.url);
  const change = actionToken((await createAccountToken(who.id, "email_change", tokenHash(keep), "after@example.invalid"))!.url);
  await trigger("Subscriber", "fixture_subscriber_failure", "RAISE EXCEPTION 'synthetic subscriber failure'");
  try {
    await assert.rejects(verifyEmailChange(change));
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: who.id } })).email, who.email);
    assert.equal((await prisma.purchase.findUniqueOrThrow({ where: { id: purchase.id } })).email, who.email);
    assert.equal((await prisma.accountToken.findUniqueOrThrow({ where: { tokenHash: tokenHash(change) } })).usedAt, null);
    assert.equal(await prisma.session.count({ where: { userId: who.id } }), 2);
    assert.equal(await prisma.loginToken.count({ where: { email: { in: [who.email, "after@example.invalid"] }, usedAt: null } }), 2);
  } finally { await drop("Subscriber", "fixture_subscriber_failure"); }
  const changed = await Promise.all(Array.from({ length: 8 }, () => verifyEmailChange(change)));
  assert.equal(changed.filter(Boolean).length, 1); assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: who.id } })).email, "after@example.invalid");
  assert.equal((await prisma.purchase.findUniqueOrThrow({ where: { id: purchase.id } })).email, "after@example.invalid");
  assert.equal(await prisma.session.count({ where: { userId: who.id } }), 1);
  assert.ok(await prisma.session.findUnique({ where: { tokenHash: tokenHash(keep) } }));
  assert.equal(await prisma.loginToken.count({ where: { email: { in: [who.email, "after@example.invalid"] }, usedAt: null } }), 0);
  assert.equal(await deleteAccountFromToken(deletion), null);
  assert.equal(await createAccountToken(who.id, "delete", tokenHash(revoked)), null);
  assert.equal(await createAccountToken(who.id, "email_change", tokenHash(revoked), "takeover@example.invalid"), null);
  const currentIssue = await createAccountToken(who.id, "delete", tokenHash(keep));
  assert.equal(currentIssue?.recipient, "after@example.invalid");
  const issuedTogether = await Promise.all(Array.from({ length: 8 }, () => createAccountToken(who.id, "delete", tokenHash(keep))));
  assert.equal(issuedTogether.filter(Boolean).length, 8);
  assert.equal(await prisma.accountToken.count({ where: { userId: who.id, purpose: "delete", usedAt: null } }), 1);
  passed.push("concurrent account-token issuance serializes invalidation; only one newest token remains unused");
  passed.push("delayed pre-change authorization cannot issue tokens after session revocation; recipient is current identity");
  passed.push("email-change rollback preserves identity, purchase, tokens and sessions; concurrent success once; kept session only and stale delete/login links revoked");
  const victim = await user("delete@example.invalid");
  const history = await prisma.purchase.create({ data: { email: victim.email, packSlug: "fixture", saleId: "kept-sale" } });
  const victimSession = await session(victim.id);
  const del = actionToken((await createAccountToken(victim.id, "delete", tokenHash(victimSession)))!.url);
  const get = await deletionGet(new Request(origin + "/api/account/delete/confirm?token=" + del));
  assert.equal(get.status, 200); assert.match(await get.text(), /method="post"/);
  assert.equal(get.headers.get("referrer-policy"), "no-referrer"); assert.equal(get.headers.get("cache-control"), "private, no-store");
  assert.ok(await prisma.user.findUnique({ where: { id: victim.id } }));
  assert.equal((await prisma.accountToken.findUniqueOrThrow({ where: { tokenHash: tokenHash(del) } })).usedAt, null);
  for (const headers of [{ origin: "https://sibling.invalid", "content-type": "application/x-www-form-urlencoded" }, { "content-type": "application/x-www-form-urlencoded" }, { origin, "content-type": "text/plain" }] as Record<string,string>[]) {
    const r = await deletionPost(new Request(origin + "/api/account/delete/confirm", { method: "POST", headers, body: new URLSearchParams({ token: del, confirm: "DELETE" }).toString() }));
    assert.ok([403,415].includes(r.status));
  }
  await trigger("User", "fixture_delete_failure", "RAISE EXCEPTION 'synthetic delete failure'");
  try {
    await assert.rejects(deleteAccountFromToken(del));
    assert.equal((await prisma.purchase.findUniqueOrThrow({ where: { id: history.id } })).email, victim.email);
    assert.equal((await prisma.accountToken.findUniqueOrThrow({ where: { tokenHash: tokenHash(del) } })).usedAt, null);
  } finally { await drop("User", "fixture_delete_failure"); }
  const deleted = await Promise.all(Array.from({ length: 8 }, () => deletionPost(new Request(origin + "/api/account/delete/confirm", { method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: del, confirm: "DELETE" }).toString() }))));
  assert.equal(deleted.filter(r => r.status === 303).length, 1); assert.equal(await prisma.user.count({ where: { id: victim.id } }), 0);
  assert.equal((await prisma.purchase.findUniqueOrThrow({ where: { id: history.id } })).saleId, "kept-sale");
  passed.push("valid deletion GET inert; missing/cross-origin/wrong-type POST denied; rollback restores claim/history; 8 POSTs delete once and retain sale metadata");
  await prisma.rateHit.deleteMany();
  const claims = await Promise.all(Array.from({ length: 30 }, () => checkAndHit(prismaRateStore, LOGIN_RULES("fixture-ip", "rate@example.invalid"))));
  assert.equal(claims.filter(x => x.ok).length, 5); assert.equal(await prisma.rateHit.count(), 10);
  await prisma.rateHit.create({ data: { key: "expired-fixture", createdAt: new Date(Date.now() - 25 * 3600000) } });
  assert.equal((await prismaRateStore.claim(LOGIN_RULES("cleanup-ip", "cleanup@example.invalid"), new Date())).ok, true);
  assert.equal(await prisma.rateHit.count({ where: { key: "expired-fixture" } }), 0);
  passed.push("bounded rate retention removes stale hits on accepted claims");
  passed.push("30 durable concurrent two-rule claims -> 5 accepted, exactly 10 hits, no partial denied writes");
  await prisma.rateHit.deleteMany();
  let sends = 0;
  const handler = feedbackHandler({ origin, available: () => true, publishedRoutine: () => ({ slug: "daily-word-and-idea", title: "Fixture" }), store: prismaRateStore, send: async () => { sends++; } });
  const report = { slug: "daily-word-and-idea", category: "setup", message: "A synthetic report with enough text.", email: "", requestId: "6c70fd82-8c11-4d66-a109-421b361b4546" };
  const reports = await Promise.all(Array.from({ length: 12 }, () => handler(new Request(origin + "/api/routine-feedback", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(report) }))));
  assert.equal(reports.filter(r => r.status === 200).length, 5); assert.equal(sends, 5);
  passed.push("real feedback handler concurrency respects durable limit; send dependency mocked, no email");
  await trigger("RateHit", "fixture_rate_failure", "RAISE EXCEPTION 'synthetic rate failure'");
  const originalFetch = globalThis.fetch, key = process.env.RESEND_API_KEY;
  let mailAttempts = 0; globalThis.fetch = async () => { mailAttempts++; throw Error("No outbound network allowed"); }; process.env.RESEND_API_KEY = "synthetic-never-a-real-key";
  try {
    assert.equal((await checkAndHit(prismaRateStore, FEEDBACK_RULES("new-ip"))).unavailable, true);
    const res = await requestLogin(new Request(origin + "/api/auth/request", { method: "POST", headers: { origin, "content-type": "application/x-www-form-urlencoded" }, body: "email=mail-failure%40example.invalid" }));
    assert.equal(res.status, 503); assert.equal(mailAttempts, 0);
    assert.equal(await prisma.loginToken.count({ where: { email: "mail-failure@example.invalid" } }), 0);
  } finally { globalThis.fetch = originalFetch; if (key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = key; await drop("RateHit", "fixture_rate_failure"); }
  passed.push("real rate-store insert failure rolls back and blocks login mail/token creation");
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + "/batch1-postgres.json", JSON.stringify({ status: "passed", at: new Date().toISOString(), database: "local audit_fixture only", passed, noRealEmails: true }, null, 2));
  console.log(JSON.stringify({ status: "passed", passed }));
}
main().finally(() => prisma.$disconnect()).catch(e => { console.error(e); process.exitCode = 1; });



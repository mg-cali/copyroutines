import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { prisma } from "../lib/db";
import { tokenHash } from "../lib/authTransactions";
import { createAccountToken, deleteAccountFromToken, buildExport, setMarketingOptIn } from "../lib/account";
import { cleanupAuthData } from "../lib/authCleanup";
import { POST as subscribe } from "../app/api/subscribe/route";
const u = new URL(process.env.DATABASE_URL || "http://invalid");
if (u.hostname !== "127.0.0.1" || u.port !== "55432" || u.pathname !== "/audit_fixture" || process.env.AUDIT_FIXTURE !== "1") throw Error("Isolated local audit_fixture only");
const out = process.env.AUDIT_EVIDENCE_DIR || "screens/audit";
const passed: string[] = [], tag = crypto.randomBytes(8).toString("hex"), now = new Date(), old = new Date(now.getTime() - 8 * 86400_000);
const random = () => crypto.randomBytes(32).toString("base64url");
async function failure(table: string, name: string) {
  await prisma.$executeRawUnsafe('CREATE FUNCTION "' + name + '"() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION \'synthetic rollback\'; END $$');
  await prisma.$executeRawUnsafe('CREATE TRIGGER "' + name + '" BEFORE UPDATE OR DELETE ON "' + table + '" FOR EACH ROW EXECUTE FUNCTION "' + name + '"()');
}
async function restore(table: string, name: string) { await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS "' + name + '" ON "' + table + '"'); await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS "' + name + '"()'); }
async function main() {
  const user = await prisma.user.create({ data: { email: tag + "@batch2.example.invalid", marketingOptIn: true, marketingOptInAt: now } });
  const sub = await prisma.subscriber.create({ data: { email: user.email } });
  await failure("User", "fixture_optout_failure");
  try {
    await assert.rejects(setMarketingOptIn(user.id, false));
    assert.ok(await prisma.subscriber.findUnique({ where: { id: sub.id } }));
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).marketingOptIn, true);
  } finally { await restore("User", "fixture_optout_failure"); }
  await setMarketingOptIn(user.id, false);
  assert.equal(await prisma.subscriber.findUnique({ where: { email: user.email } }), null);
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).marketingOptIn, false);
  await assert.rejects(setMarketingOptIn(user.id, true));
  passed.push("explicit opt-out clears both consent stores atomically; failure restores both; new opt-in rejected");
  const beforeSubs = await prisma.subscriber.count(), beforeUsers = await prisma.user.count();
  const response = await subscribe();
  assert.equal(response.status, 410);
  assert.equal(await prisma.subscriber.count(), beforeSubs); assert.equal(await prisma.user.count(), beforeUsers);
  passed.push("parked subscription endpoint does not parse/store an address or create users");
  const purchase = await prisma.purchase.create({ data: { email: user.email, packSlug: "fixture", source: "historical", saleId: "sale-" + tag, refunded: true, raw: "RAW_MARKER_PRIVATE", licenseKey: "PRIVATE_LICENSE" } });
  const unrelated = await prisma.purchase.create({ data: { email: "unrelated-" + tag + "@batch2.example.invalid", packSlug: "fixture", raw: "UNRELATED_UNCHANGED", licenseKey: "UNCHANGED" } });
  const exportData = await buildExport(user.id, user.email);
  assert.ok(!JSON.stringify(exportData).includes("RAW_MARKER_PRIVATE")); assert.ok(!JSON.stringify(exportData).includes("PRIVATE_LICENSE")); assert.ok(exportData.exportNotes.length);
  assert.equal((await prisma.purchase.findUniqueOrThrow({ where: { id: purchase.id } })).raw, "RAW_MARKER_PRIVATE");
  passed.push("export fixed allowlist omits raw/license values and explains scope; exporting does not modify history");
  const s = random(); await prisma.session.create({ data: { userId: user.id, tokenHash: tokenHash(s), expiresAt: new Date(now.getTime() + 600000) } });
  const issued = await createAccountToken(user.id, "delete", tokenHash(s)); assert.ok(issued);
  await deleteAccountFromToken(new URL(issued.url).searchParams.get("token")!);
  const kept = await prisma.purchase.findUniqueOrThrow({ where: { id: purchase.id } });
  assert.equal(kept.raw, null); assert.equal(kept.licenseKey, null); assert.match(kept.email, /@deleted.copyroutines.invalid$/);
  assert.equal(kept.saleId, "sale-" + tag); assert.equal(kept.refunded, true); assert.equal(kept.source, "historical");
  const other = await prisma.purchase.findUniqueOrThrow({ where: { id: unrelated.id } }); assert.equal(other.raw, "UNRELATED_UNCHANGED"); assert.equal(other.licenseKey, "UNCHANGED");
  passed.push("future explicit account deletion minimizes only associated raw/license data; sale/refund records and unrelated history preserved");
  const cleaner = await prisma.user.create({ data: { email: "cleanup-" + tag + "@batch2.example.invalid" } });
  const prefix = "000_batch2_" + tag;
  await prisma.loginToken.createMany({ data: Array.from({ length: 151 }, (_, i) => ({ id: prefix + "_" + String(i).padStart(3,"0"), email: cleaner.email, tokenHash: tokenHash(random()), expiresAt: old })) });
  const active = await prisma.loginToken.create({ data: { email: cleaner.email, tokenHash: tokenHash(random()), expiresAt: new Date(now.getTime() + 600000) } });
  const recent = await prisma.loginToken.create({ data: { email: cleaner.email, tokenHash: tokenHash(random()), expiresAt: new Date(now.getTime() - 86400_000) } });
  const action = await prisma.accountToken.create({ data: { userId: cleaner.id, purpose: "delete", tokenHash: tokenHash(random()), expiresAt: old } });
  const session = await prisma.session.create({ data: { userId: cleaner.id, tokenHash: tokenHash(random()), expiresAt: old } });
  await prisma.rateHit.create({ data: { key: prefix, createdAt: new Date(now.getTime() - 25 * 3600_000) } });
  const dry = await cleanupAuthData(false, now); assert.equal(dry.mode, "dry-run"); assert.equal(dry.selected.login, 100);
  assert.equal(await prisma.loginToken.count({ where: { id: { startsWith: prefix } } }), 151);
  await failure("Session", "fixture_cleanup_failure");
  try {
    await assert.rejects(cleanupAuthData(true, now));
    assert.equal(await prisma.loginToken.count({ where: { id: { startsWith: prefix } } }), 151);
    assert.ok(await prisma.accountToken.findUnique({ where: { id: action.id } }));
    assert.ok(await prisma.session.findUnique({ where: { id: session.id } }));
  } finally { await restore("Session", "fixture_cleanup_failure"); }
  const applied = await cleanupAuthData(true, now); assert.equal(applied.selected.login, 100);
  assert.equal(await prisma.loginToken.count({ where: { id: { startsWith: prefix } } }), 51);
  assert.ok(await prisma.loginToken.findUnique({ where: { id: active.id } })); assert.ok(await prisma.loginToken.findUnique({ where: { id: recent.id } }));
  assert.equal(await prisma.accountToken.findUnique({ where: { id: action.id } }), null); assert.equal(await prisma.session.findUnique({ where: { id: session.id } }), null);
  assert.ok(await prisma.user.findUnique({ where: { id: cleaner.id } })); assert.ok(await prisma.purchase.findUnique({ where: { id: unrelated.id } }));
  passed.push("cleanup dry-run is inert; max100/table; active and recently expired auth rows preserved; accounts/history untouched");
  passed.push("cleanup failure after token deletion rolls back the complete batch; retry succeeds");
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + "/batch2-postgres.json", JSON.stringify({ status: "passed", at: new Date().toISOString(), passed, isolatedDatabase: "127.0.0.1:55432/audit_fixture", noRealMail: true }, null, 2));
  console.log(JSON.stringify({ status: "passed", passed }));
}
main().finally(() => prisma.$disconnect()).catch(e => { console.error(e); process.exitCode = 1; });


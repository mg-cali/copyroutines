import crypto from "node:crypto";
import type { Prisma, AccountToken, User } from "@prisma/client";
import { lockUser, lockIdentity } from "./authTransactions";
import { validToken } from "./requestSecurity";
import { prisma } from "./db";
import { appUrl, normEmail } from "./auth";

const hash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
const token = () => crypto.randomBytes(32).toString("base64url");

export const isValidEmail = (e: string) =>
  e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** The public result does not say whether the new address is already registered. */
export function emailChangePlan(taken: boolean): { issueToken: boolean; notifyCurrent: true; publicOk: "email_sent" } {
  return { issueToken: !taken, notifyCurrent: true, publicOk: "email_sent" };
}

/** Anonymized purchase email kept for historical tax records after account deletion. */
export function anonymizedPurchaseEmail(purchaseId: string) {
  return `deleted+${purchaseId}@deleted.copyroutines.invalid`;
}

export type ExportPayload = {
  exportedAt: string;
  profile: { id: string; email: string; createdAt: string; marketingOptIn: boolean; marketingOptInAt: string | null };
  purchases: { id: string; packSlug: string; source: string; saleId: string | null; refunded: boolean; createdAt: string }[];
  libraryState: { slug: string; pinned: boolean; setupStatus: string; updatedAt: string }[];
  subscriber: boolean;
  exportNotes: string[];
};

export async function buildExport(userId: string, email: string): Promise<ExportPayload> {
  const e = normEmail(email);
  const [user, purchases, libraryState, sub] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    prisma.purchase.findMany({
      where: { email: e },
      orderBy: { createdAt: "desc" },
      select: { id: true, packSlug: true, source: true, saleId: true, refunded: true, createdAt: true },
    }),
    prisma.routineState.findMany({
      where: { userId },
      select: { slug: true, pinned: true, setupStatus: true, updatedAt: true },
    }),
    prisma.subscriber.findUnique({ where: { email: e } }),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    profile: {
      id: user.id,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
      marketingOptIn: user.marketingOptIn,
      marketingOptInAt: user.marketingOptInAt?.toISOString() ?? null,
    },
    purchases: purchases.map((p) => ({
      id: p.id,
      packSlug: p.packSlug,
      source: p.source,
      saleId: p.saleId,
      refunded: p.refunded,
      createdAt: p.createdAt.toISOString(),
    })),
    libraryState: libraryState.map((r) => ({
      slug: r.slug,
      pinned: r.pinned,
      setupStatus: r.setupStatus,
      updatedAt: r.updatedAt.toISOString(),
    })),
    subscriber: !!sub,
    exportNotes: ["Historical purchases include the listed sale/refund fields, not unreviewed legacy provider payloads. Contact support for requests about those payloads."],
  };
}

/** Serialize issuing/claiming account actions per user. Claims roll back with their outcome. */
export async function createAccountToken(userId: string, purpose: "email_change" | "delete", sessionHash: string, newEmail?: string) {
  return prisma.$transaction(async tx => {
    await lockUser(tx, userId);
    // Authentication may have changed while this request waited for its rate-limit claim.
    const session = await tx.session.findUnique({ where: { tokenHash: sessionHash }, include: { user: true } });
    if (!session || session.userId !== userId || session.expiresAt <= new Date()) return null;
    const recipient = purpose === "email_change" ? normEmail(newEmail || "") : session.user.email;
    if (!isValidEmail(recipient) || (purpose === "email_change" && recipient === normEmail(session.user.email))) return null;
    const t = token();
    await tx.accountToken.updateMany({ where: { userId, purpose, usedAt: null }, data: { usedAt: new Date() } });
    await tx.accountToken.create({ data: { userId, purpose, tokenHash: hash(t), payload: purpose === "email_change" ? JSON.stringify({ email: recipient, keepHash: sessionHash }) : null, expiresAt: new Date(Date.now() + 60 * 60_000) } });
    const path = purpose === "email_change" ? "/api/account/email/verify" : "/api/account/delete/confirm";
    return { url: appUrl() + path + "?token=" + t, recipient };
  });
}
class InvalidAction extends Error {}
class EmailTaken extends Error {}
async function withAccountToken<T>(t: string, purpose: "email_change" | "delete", action: (tx: Prisma.TransactionClient, row: AccountToken & { user: User }) => Promise<T>): Promise<T | null> {
  if (!validToken(t)) return null;
  try {
    return await prisma.$transaction(async tx => {
      const initial = await tx.accountToken.findUnique({ where: { tokenHash: hash(t) } });
      if (!initial || initial.purpose !== purpose) return null;
      await lockUser(tx, initial.userId);
      const now = new Date();
      const claim = await tx.accountToken.updateMany({ where: { id: initial.id, purpose, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
      if (claim.count !== 1) return null;
      const row = await tx.accountToken.findUniqueOrThrow({ where: { id: initial.id }, include: { user: true } });
      return action(tx, row);
    }, { maxWait: 5000, timeout: 15000 });
  } catch (e) { if (e instanceof InvalidAction) return null; throw e; }
}
export async function verifyEmailChange(t: string) {
  try {
    return await withAccountToken(t, "email_change", async (tx, row) => {
      let payload: { email?: unknown; keepHash?: unknown };
      try { payload = JSON.parse(row.payload || ""); } catch { throw new InvalidAction(); }
      const to = typeof payload.email === "string" ? normEmail(payload.email) : "";
      if (!isValidEmail(to)) throw new InvalidAction();
      const from = normEmail(row.user.email);
      const keep = typeof payload.keepHash === "string" && /^[a-f0-9]{64}$/.test(payload.keepHash) ? payload.keepHash : undefined;
      await lockIdentity(tx, [from, to]);
      const taken = await tx.user.findUnique({ where: { email: to }, select: { id: true } });
      if (taken && taken.id !== row.userId) throw new EmailTaken();
      await tx.user.update({ where: { id: row.userId }, data: { email: to } });
      await tx.purchase.updateMany({ where: { email: from }, data: { email: to } });
      const oldSub = await tx.subscriber.findUnique({ where: { email: from } });
      if (oldSub && from !== to) {
        const target = await tx.subscriber.findUnique({ where: { email: to } });
        if (target) await tx.subscriber.delete({ where: { email: from } });
        else await tx.subscriber.update({ where: { email: from }, data: { email: to } });
      }
      const now = new Date();
      await tx.loginToken.updateMany({ where: { email: { in: [from, to] }, usedAt: null }, data: { usedAt: now } });
      await tx.accountToken.updateMany({ where: { userId: row.userId, usedAt: null }, data: { usedAt: now } });
      await tx.session.deleteMany({ where: { userId: row.userId, ...(keep ? { NOT: { tokenHash: keep } } : {}) } });
      return { ok: true as const };
    });
  } catch (e) { if (e instanceof EmailTaken || (typeof e === "object" && e && "code" in e && e.code === "P2002")) return { ok: false as const, error: "taken" }; throw e; }
}
export async function deleteAccountFromToken(t: string) {
  return withAccountToken(t, "delete", async (tx, row) => {
    const e = normEmail(row.user.email);
    await lockIdentity(tx, [e]);
    const purchases = await tx.purchase.findMany({ where: { email: e }, select: { id: true } });
    for (const p of purchases) await tx.purchase.update({ where: { id: p.id }, data: { email: anonymizedPurchaseEmail(p.id), licenseKey: null, raw: null } });
    await tx.subscriber.deleteMany({ where: { email: e } });
    await tx.loginToken.deleteMany({ where: { email: e } });
    await tx.session.deleteMany({ where: { userId: row.userId } });
    await tx.routineState.deleteMany({ where: { userId: row.userId } });
    await tx.accountToken.deleteMany({ where: { userId: row.userId } });
    await tx.user.delete({ where: { id: row.userId } });
    return { ok: true as const };
  });
}


/** New opt-ins are parked. An explicit opt-out removes both existing consent representations. */
export async function setMarketingOptIn(userId: string, optIn: boolean) {
  if (optIn) throw new Error("Newsletter signup is paused");
  return prisma.$transaction(async tx => {
    await lockUser(tx, userId);
    const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
    await lockIdentity(tx, [normEmail(user.email)]);
    await tx.subscriber.deleteMany({ where: { email: normEmail(user.email) } });
    return tx.user.update({ where: { id: userId }, data: { marketingOptIn: false, marketingOptInAt: null } });
  });
}

import crypto from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { validToken } from "./requestSecurity";
export const tokenHash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
export async function lockIdentity(tx: Prisma.TransactionClient, emails: string[]) {
  for (const email of [...new Set(emails)].sort()) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"identity:" + email}, 0))`;
}
export async function lockUser(tx: Prisma.TransactionClient, userId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"account:" + userId}, 0))`;
}
export async function redeemLoginToken(t: string) {
  if (!validToken(t)) return null;
  return prisma.$transaction(async tx => {
    const row = await tx.loginToken.findUnique({ where: { tokenHash: tokenHash(t) } });
    if (!row) return null;
    await lockIdentity(tx, [row.email]);
    const now = new Date();
    const claim = await tx.loginToken.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now } });
    if (claim.count !== 1) return null;
    const user = await tx.user.upsert({ where: { email: row.email }, update: {}, create: { email: row.email } });
    const session = crypto.randomBytes(32).toString("base64url");
    await tx.session.create({ data: { tokenHash: tokenHash(session), userId: user.id, expiresAt: new Date(now.getTime() + 30 * 86_400_000) } });
    return session;
  }, { maxWait: 5000, timeout: 10000 });
}


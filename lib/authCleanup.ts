import { prisma } from "./db";
/** Eligibility is not an automatic deletion promise. Each explicit run touches at most 400 rows. */
export const AUTH_GRACE_DAYS = 7;
export const CLEANUP_BATCH_SIZE = 100;
export async function cleanupAuthData(apply = false, now = new Date()) {
  const cutoff = new Date(now.getTime() - AUTH_GRACE_DAYS * 86400_000);
  const staleToken = { OR: [{ expiresAt: { lt: cutoff } }, { usedAt: { lt: cutoff } }] };
  return prisma.$transaction(async tx => {
    const [login, action, session, rate] = await Promise.all([
      tx.loginToken.findMany({ where: staleToken, select: { id: true }, orderBy: { id: "asc" }, take: CLEANUP_BATCH_SIZE }),
      tx.accountToken.findMany({ where: staleToken, select: { id: true }, orderBy: { id: "asc" }, take: CLEANUP_BATCH_SIZE }),
      tx.session.findMany({ where: { expiresAt: { lt: cutoff } }, select: { id: true }, orderBy: { id: "asc" }, take: CLEANUP_BATCH_SIZE }),
      tx.rateHit.findMany({ where: { createdAt: { lt: new Date(now.getTime() - 86400_000) } }, select: { id: true }, orderBy: { id: "asc" }, take: CLEANUP_BATCH_SIZE }),
    ]);
    if (apply) {
      // Recheck eligibility at deletion, including if another operation updated a selected row.
      await tx.loginToken.deleteMany({ where: { id: { in: login.map(r => r.id) }, ...staleToken } });
      await tx.accountToken.deleteMany({ where: { id: { in: action.map(r => r.id) }, ...staleToken } });
      await tx.session.deleteMany({ where: { id: { in: session.map(r => r.id) }, expiresAt: { lt: cutoff } } });
      await tx.rateHit.deleteMany({ where: { id: { in: rate.map(r => r.id) }, createdAt: { lt: new Date(now.getTime() - 86400_000) } } });
    }
    return { mode: apply ? "applied" : "dry-run", authGraceDays: AUTH_GRACE_DAYS, perTableLimit: CLEANUP_BATCH_SIZE, selected: { login: login.length, account: action.length, session: session.length, rate: rate.length } };
  }, { maxWait: 5000, timeout: 10000 });
}


import { prisma } from "./db";
import { rateKey, type RateStore } from "./rateLimit";
/** Existing RateHit table; advisory locks coordinate all server instances. No schema change. */
export const prismaRateStore: RateStore = {
  claim: (rules, now) => prisma.$transaction(async tx => {
    const keys = [...new Set(rules.map(r => rateKey(r.scope, r.value)))].sort();
    for (const key of keys) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"rate:" + key}, 0))`;
    for (const r of rules) {
      const count = await tx.rateHit.count({ where: { key: rateKey(r.scope, r.value), createdAt: { gte: new Date(now.getTime() - r.windowMs) } } });
      if (count >= r.limit) return { ok: false, scope: r.scope };
    }
    await tx.rateHit.createMany({ data: rules.map(r => ({ key: rateKey(r.scope, r.value), createdAt: now })) });
    // Preserve 24-hour expiry with bounded work and no contention on rows another instance prunes.
    await tx.$executeRaw`WITH stale AS (SELECT id FROM "RateHit" WHERE "createdAt" < (${new Date(now.getTime() - 86400_000)}::timestamptz AT TIME ZONE 'UTC') ORDER BY "createdAt", id LIMIT 100 FOR UPDATE SKIP LOCKED) DELETE FROM "RateHit" USING stale WHERE "RateHit".id = stale.id`;
    return { ok: true };
  }, { maxWait: 5000, timeout: 10000 }),
};


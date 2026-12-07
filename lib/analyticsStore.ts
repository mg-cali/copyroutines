import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { analyticsCap, analyticsDay, analyticsRange, groupAnalytics, shiftDay, type AnalyticsEvent } from "./analytics";
const LOCK = 621023;
/** A single transaction lock serializes budget checks and counter increments across instances. */
async function lock(tx: Prisma.TransactionClient) { await tx.$queryRaw`SELECT pg_advisory_xact_lock(${LOCK})::text AS locked`; }
async function cleanup(tx: Prisma.TransactionClient, day: string) {
  const state = await tx.analyticsState.findUnique({ where: { id: "site" } });
  if (!state || state.lastCleanupDay === day) return;
  const cutoff = shiftDay(day, -89);
  await tx.analyticsCounter.deleteMany({ where: { day: { lt: cutoff } } });
  await tx.analyticsDay.deleteMany({ where: { day: { lt: cutoff } } });
  await tx.analyticsState.update({ where: { id: "site" }, data: { lastCleanupDay: day } });
}
export async function recordAnalytics(events: AnalyticsEvent[], now = new Date()) {
  const day = analyticsDay(now), cap = analyticsCap();
  return prisma.$transaction(async tx => {
    await lock(tx);
    await cleanup(tx, day);
    const budget = await tx.analyticsDay.upsert({ where: { day }, create: { day }, update: {} });
    if (budget.capped) return "capped" as const;
    if (budget.accepted + events.length > cap) {
      await tx.analyticsDay.update({ where: { day }, data: { capped: true } });
      return "capped" as const; // Entire batch is dropped, no partial attribution.
    }
    for (const { count, ...event } of groupAnalytics(events)) {
      const key = { day, ...event };
      await tx.analyticsCounter.upsert({ where: { day_kind_resource_source_copyType: key }, create: { ...key, count }, update: { count: { increment: count } } });
    }
    await tx.analyticsDay.update({ where: { day }, data: { accepted: { increment: events.length }, capped: budget.accepted + events.length === cap } });
    await tx.analyticsState.upsert({ where: { id: "site" }, create: { id: "site", startedAt: now, lastAcceptedAt: now, lastCleanupDay: day }, update: { lastAcceptedAt: now } });
    return "accepted" as const;
  }, { maxWait: 2000, timeout: 5000 });
}
export async function cleanupAnalytics(now = new Date()) {
  await prisma.$transaction(async tx => { await lock(tx); await cleanup(tx, analyticsDay(now)); }, { maxWait: 2000, timeout: 5000 });
}
export async function readAnalytics(days: 7 | 30 | 90, slugs: string[], now = new Date()) {
  await cleanupAnalytics(now);
  const range = analyticsRange(days, now);
  const [state, counters, budgets, saves] = await prisma.$transaction([
    prisma.analyticsState.findUnique({ where: { id: "site" } }),
    prisma.analyticsCounter.findMany({ where: { day: { gte: range.start, lte: range.end } }, orderBy: { day: "asc" } }),
    prisma.analyticsDay.findMany({ where: { day: { gte: range.start, lte: range.end } }, orderBy: { day: "asc" } }),
    prisma.$queryRaw<Array<{ slug: string; count: number }>>`SELECT "slug", COUNT(*)::integer AS count FROM "RoutineState" WHERE "pinned" = true AND "slug" IN (${Prisma.join(slugs.length ? slugs : ["__none__"])}) GROUP BY "slug"`,
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  return { range, state, counters, budgets, saves, checkedAt: now.toISOString() };
}

-- Additive, explicitly reviewed migration. Not invoked by build or app startup.
-- Apply with the approved database migration workflow, NOT prisma db push.
BEGIN;
CREATE TABLE "AnalyticsCounter" (
  "day" TEXT NOT NULL, "kind" TEXT NOT NULL, "resource" TEXT NOT NULL,
  "source" TEXT NOT NULL, "copyType" TEXT NOT NULL, "count" INTEGER NOT NULL,
  CONSTRAINT "AnalyticsCounter_pkey" PRIMARY KEY ("day", "kind", "resource", "source", "copyType"),
  CONSTRAINT "AnalyticsCounter_count_check" CHECK ("count" >= 0),
  CONSTRAINT "AnalyticsCounter_kind_check" CHECK ("kind" IN ('view','entrance','copy')),
  CONSTRAINT "AnalyticsCounter_source_check" CHECK ("source" IN ('none','direct','google','x','ai','other')),
  CONSTRAINT "AnalyticsCounter_type_check" CHECK ("copyType" IN ('none','setup','task'))
);
CREATE TABLE "AnalyticsDay" (
  "day" TEXT NOT NULL PRIMARY KEY, "accepted" INTEGER NOT NULL DEFAULT 0,
  "capped" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "AnalyticsDay_accepted_check" CHECK ("accepted" >= 0)
);
CREATE TABLE "AnalyticsState" (
  "id" TEXT NOT NULL PRIMARY KEY, "startedAt" TIMESTAMP(3) NOT NULL,
  "lastAcceptedAt" TIMESTAMP(3) NOT NULL, "lastCleanupDay" TEXT NOT NULL,
  CONSTRAINT "AnalyticsState_singleton_check" CHECK ("id" = 'site')
);
COMMIT;

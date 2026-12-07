// Explicit maintenance command only; never scheduled or run automatically by a build.
import { cleanupAnalytics } from "../lib/analyticsStore";
import { prisma } from "../lib/db";
cleanupAnalytics().then(() => console.log("Analytics retention cleanup complete.")).catch(() => { console.error("Analytics cleanup unavailable; no detailed payload logged."); process.exitCode = 1; }).finally(() => prisma.$disconnect());

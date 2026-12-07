/** Manual command only; never imported by startup/build. Dry-run by default. No scheduler. */
import { cleanupAuthData } from "../lib/authCleanup";
import { prisma } from "../lib/db";
const apply = process.argv.includes("--apply");
if (process.argv.slice(2).some(a => a !== "--apply")) throw Error("Only --apply is supported");
if (apply && process.env.AUTH_CLEANUP_APPROVED !== "1") throw Error("Explicit maintenance approval required before --apply");
cleanupAuthData(apply).then(result => console.log(JSON.stringify(result))).finally(() => prisma.$disconnect()).catch(() => { console.error("Could not confirm maintenance outcome. Inspect a dry-run before retrying."); process.exitCode = 1; });


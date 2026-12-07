import { analyticsEnabled } from "@/lib/analytics";
import { getAnalyticsCatalog } from "@/lib/analyticsCatalog";
import { analyticsHandler, analyticsThrottle } from "@/lib/analyticsRoute";
import { recordAnalytics } from "@/lib/analyticsStore";
import { SITE_URL } from "@/lib/site";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const throttle = analyticsThrottle();
export const POST = analyticsHandler({
  enabled: () => analyticsEnabled() && process.env.SHOW_HIDDEN_PACKS !== "1",
  origin: () => new URL(SITE_URL).origin,
  catalog: getAnalyticsCatalog, throttle, record: recordAnalytics,
});

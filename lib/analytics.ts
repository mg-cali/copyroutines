/** Finite, anonymous aggregate dimensions. Never add arbitrary event properties. */
export type AnalyticsSource = "none" | "direct" | "google" | "x" | "ai" | "other";
export type AnalyticsEvent = { kind: "view" | "entrance" | "copy"; resource: string; source: AnalyticsSource; copyType: "none" | "setup" | "task" };
export type AnalyticsCatalog = { paths: string[]; slugs: string[] };
export const ANALYTICS_ZONE = "America/Los_Angeles";
export const MAX_ANALYTICS_BYTES = 8192;
export const MAX_ANALYTICS_BATCH = 20;
export const ANALYTICS_RETENTION_DAYS = 90;
export function analyticsEnabled(env: Record<string, string | undefined> = process.env) { return env.ANALYTICS_ENABLED === "1" && !!env.ANALYTICS_OWNER_ID?.trim(); }
export function analyticsOwner(user: { id: string } | null, ownerId: string | undefined) { return !!ownerId?.trim() && !!user && user.id === ownerId.trim(); }
export function analyticsDay(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: ANALYTICS_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
export function shiftDay(day: string, offset: number): string {
  const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + offset); return d.toISOString().slice(0, 10);
}
export function analyticsRange(days: 7 | 30 | 90, now = new Date()) { const end = analyticsDay(now); return { start: shiftDay(end, 1 - days), end }; }
export function analyticsCap(value = process.env.ANALYTICS_DAILY_CAP): number {
  const n = Number(value); return Number.isSafeInteger(n) && n >= 100 && n <= 100_000 ? n : 10_000;
}
export function parseAnalytics(value: unknown, catalog: AnalyticsCatalog): AnalyticsEvent[] | null {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).join() !== "events") return null;
  const events = (value as { events?: unknown }).events;
  if (!Array.isArray(events) || events.length < 1 || events.length > MAX_ANALYTICS_BATCH) return null;
  for (const event of events) {
    if (!event || typeof event !== "object" || Array.isArray(event) || Object.keys(event).sort().join() !== "copyType,kind,resource,source") return null;
    const { kind, resource, source, copyType } = event;
    if (typeof resource !== "string" || resource.length > 160) return null;
    if (kind === "copy") {
      if (!catalog.slugs.includes(resource) || source !== "none" || !["setup", "task"].includes(copyType)) return null;
    } else if (kind === "view" || kind === "entrance") {
      if (!catalog.paths.includes(resource) || copyType !== "none") return null;
      if (kind === "view" ? source !== "none" : !["direct", "google", "x", "ai", "other"].includes(source)) return null;
    } else return null;
  }
  return events as AnalyticsEvent[];
}
export function groupAnalytics(events: AnalyticsEvent[]) {
  const grouped = new Map<string, AnalyticsEvent & { count: number }>();
  for (const event of events) { const key = JSON.stringify(event); const old = grouped.get(key); grouped.set(key, { ...event, count: (old?.count ?? 0) + 1 }); }
  return [...grouped.values()];
}

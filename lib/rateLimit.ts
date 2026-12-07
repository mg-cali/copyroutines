import { createHash } from "node:crypto";
export type RateRule = { scope: string; value: string; limit: number; windowMs: number };
export type RateResult = { ok: boolean; scope?: string; unavailable?: boolean };
/** A claim must check and record every rule atomically, or record none. */
export type RateStore = { claim(rules: RateRule[], now: Date): Promise<RateResult> };
export const LOGIN_RULES = (ip: string, email: string): RateRule[] => [
  { scope: "login-email", value: email.trim().toLowerCase(), limit: 5, windowMs: 3600_000 },
  { scope: "login-ip", value: ip, limit: 20, windowMs: 3600_000 },
];
export const SUBSCRIBE_RULES = (ip: string, email: string): RateRule[] => [
  { scope: "subscribe-email", value: email.trim().toLowerCase(), limit: 3, windowMs: 86400_000 },
  { scope: "subscribe-ip", value: ip, limit: 5, windowMs: 3600_000 },
];
export const ACCOUNT_RULES = (purpose: "email" | "delete", user: string, ip: string): RateRule[] => [
  { scope: "account-" + purpose, value: user, limit: purpose === "delete" ? 3 : 5, windowMs: 3600_000 },
  { scope: "account-mail-ip", value: ip, limit: 20, windowMs: 3600_000 },
];
export const FEEDBACK_RULES = (ip: string): RateRule[] => [
  { scope: "routine-report-ip", value: ip, limit: 5, windowMs: 3600_000 },
  { scope: "routine-report-global", value: "all", limit: 50, windowMs: 3600_000 },
];
export const rateKey = (scope: string, value: string) => createHash("sha256").update(scope + ":" + value).digest("hex").slice(0, 40);
/** Store failures stop mail/actions; never silently permit a send. */
export async function checkAndHit(store: RateStore, rules: RateRule[], now = new Date()): Promise<RateResult> {
  try { return await store.claim(rules, now); } catch { return { ok: false, unavailable: true }; }
}
function firstHop(value: string | null): string {
  return (value?.split(",")[0] || "unknown").trim().slice(0, 64);
}

/** Client address for rate limits. Vercel sets x-vercel-forwarded-for. Other
 * X-Forwarded-For and X-Real-IP values are used only when TRUST_PROXY=1. */
export function clientIp(h: Headers): string {
  if (process.env.VERCEL === "1") return firstHop(h.get("x-vercel-forwarded-for"));
  if (process.env.TRUST_PROXY === "1") return firstHop(h.get("x-forwarded-for") || h.get("x-real-ip"));
  return "unknown";
}
export function memoryStore(): RateStore & { hits: { key: string; at: number }[] } {
  const hits: { key: string; at: number }[] = [];
  return { hits, async claim(rules, now) {
    for (const r of rules) if (hits.filter(h => h.key === rateKey(r.scope, r.value) && h.at >= now.getTime() - r.windowMs).length >= r.limit) return { ok: false, scope: r.scope };
    for (const r of rules) hits.push({ key: rateKey(r.scope, r.value), at: now.getTime() });
    return { ok: true };
  } };
}


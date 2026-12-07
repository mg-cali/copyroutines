/** Enforcing baseline. A per-request script nonce would require every page to
 * render dynamically, and this catalog is generated statically, so inline
 * scripts stay allowed. Inline styles stay allowed because the pages emit them.
 */

export const CSP_REPORT_PATH = "/api/csp-report";
export const CSP_REPORT_GROUP = "csp-endpoint";

export function contentSecurityPolicy(opts: { dev?: boolean; upgradeInsecure?: boolean } = {}): string {
  const script = [
    "'self'",
    "'unsafe-inline'",
    ...(opts.dev ? ["'unsafe-eval'"] : []),
  ];
  return [
    "default-src 'self'",
    `script-src ${script.join(" ")}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(opts.upgradeInsecure === false ? [] : ["upgrade-insecure-requests"]),
    `report-uri ${CSP_REPORT_PATH}`,
    `report-to ${CSP_REPORT_GROUP}`,
  ].join("; ");
}

export function reportingEndpointsHeader(): string {
  return `${CSP_REPORT_GROUP}="${CSP_REPORT_PATH}"`;
}

export type CspLog = {
  directive: string;
  blocked: string;
  document: string;
  status: number | null;
};

const KEYWORDS = new Set(["inline", "eval", "self", "none", "wasm-eval", "about"]);

function clean(s: string): string {
  return s.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 300);
}

/** Origin plus path, never query, hash, userinfo, or script samples. */
export function publicResource(value: unknown): string {
  if (typeof value !== "string") return "unknown";
  const v = value.trim().slice(0, 2000);
  if (!v) return "unknown";
  const lower = v.toLowerCase();
  if (KEYWORDS.has(lower)) return lower;
  if (lower.startsWith("data:")) return "data";
  if (lower.startsWith("blob:")) return "blob";
  if (lower.startsWith("javascript:")) return "javascript";
  if (v.startsWith("/")) {
    const path = v.split(/[?#]/)[0] || "/";
    return path.includes("@") ? "/" : clean(path);
  }
  try {
    const u = new URL(v);
    if (u.protocol !== "http:" && u.protocol !== "https:" && u.protocol !== "ws:" && u.protocol !== "wss:") {
      return u.protocol.replace(":", "") || "unknown";
    }
    const path = u.pathname.includes("@") ? "" : u.pathname === "/" ? "" : u.pathname;
    return clean(`${u.origin}${path}`);
  } catch {
    return "invalid";
  }
}

function directiveName(raw: unknown): string {
  if (typeof raw !== "string") return "unknown";
  const name = raw.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
  return /^[a-z0-9-]{1,40}$/.test(name) ? name : "unknown";
}

function statusCode(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : typeof raw === "string" && /^\d{1,3}$/.test(raw) ? Number(raw) : NaN;
  return Number.isInteger(n) && n >= 0 && n <= 599 ? n : null;
}

function pick(r: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (r[k] != null && r[k] !== "") return r[k];
  }
  return undefined;
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
}

function extractReports(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.flatMap((item) => {
      const rec = asRecord(item);
      if (!rec) return [];
      const body = asRecord(rec.body);
      return [body ?? rec];
    });
  }
  const rec = asRecord(payload);
  if (!rec) return [];
  const inner = asRecord(rec["csp-report"]);
  return [inner ?? rec];
}

/** Turns a CSP report body into log lines that omit query strings and samples. */
export function summarizeCspReports(payload: unknown): CspLog[] {
  const out: CspLog[] = [];
  for (const report of extractReports(payload)) {
    if (out.length >= 8) break;
    const directive = directiveName(pick(report, ["effective-directive", "effectiveDirective", "violated-directive", "violatedDirective"]));
    const blocked = publicResource(pick(report, ["blocked-uri", "blockedURL", "blocked-url"]));
    const document = publicResource(pick(report, ["document-uri", "documentURL", "document-url", "url"]));
    const status = statusCode(pick(report, ["status-code", "statusCode"]));
    if (directive === "unknown" && blocked === "unknown" && document === "unknown") continue;
    out.push({ directive, blocked, document, status });
  }
  return out;
}

type Bucket = { count: number; start: number };

/** In-memory cap so a report flood cannot fill logs. Not a durable store. */
export function createCspLimiter(opts?: { perIp?: number; globalMax?: number; windowMs?: number }) {
  const perIp = opts?.perIp ?? 30;
  const globalMax = opts?.globalMax ?? 100;
  const windowMs = opts?.windowMs ?? 60_000;
  const ips = new Map<string, Bucket>();
  let global: Bucket = { count: 0, start: 0 };

  return (ip: string, now = Date.now()): boolean => {
    const key = (ip || "unknown").slice(0, 64);
    if (now - global.start >= windowMs) global = { count: 0, start: now };
    let bucket = ips.get(key);
    if (!bucket || now - bucket.start >= windowMs) {
      bucket = { count: 0, start: now };
      ips.set(key, bucket);
    }
    if (ips.size > 2000) {
      for (const [k, v] of ips) if (now - v.start >= windowMs) ips.delete(k);
    }
    if (global.count >= globalMax || bucket.count >= perIp) return false;
    bucket.count += 1;
    global.count += 1;
    return true;
  };
}

export const allowCspReport = createCspLimiter();


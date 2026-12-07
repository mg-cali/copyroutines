/** Browser-only aggregate counters. Never accepts prompt text, identities or arbitrary properties. */
export type AnalyticsSource = "google" | "x" | "ai" | "other" | "direct" | "none";
export type AnalyticsEvent = {
  kind: "view" | "entrance" | "copy";
  resource: string;
  source: AnalyticsSource;
  copyType: "none" | "setup" | "task";
};
export type RoutineCopy = { slug: string; type: "setup" | "task" };
export const ANALYTICS_BATCH_SIZE = 20;

const hostMatches = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);
const GOOGLE_DOMAINS = ["google.com", "google.co.uk", "google.ca", "google.com.au", "google.co.nz", "google.de", "google.fr", "google.co.il", "google.co.in", "google.co.jp", "google.es", "google.it", "google.com.br", "google.com.mx"];
const AI_DOMAINS = ["chatgpt.com", "chat.openai.com", "perplexity.ai", "claude.ai", "grok.com", "copilot.microsoft.com", "gemini.google.com"];

/** null means same-origin navigation, not an external arrival. Only the category leaves the browser. */
export function classifyEntrance(referrer: string, origin: string): AnalyticsSource | null {
  if (!referrer) return "direct";
  try {
    const url = new URL(referrer);
    if (url.origin === origin) return null;
    if (url.protocol !== "https:" && url.protocol !== "http:") return "other";
    const host = url.hostname.toLowerCase();
    if (AI_DOMAINS.some(domain => hostMatches(host, domain))) return "ai";
    if (GOOGLE_DOMAINS.some(domain => hostMatches(host, domain))) return "google";
    if (["x.com", "twitter.com", "t.co"].some(domain => hostMatches(host, domain))) return "x";
    return "other";
  } catch { return "other"; }
}

export function privacySignalEnabled(nav: { doNotTrack?: string | null; globalPrivacyControl?: boolean }, windowDnt?: unknown) {
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1" || nav.doNotTrack === "yes" || windowDnt === "1";
}

/** Pure controller for a single document lifetime. Events are best-effort, with no IDs or retry storage. */
export function createAnalyticsClient(options: {
  paths: readonly string[];
  slugs: readonly string[];
  permitted: () => boolean;
  send: (events: AnalyticsEvent[]) => Promise<unknown>;
}) {
  const paths = new Set(options.paths);
  const slugs = new Set(options.slugs);
  let queue: AnalyticsEvent[] = [];
  let lastPath: string | null = null;
  let visited = false;
  let inFlight: Promise<void> | null = null;
  let stopped = false;
  const allowed = () => !stopped && options.permitted();
  const flush = (): Promise<void> => {
    if (!allowed()) { queue = []; return Promise.resolve(); }
    if (inFlight) return inFlight;
    if (queue.length === 0) return Promise.resolve();
    inFlight = Promise.resolve().then(async () => {
      // Drain new batches queued during delivery, without retrying any removed batch.
      while (allowed() && queue.length) {
        const events = queue;
        queue = []; // Remove before delivery: lifecycle events cannot send the same batch twice.
        try { await options.send(events); } catch { /* Never retry or interrupt the website. */ }
      }
    }).finally(() => {
      inFlight = null;
      if (!allowed()) queue = [];
      else if (queue.length) return flush(); // A copy may arrive between the last loop check and finalization.
    });
    return inFlight;
  };
  const enqueue = (event: AnalyticsEvent) => {
    if (!allowed()) { queue = []; return; }
    if (queue.length < ANALYTICS_BATCH_SIZE) queue.push(event);
    if (queue.length === ANALYTICS_BATCH_SIZE) void flush();
  };
  return {
    visit(path: string, referrer: string, origin: string) {
      if (path === lastPath) return; // StrictMode and query-only renders are not new pageviews.
      lastPath = path;
      const firstVisit = !visited;
      visited = true;
      if (!paths.has(path)) return;
      enqueue({ kind: "view", resource: path, source: "none", copyType: "none" });
      if (firstVisit) {
        const source = classifyEntrance(referrer, origin);
        if (source !== null) enqueue({ kind: "entrance", resource: path, source, copyType: "none" });
      }
    },
    copy(ok: boolean, routine?: RoutineCopy) {
      if (!ok || !routine || !slugs.has(routine.slug) || !["setup", "task"].includes(routine.type)) return;
      enqueue({ kind: "copy", resource: routine.slug, source: "none", copyType: routine.type });
      void flush(); // Do not depend on a later timer or mobile lifecycle event after a confirmed copy.
    },
    flush,
    stop() { stopped = true; queue = []; },
  };
}

type Client = ReturnType<typeof createAnalyticsClient>;
let runtime: Client | null = null;

export function configureAnalytics(enabled: boolean, paths: readonly string[], slugs: readonly string[]): Client | null {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;
  if (!enabled) { runtime?.stop(); runtime = null; return null; }
  if (!runtime) runtime = createAnalyticsClient({
    paths, slugs,
    permitted: () => !privacySignalEnabled(navigator, (window as Window & { doNotTrack?: string }).doNotTrack),
    send: events => fetch("/api/analytics", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events }),
      keepalive: true, credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store",
    }),
  });
  return runtime;
}

/** Call only after the clipboard operation succeeds. No text is passed into this function. */
export function recordRoutineCopy(ok: boolean, routine?: RoutineCopy) {
  try { runtime?.copy(ok, routine); } catch { /* Tracking failure must not affect copying. */ }
}

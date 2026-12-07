// Client-safe helpers for My Library Quick setup drawer (no fs / server imports).
import { placeholders, serviceName, type OptionalSpan } from "./customize";
import type { Needs } from "./compat";
import { assistantPhrase, routineUrl } from "./assistantSetup";

export type QuickSetupPayload = {
  slug: string;
  title: string;
  taskName: string;
  schedule: string;
  connect: string;
  connectFirst: string;
  onDemand: boolean;
  /** Optional public setup URL; null uses the routine page. */
  setupUrl: string | null;
  prompt: string;
  instructions: string[];
  optionals: OptionalSpan[];
  fields: { key: string; label: string; hint?: string; optional: boolean }[];
  access: "free" | "paid";
};

/** Default Connect-first label (Google branding, same default as the routine Workbench). */
export function connectFirstLabel(connect: string, needs: Needs): string {
  const mail = !!(needs.email || needs.calendar);
  if (!mail) return connect?.trim() || "Nothing to connect";
  const name = serviceName(needs.provider ?? "google", !!needs.calendar, !!needs.email);
  return /optional/i.test(connect ?? "") ? `${name} (optional)` : name;
}

/** Build the live Option 1 phrase from filled details. Blank/bracketed values stay out (ask-me covers them). */
export function buildQuickSetupPhrase(
  slug: string,
  prompt: string,
  values: Record<string, string>,
  opts: { setupUrl?: string | null; onDemand?: boolean; skipKeys?: Set<string>; when?: string | null; taskText?: string; taskName?: string } = {},
): string {
  const url = opts.setupUrl || undefined;
  return assistantPhrase(slug, prompt, values, opts.skipKeys ?? new Set(), { url, onDemand: opts.onDemand, when: opts.when, taskText: opts.taskText, taskName: opts.taskName });
}

/** Append a customized “When” to a public /r/ setup link so the page matches the visitor’s schedule. */
export function setupUrlWithWhen(url: string | null | undefined, when: string | null | undefined): string | null | undefined {
  if (!url || !when?.trim()) return url;
  return `${url}${url.includes("?") ? "&" : "?"}when=${encodeURIComponent(when.trim())}`;
}

/** Public URL used in the phrase for free routines. */
export function phraseUrlFor(slug: string, setupUrl: string | null | undefined, access: "free" | "paid"): string {
  void access;
  return setupUrl || routineUrl(slug);
}

/** Re-export placeholders for tests that build field lists without the drawer. */
export { placeholders };


// Server-only Quick setup helpers for published content. Do not import from client components.
import { placeholders, type OptionalSpan } from "./customize";
import { needsFor } from "./compat";
import { hasAssistantSetup } from "./assistantSetup";
import { getRoutine, type Routine } from "./content";
import {
  buildQuickSetupPhrase,
  connectFirstLabel,
  type QuickSetupPayload,
} from "./quickSetup";

export type { QuickSetupPayload };
export { buildQuickSetupPhrase, connectFirstLabel } from "./quickSetup";

/** Full setup is public for published routines that support assistant setup. */
export function canExposeSetup(r: Routine): boolean {
  return !!getRoutine(r.slug) && hasAssistantSetup(r.slug);
}

/** Shape the public API / drawer payload. Caller must resolve the published routine first. */
export function toQuickSetupPayload(r: Routine): QuickSetupPayload {
  const needs = needsFor(r.slug);
  const onDemand = /^on demand/i.test(r.schedule);
  const optionals = (r.optionals ?? []) as OptionalSpan[];
  const optKeys = new Set(optionals.map((o) => o.key).filter(Boolean) as string[]);
  const fields = placeholders(r.prompt).filter((p) => !optKeys.has(p.key));
  return {
    slug: r.slug,
    title: r.title,
    taskName: r.name ?? r.title,
    schedule: r.schedule,
    connect: r.connect ?? "",
    connectFirst: connectFirstLabel(r.connect ?? "", needs),
    onDemand,
    setupUrl: null,
    prompt: r.prompt,
    instructions: r.instructions,
    optionals,
    fields,
    access: "free",
  };
}

/** Assert setup uses the public routine page, without buyer credentials. */
export function assertPayloadSafe(p: QuickSetupPayload) {
  if (p.access !== "free") throw new Error("published routines must be free");
  if (p.setupUrl) throw new Error("public setup must not carry a private setupUrl");
  const phrase = buildQuickSetupPhrase(p.slug, p.prompt, {}, { onDemand: p.onDemand });
  if (phrase.includes("?k=")) throw new Error("public phrase must not include setup token");
}

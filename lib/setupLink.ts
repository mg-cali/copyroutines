import { getRoutine, type Routine } from "./content";

/** Public setup link. The legacy email argument is accepted but no longer used. */
export function setupLinkFor(r: Routine): Promise<string | null>;
export function setupLinkFor(email: string, r: Routine): Promise<string | null>;
export async function setupLinkFor(routineOrEmail: Routine | string, routine?: Routine): Promise<string | null> {
  const r = typeof routineOrEmail === "string" ? routine : routineOrEmail;
  if (!r || !getRoutine(r.slug)) return null;
  const base = process.env.APP_URL || "https://copyroutines.com";
  return `${base.replace(/\/$/, "")}/r/${r.slug}`;
}

/** Legacy token arguments are ignored. Published setup links are now public. */
export function resolveSetupLink(slug: string, token?: string): Promise<Routine | null>;
export async function resolveSetupLink(slug: string): Promise<Routine | null> {
  return getRoutine(slug) ?? null;
}

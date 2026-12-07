// Per-routine and shared customizer values. Pure helpers so isolation can be unit-tested.
export type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };
export const valuesKey = (slug: string) => `cr_vals_v1:${slug}`;
export const SHARED_VALUES_KEY = "cr_shared_vals_v1";

function parseStringMap(raw: string | null): Record<string, string> {
  try {
    const v = JSON.parse(raw ?? "{}") as Record<string, unknown>;
    return Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === "string")) as Record<string, string>;
  } catch {
    return {};
  }
}

export function loadSharedValues(s: Store): Record<string, string> {
  return parseStringMap(s.getItem(SHARED_VALUES_KEY));
}

/** Merge shared labels under per-routine values (routine wins on conflict). */
export function mergeValues(shared: Record<string, string>, local: Record<string, string>): Record<string, string> {
  return { ...shared, ...local };
}

/** Per-routine values merged with shared labels (e.g. TOWN fills across routines). */
export function loadValues(s: Store, slug: string): Record<string, string> {
  const local = parseStringMap(s.getItem(valuesKey(slug)));
  return mergeValues(loadSharedValues(s), local);
}

/** Saves only when the values in memory were loaded for this same routine (prevents writing routine A's values under B on navigation).
 *  Also updates the shared label map so fields like TOWN carry across routines. */
export function saveValues(s: Store, slug: string, loadedFor: string | null, values: Record<string, string>): boolean {
  if (loadedFor !== slug) return false;
  s.setItem(valuesKey(slug), JSON.stringify(values));
  const shared = { ...loadSharedValues(s) };
  for (const [k, v] of Object.entries(values)) {
    const t = v.trim();
    if (t && !/^\[.*\]$/.test(t)) shared[k] = t;
  }
  s.setItem(SHARED_VALUES_KEY, JSON.stringify(shared));
  return true;
}

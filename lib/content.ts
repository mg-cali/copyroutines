import fs from "node:fs";
import path from "node:path";

export type Area = { slug: string; name: string; icon: string; blurb: string };
export type Pack = { slug: string; name: string; area: string; bullets: string[]; includes?: string[]; /** Routine slugs to show first on the pack page. */ order?: string[]; /** Short tip shown on the pack page. */ note?: string; blurb?: string; /** Unpublished: hidden from listings, routine pages unless SHOW_HIDDEN_PACKS=1. */ hidden?: boolean };
/** Preview packs stay separate from the published catalog. */
export type PreviewPack = { slug: string; name: string; area: string; status: "coming-soon"; bullets: string[] };
export type OptionalPart = { id: string; label: string; key: string | null; edits: [string, string][] };
export type Routine = {
  slug: string; title: string; area: string; pack: string; access: "free" | "paid";
  summary: string; schedule: string; lastTested: string; assistants: string[];
  whoFor: string[]; preview: string; instructions: string[];
  /** Per-run task text only (opens with the guard line). The schedule lives in `schedule`, never in here. */
  prompt: string;
  /** Task name for the assistant's scheduler, and the apps to connect (setup card). */
  name?: string; connect?: string;
  setup: Record<string, string>; limitations: string[];
  optionals?: OptionalPart[];
  /** Packs that used to contain this routine: prior buyers of those packs keep access. */
  alsoUnlockedBy?: string[];
};

/** True if any owned pack unlocks this routine (its pack, or a pack it was moved out of). */
export const unlockedBy = (r: Routine, owned: Set<string>) => owned.has(r.pack) || (r.alsoUnlockedBy ?? []).some((p) => owned.has(p));

/** Sort routines by a pack's preferred order, then by title. */
export function orderFor(routines: Routine[], order: string[] = []) {
  const i = (s: string) => { const k = order.indexOf(s); return k < 0 ? 1e9 : k; };
  return [...routines].sort((a, b) => i(a.slug) - i(b.slug) || a.title.localeCompare(b.title));
}

const dir = path.join(process.cwd(), "content");
const readJson = <T,>(f: string): T => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as T;

export const getAreas = () => readJson<Area[]>("areas.json");
export const showHidden = () => process.env.SHOW_HIDDEN_PACKS === "1";
const hiddenPackSlugs = () => new Set(readJson<Pack[]>("packs.json").filter((p) => p.hidden).map((p) => p.slug));
export const getPacks = () => readJson<Pack[]>("packs.json").filter((p) => !p.hidden || showHidden());
export const getArea = (slug: string) => getAreas().find((a) => a.slug === slug);
export const getPack = (slug: string) => getPacks().find((p) => p.slug === slug);
export const getPreviewPacks = () => readJson<PreviewPack[]>("preview-packs.json");
export const getPreviewPack = (slug: string) => getPreviewPacks().find((p) => p.slug === slug);

export function getRoutines(): Routine[] {
  return fs.readdirSync(path.join(dir, "routines"))
    .filter((f) => f.endsWith(".json"))
    .map((f) => readJson<Routine>(path.join("routines", f)))
    .filter((r, _i, _a, h = hiddenPackSlugs()) => showHidden() || !h.has(r.pack))
    .sort((a, b) => a.title.localeCompare(b.title));
}
export const getRoutine = (slug: string) => getRoutines().find((r) => r.slug === slug);



import type { AnalyticsCatalog } from "./analytics";

export type ActivityCounter = { day: string; kind: string; resource: string; copyType: string; count: number };
export type PageActivityRow = {
  path: string | null;
  title: string;
  routine: boolean;
  views: number;
  entrances: number;
  taskCopies: number;
  setupCopies: number;
  unclassifiedCopies: number;
};
const labels: Record<string, string> = {
  "/": "Home", "/routines": "Routines", "/guides": "Guides", "/collections": "Collections",
  "/collections/nothing-to-connect": "Nothing to connect", "/faq": "FAQ", "/contact": "Contact",
  "/privacy": "Privacy", "/terms": "Terms", "/refunds": "Refunds",
};
/** Presentation only: no database writes or event collection. Unknown resources stay redacted. */
export function buildPageActivity(
  counters: ActivityCounter[], catalog: AnalyticsCatalog,
  titles: ReadonlyMap<string, string>, range: { start: string; end: string },
): PageActivityRow[] {
  const paths = new Set(catalog.paths.filter(path => /^\/(?:[a-z0-9-]+\/?)*$/.test(path)));
  const routinePaths = new Set(catalog.slugs.map(slug => `/routines/${slug}`).filter(path => paths.has(path)));
  const copies = new Map(catalog.slugs.map(slug => [slug, `/routines/${slug}`]));
  const rows = new Map<string | null, PageActivityRow>();
  for (const counter of counters) {
    if (counter.day < range.start || counter.day > range.end || !["view", "entrance", "copy"].includes(counter.kind)) continue;
    const candidate = counter.kind === "copy" ? copies.get(counter.resource) : counter.resource;
    const path = candidate && paths.has(candidate) ? candidate : null;
    const row = rows.get(path) ?? {
      path, title: path ? titles.get(path) ?? labels[path] ?? "Catalog page" : "Unmapped activity",
      routine: path !== null && routinePaths.has(path), views: 0, entrances: 0,
      taskCopies: 0, setupCopies: 0, unclassifiedCopies: 0,
    };
    if (counter.kind === "view") row.views += counter.count;
    else if (counter.kind === "entrance") row.entrances += counter.count;
    else if (counter.copyType === "task") row.taskCopies += counter.count;
    else if (counter.copyType === "setup") row.setupCopies += counter.count;
    else row.unclassifiedCopies += counter.count;
    rows.set(path, row);
  }
  return [...rows.values()].sort((a, b) => {
    if (a.path === null) return b.path === null ? 0 : 1;
    if (b.path === null) return -1;
    return b.views - a.views || b.entrances - a.entrances || a.title.localeCompare(b.title) || a.path.localeCompare(b.path);
  });
}

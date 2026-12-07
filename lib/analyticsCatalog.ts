import { getRoutines } from "./content";
import { getGuides } from "./guides";
import { NOTHING_TO_CONNECT_PATH } from "./collections";
import type { AnalyticsCatalog } from "./analytics";
/** Public content only; preview/hidden catalogs must never enable collection. */
export function getAnalyticsCatalog(): AnalyticsCatalog {
  const slugs = getRoutines().map(r => r.slug);
  return { slugs, paths: ["/", "/routines", "/guides", "/collections", NOTHING_TO_CONNECT_PATH, "/faq", "/contact", "/privacy", "/terms", "/refunds", ...slugs.map(s => `/routines/${s}`), ...getGuides().filter(g => !g.draft).map(g => `/guides/${g.slug}`)] };
}

import type { MetadataRoute } from "next";
import { getRoutines } from "@/lib/content";
import { getGuides, guideSitemapEntries } from "@/lib/guides";
import { NOTHING_TO_CONNECT_PATH } from "@/lib/collections";
import { SITE_URL } from "@/lib/site";

export function buildSitemap(
  env: string | undefined = process.env.NODE_ENV,
  guides = getGuides(env),
): MetadataRoute.Sitemap {
  const routines = getRoutines();
  // Only publish dates backed by content metadata, never build or request time.
  const latestGuideDate = guides.map((guide) => guide.updated).sort().at(-1);
  const guideIndexDate = latestGuideDate
    ? { lastModified: new Date(`${latestGuideDate}T00:00:00.000Z`) }
    : {};
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/routines`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/guides`, ...guideIndexDate, changeFrequency: "weekly", priority: 0.6 },
    ...guideSitemapEntries(guides),
    { url: `${SITE_URL}/collections`, changeFrequency: "monthly", priority: 0.6 },
    { url: SITE_URL + NOTHING_TO_CONNECT_PATH, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/faq`, changeFrequency: "monthly", priority: 0.5 },
    ...["/privacy", "/terms", "/refunds", "/contact"].map((u) => ({ url: `${SITE_URL}${u}`, changeFrequency: "yearly" as const, priority: 0.3 })),
    ...routines.map((r) => ({ url: `${SITE_URL}/routines/${r.slug}`, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}

export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap();
}

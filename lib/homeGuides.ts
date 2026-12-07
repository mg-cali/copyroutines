import type { Guide } from "./guides";

export const HOMEPAGE_GUIDE_SLUGS = [
  "your-first-useful-ai-result",
  "let-your-assistant-set-it-up",
  "chatgpt-scheduled-tasks-ideas",
] as const;

/** Keep the homepage's first steps stable; fill unavailable slots with other published guides. */
export function selectHomepageGuides(guides: Guide[]): Guide[] {
  const remaining = new Map(guides.filter(guide => !guide.draft).map(guide => [guide.slug, guide]));
  const featured = HOMEPAGE_GUIDE_SLUGS.flatMap(slug => {
    const guide = remaining.get(slug);
    remaining.delete(slug);
    return guide ? [guide] : [];
  });
  return [...featured, ...remaining.values()].slice(0, HOMEPAGE_GUIDE_SLUGS.length);
}

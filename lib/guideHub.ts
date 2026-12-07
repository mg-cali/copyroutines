import type { Guide } from "./guides";

export const GUIDE_SECTIONS = [
  {
    id: "start-here", title: "Start here",
    description: "Get one useful answer, then learn how to set up a routine when you want to use it again.",
    slugs: ["your-first-useful-ai-result", "let-your-assistant-set-it-up"],
  },
  {
    id: "try-something-useful", title: "Try something useful",
    description: "Work through a real need, with an example to inspect and a way to fix the answer.",
    slugs: ["turn-notes-into-next-steps", "plan-dinners-and-fix-the-grocery-list", "spoiler-free-sports-viewing-brief", "gmail-ai-email-routines", "outlook-calendar-ai-routines"],
  },
  {
    id: "get-better-results", title: "Get better results",
    description: "Choose recurring jobs carefully and understand what your assistant can support.",
    slugs: ["chatgpt-scheduled-tasks-ideas", "gemini-scheduled-actions", "grok-bot-routines-usage"],
  },
] as const;

export const GUIDE_PREREQUISITES: Record<string, string> = {
  "spoiler-free-sports-viewing-brief": "AI chat with current web access · run manually first",
  "turn-notes-into-next-steps": "Ordinary AI chat · no connected apps",
  "your-first-useful-ai-result": "Ordinary AI chat · no connected apps",
  "let-your-assistant-set-it-up": "Requirements vary by routine",
  "plan-dinners-and-fix-the-grocery-list": "Ordinary AI chat · no connected apps",
  "gmail-ai-email-routines": "Needs supported Gmail access",
  "outlook-calendar-ai-routines": "Needs supported Outlook calendar access",
  "chatgpt-scheduled-tasks-ideas": "Check scheduling and source access",
  "gemini-scheduled-actions": "Check Gemini scheduling availability",
  "grok-bot-routines-usage": "A task list you can inspect or supply",
};

/** Curated order is independent of publication dates. Preserve unassigned writing previews. */
export function groupGuides(guides: Guide[]) {
  const bySlug = new Map(guides.map(guide => [guide.slug, guide]));
  const sections = GUIDE_SECTIONS.map(section => ({
    ...section,
    guides: section.slugs.flatMap(slug => {
      const guide = bySlug.get(slug);
      bySlug.delete(slug);
      return guide ? [guide] : [];
    }),
  }));
  return { sections, other: [...bySlug.values()] };
}

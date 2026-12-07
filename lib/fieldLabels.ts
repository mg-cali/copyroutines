/** Presentation only: original placeholder keys and saved-value labels stay unchanged. */
const FIELDS: Record<string, Record<string, [string, string?]>> = {
  "daily-sports-viewing-brief": {
    DATE: ["Which date?", "2026-11-03"], TIMEZONE: ["Viewing timezone", "America/Los_Angeles"],
    REGION: ["Country and broad region", "United States, California"], FAVORITES: ["Favorite teams or competitions", "your teams, including the sport"],
    SERVICES: ["Services and exact tiers", "service names and tiers, or none; no credentials"],
  },
  "make-this-message-clearer": { AUDIENCE: ["Who will read it?", "a teammate"], TONE: ["How should it sound?", "clear and friendly"] },
  "weekly-dinner-plan-and-grocery-list": {
    DINNERS: ["How many dinners?", "5"], PEOPLE: ["How many people?", "2"],
    LIST: ["Foods you enjoy", "pasta, chicken, beans"],
    "NEVER INCLUDE": ["Foods to leave out", "nuts, allergies or foods you dislike"],
    "TIME LIMIT": ["How long can dinner take?", "30 minutes"],
  },
  "daily-word-and-idea": { FIELD: ["What would you like to learn about?", "astronomy, history or design"] },
  "language-practice-drill": { LANGUAGE: ["Which language?", "Spanish"], LEVEL: ["Your current level", "beginner"] },
  "week-ahead-preview": { "EARLY TIME": ["What counts as an early start?", "8 AM"] },
  "weekly-errand-planner": { "YOUR TOWN OR NEIGHBORHOOD": ["Your town or neighborhood", "Pasadena"], ERRANDS: ["What errands do you need to do?", "pharmacy pickup, return shoes"] },
  "weekly-gaming-news-digest": { PLATFORMS: ["Where do you play?", "PC, PS5"], GENRES: ["What kinds of games do you enjoy?", "RPGs, racing"] },
};
export const fieldLabel = (slug: string, label: string) => FIELDS[slug]?.[label]?.[0] ?? label.charAt(0) + label.slice(1).toLowerCase();
export function fieldExample(slug: string, label: string, hint?: string) {
  const example = FIELDS[slug]?.[label]?.[1] ?? hint?.replace(/^e\.g\.\s*/, "");
  return example ? "e.g. " + example : "";
}

export const NO_APP_CONNECTIONS_TITLE = "Try AI with no app connections";
export const NO_APP_CONNECTIONS_DESCRIPTION = "Five things to try in your own AI chat without linking email, calendar or other apps. You still need access to an AI chat; no CopyRoutines account is required.";
export const NOTHING_TO_CONNECT_PATH = "/collections/nothing-to-connect";
export const NOTHING_TO_CONNECT = [
  { slug: "turn-messy-notes-into-next-steps", mode: "On demand", choose: "Choose this when decisions, suggestions and follow-up work are mixed together.", supply: "Rough notes. Keep names as initials if the full names are unnecessary." },
  { slug: "make-this-message-clearer", mode: "On demand", choose: "Choose this when the meaning is settled but the wording needs work.", supply: "Your original message, who will read it and the tone you want." },
  { slug: "weekly-dinner-plan-and-grocery-list", mode: "Use once in chat", choose: "Choose this when you need ideas for the nights you actually plan to cook.", supply: "Number of dinners and people, foods you enjoy, exclusions and a time limit. Pantry stock is optional." },
  { slug: "language-practice-drill", mode: "Use once in chat", choose: "Choose this for a small practice exchange you can answer yourself.", supply: "Your language, current level and a situation, such as ordering a coffee." },
  { slug: "daily-word-and-idea", mode: "Use once in chat", choose: "Choose this for one idea you want to understand well enough to explain.", supply: "A subject and your starting level. Check factual explanations against a reliable source." },
] as const;

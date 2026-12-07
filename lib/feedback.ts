export const REPORT_CATEGORIES = {
  setup: "Setup or copying",
  instructions: "Instructions or result",
  information: "Page information",
  other: "Something else",
} as const;
export type RoutineReport = { slug: string; category: keyof typeof REPORT_CATEGORIES; message: string; email: string; requestId: string };
export const validEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
export function feedbackConfigured(env: Record<string, string | undefined> = process.env) {
  return !!env.RESEND_API_KEY && validEmail(env.FEEDBACK_TO?.trim() ?? "");
}
export function parseRoutineReport(value: unknown): RoutineReport | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).some(key => !["slug", "category", "message", "email", "requestId", "website"].includes(key))) return null;
  if (v.website || !["slug", "category", "message", "email", "requestId"].every(key => typeof v[key] === "string")) return null;
  const { slug, category, requestId } = v as Record<string, string>;
  const message = (v.message as string).trim(), email = (v.email as string).trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100 || !Object.hasOwn(REPORT_CATEGORIES, category)) return null;
  if (message.length < 20 || message.length > 2000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(message)) return null;
  if (email && !validEmail(email)) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) return null;
  return { slug, category: category as RoutineReport["category"], message, email, requestId };
}

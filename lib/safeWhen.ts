const WHEN_MAX = 120;
/** Schedule-like “when” text for public setup links (1–120 chars; letters, digits, spaces, and common schedule punctuation). */
const WHEN_RE = /^[A-Za-z0-9 :,.\/()+\-_]+$/;

/** Use `value` as the setup “When” line only when it looks like a schedule; otherwise `fallback`. */
export function safeWhen(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > WHEN_MAX || !WHEN_RE.test(trimmed)) return fallback;
  return trimmed;
}

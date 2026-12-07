// Pure helpers for the routine customizer (shared by server + client, unit-tested).

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;
export type Day = (typeof DAYS)[number];
export type Sched = { prefix: string; days: Day[]; time: string /* "HH:MM" 24h */ };
export type Service = "google" | "outlook" | "other";

const DAY_RE = "(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)s?";
const LIST_RE = `${DAY_RE}(?:, ${DAY_RE})*(?: and ${DAY_RE})?`;
const HEAD = new RegExp(`^((?:On )?(?:Every (day|weekday|${LIST_RE})|(${LIST_RE})) at (\\d{1,2}):(\\d{2}) (AM|PM))`);

/** Parses the schedule sentence at the start of a prompt. Returns null when it can't be safely rewritten
 *  (several times a day, monthly, on demand, or a time placeholder). */
export function parseSchedule(prompt: string): Sched | null {
  const m = HEAD.exec(prompt);
  if (!m) return null;
  const rest = prompt.slice(m[1].length);
  if (new RegExp(`^(,| and) (\\d{1,2}:\\d{2}|${DAY_RE} at)`).test(rest)) return null; // several times/days with different times
  const what = m[2] ?? m[3];
  let days: Day[];
  if (what === "day") days = [...DAYS];
  else if (what === "weekday") days = DAYS.slice(0, 5);
  else days = DAYS.filter((d) => new RegExp(`\\b${d}s?\\b`).test(what));
  if (!days.length) return null;
  let h = Number(m[4]) % 12; if (m[6] === "PM") h += 12;
  return { prefix: m[1], days, time: `${String(h).padStart(2, "0")}:${m[5]}` };
}

export const fmtTime = (t: string) => {
  const [H, M] = t.split(":").map(Number);
  return `${((H + 11) % 12) + 1}:${String(M).padStart(2, "0")} ${H < 12 ? "AM" : "PM"}`;
};
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
export function dayPhrase(days: Day[]) {
  const set = DAYS.filter((d) => days.includes(d));
  if (set.length === 7) return "every day";
  if (set.length === 5 && set.every((d, i) => d === DAYS[i])) return "every weekday";
  return `every ${list(set)}`;
}
/** "Every weekday at 7:00 AM" */
export const schedSentence = (days: Day[], time: string) => { const p = dayPhrase(days); return `${p[0].toUpperCase()}${p.slice(1)} at ${fmtTime(time)}`; };

const sameDays = (a: Day[], b: Day[]) => a.length === b.length && a.every((d) => b.includes(d));

/** True when the visitor picked different days, time or time zone than the routine default (setup card / Option 1). */
export function isScheduleCustomized(sched: Sched | null, days: Day[], time: string, tz: string, detectedTz: string): boolean {
  if (!sched || !days.length) return false;
  if (time !== sched.time || !sameDays(days, sched.days)) return true;
  return !!(tz && detectedTz && tz !== detectedTz);
}

/** Wording for the setup card “When” line (matches Workbench). */
export function formatSetupWhen(days: Day[], time: string, tz?: string) {
  return `${schedSentence(days, time)}${tz?.trim() ? ` (${tz.trim()})` : ""}`;
}

export type Placeholder = { key: string; label: string; hint?: string; optional: boolean };
const PH_RE = /\[([A-Z][^\[\]]*?)\]/g;
export function placeholders(prompt: string): Placeholder[] {
  const out = new Map<string, Placeholder>();
  for (const m of prompt.matchAll(PH_RE)) {
    const inner = m[1];
    const label = inner.split(/,| e\.g\.| \(/)[0].trim();
    if (!/^[A-Z0-9 /&'-]{2,}$/.test(label) || !/[A-Z]{2}/.test(label)) continue;
    if (out.has(m[0])) continue;
    const hint = /(?:e\.g\.|default)\s*([^\]]*)/.exec(inner)?.[1]?.trim();
    out.set(m[0], { key: m[0], label, hint, optional: /optional/i.test(inner) });
  }
  return [...out.values()];
}

/** Cleans a typed app name ("Yahoo Mail", "Proton"): letters, digits, spaces and . & + ' - only, max 40 chars. */
export const cleanAppName = (v: string | undefined) => (v ?? "").replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N} .&+'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40).trim();
export const serviceName = (s: Service, calendar: boolean, email = true, other?: string) =>
  s === "other" ? (cleanAppName(other) || (email && calendar ? "email and calendar apps" : email ? "email app" : "calendar app"))
  : !email ? (s === "google" ? "Google Calendar" : "Outlook Calendar")
  : s === "google" ? (calendar ? "Gmail and Google Calendar" : "Gmail") : (calendar ? "Outlook email and Outlook Calendar" : "Outlook email");

export type Choices = { days?: Day[]; time?: string; tz?: string; service?: Service | null; calendar?: boolean; email?: boolean; other?: string; values?: Record<string, string> };

/** Puts a line right after the opening sentence. If that sentence leads into a bracketed list ("from my list:" then "[MY LIST]"),
 *  it goes after that paragraph so the lead-in and the list stay together. */
export function insertAfterOpening(prompt: string, line: string): string {
  const nl = prompt.indexOf("\n");
  if (nl === -1) return `${prompt}\n${line}`;
  const first = prompt.slice(0, nl), next = prompt.slice(nl + 1).split("\n")[0] ?? "";
  if (/:\s*$/.test(first) && next.trim().startsWith("[")) {
    const para = prompt.indexOf("\n\n");
    return para === -1 ? `${prompt}\n${line}` : `${prompt.slice(0, para)}\n${line}${prompt.slice(para)}`;
  }
  return `${first}\n${line}${prompt.slice(nl)}`;
}

/** First line of every task text. The schedule is set in the assistant, never in the task text. */
export const GUARD = "This is a single run of an already-scheduled task. Do the task below now and reply with the result. Do not create, edit or schedule any task, reminder or routine.";
export const GUARD_OD = "This is a single run. Do the task below now and reply with the result. Do not create, edit or schedule any task, reminder or routine.";
/** Words that must never appear in task text outside the guard line (see tests/split.test.ts and scripts/split_routine.py). */
export const FORBID = /\b(schedul\w*|recurring|routines?|remind\w*|every (?:day|week|weekday|month|morning|evening|night|monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?|set up|create (?:a|the|this) task|follow every run)\b/i;
/** Domain phrases that are allowed (calendar data, user-filled brackets, quoted literals). */
export const ALLOW = /\[[^\]]*\]|"[^"]*"|recurring (?:events?|meetings?|series|emails|occurrences?)|official (?:NFL |MLB |NBA |NHL )?schedule page|schedule changes|regular weekly schedule|reminders? I set|return-by reminders/gi;
export const splitGuard = (prompt: string): [string, string] => {
  for (const g of [GUARD, GUARD_OD]) if (prompt.startsWith(g)) return [g, prompt.slice(g.length).replace(/^\n+/, "")];
  return ["", prompt];
};

/** Builds the personalised task text. `sched` is only used for the setup card, never written into the text. */
export function buildPrompt(prompt: string, _sched: Sched | null, c: Choices): string {
  const [guard, body] = splitGuard(prompt);
  let out = body;
  for (const [key, v] of Object.entries(c.values ?? {})) if (v.trim()) out = out.split(key).join(v.trim());
  const extra: string[] = [];
  if (c.tz) extra.push(`All times are in my time zone (${c.tz}).`);
  if (c.service) extra.push(`Use my ${serviceName(c.service, !!c.calendar, c.email !== false, c.other)} for this.`);
  if (extra.length) {
    out = insertAfterOpening(out, extra.join("\n"));
  }
  return guard ? `${guard}\n\n${out}` : out;
}

export type OptionalSpan = { id: string; label: string; key: string | null; edits: [string, string][] };
/** Removes each switched-off optional clause (with its dependent wording), then tidies spacing. */
export function applyOptionals(prompt: string, opts: OptionalSpan[], on: Record<string, boolean>): string {
  let out = prompt;
  for (const o of opts) if (!on[o.id]) for (const [f, r] of o.edits) out = out.split(f).join(r);
  return out.replace(/[ \t]+\n/g, "\n").replace(/ {2,}/g, " ").replace(/\n{3,}/g, "\n\n");
}

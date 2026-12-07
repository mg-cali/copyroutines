import { placeholders } from "./customize";
const SITE_URL = "https://copyroutines.com"; // canonical, same on server and client

/** Option 1 ("Let your assistant set it up") is on for every routine. All routines use a public page URL. Slugs listed here opt out. */
export const ASSISTANT_SETUP_OPT_OUT: readonly string[] = [];
export const hasAssistantSetup = (slug: string) => !ASSISTANT_SETUP_OPT_OUT.includes(slug);
/** Only daily-word-and-idea was itself tested end to end; other pages say the method was tested. */
export const ASSISTANT_SETUP_TESTED_PAGE = "daily-word-and-idea";
export const assistantSetupTested = (slug: string) => slug === ASSISTANT_SETUP_TESTED_PAGE
  ? "The earlier page-link setup for this routine was tested on Grok Bot (Oct 2026). This customized setup request has not been live-tested."
  : "The earlier page-link setup method was tested on Grok Bot (Oct 2026), not every routine. This customized setup request has not been live-tested.";

export const routineUrl = (slug: string) => `${SITE_URL}/routines/${slug}`;

/** The chat phrase that makes an assistant read the page, ask for missing details, and set up the scheduled task.
 *  `values` maps placeholder label (e.g. "FIELD") to the user's value; blank or bracketed values are omitted (the ask-me rule covers them). */
export function assistantPhrase(slug: string, prompt: string, values: Record<string, string> = {}, skipKeys: Set<string> = new Set(), opts: { url?: string; onDemand?: boolean; when?: string | null; taskText?: string; taskName?: string } = {}): string {
  if (opts.taskText !== undefined) {
    const timing = opts.onDemand ? "Keep it on demand; do not create a schedule." : "Use this schedule: " + (opts.when || "the schedule on the page's setup card") + ".";
    return "Help me set up " + (opts.url ?? routineUrl(slug)) + ". Use the task name: " + (opts.taskName ?? slug) + ". " + timing + " Use the customized task text below exactly, including my selected services and optional parts; do not replace it with the page defaults. Ask me for any remaining bracketed details first, except details explicitly supplied each time an on-demand task runs. Check that you support the needed connections and task features; if not, explain how I can run it manually. Show me the final name, instructions and any schedule so I can check them. The task text is for each run, not an instruction to run it during setup.\n\nCUSTOMIZED TASK TEXT\n" + opts.taskText;
  }
  const phs = placeholders(prompt).filter((p) => !skipKeys.has(p.key));
  const fills = phs.flatMap((p) => {
    const v = (values[p.label] ?? "").trim();
    return v && !/^\[.*\]$/.test(v) ? [`[${p.label}] = ${v}`] : [];
  });
  const list = fills.length < 2 ? fills.join("") : `${fills.slice(0, -1).join(", ")} and ${fills[fills.length - 1]}`;
  const withPart = fills.length ? `, filling in my details: ${list}` : "";
  const url = opts.url ?? routineUrl(slug);
  const when = opts.when?.trim();
  const schedulePart = when
    ? `Use the page's task name from its setup card, and schedule it for ${when.charAt(0).toLowerCase()}${when.slice(1)}`
    : "Use the page's task name and schedule from its setup card";
  if (opts.onDemand) return `Read ${url} and save its routine for me as a task I can run when I want. It runs on demand, so don't schedule it or set a time. Use the page's task name from its setup card, and use its task text word for word as the task's instructions${withPart}. If any detail in brackets is still missing (other than ones the page says I give each time I run it), ask me for each one here in the chat first (one short question each, all at once), fill my answers into the task text, then save it. When it's saved, show me the name and instructions, and tell me what to say to run it. Don't create any scheduled or recurring task.`;
  return `Read ${url} and set up its routine for me as a scheduled task. ${schedulePart}, and use its task text word for word as the task's instructions${withPart}. If any detail in brackets is still missing, ask me for each one here in the chat first (one short question each, all at once), fill my answers into the task text, then set it up. When it's created, show me the task's name, schedule and instructions.`;
}


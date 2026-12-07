// Routine tags: "Uses" comes from the Needs data (so it always matches the Needs line),
// "Runs" from the schedule, "Helps with" is assigned per routine. 2-4 tags per routine.
import type { Routine } from "./content";
import { needsFor } from "./compat";

export const TAG_GROUPS = {
  "Helps with": ["Writing", "Inbox", "Meetings", "Packages", "Shopping & Deals", "Travel", "Events", "Learning", "Career", "Habits", "Home", "Gaming", "Fantasy Sports", "Planning"],
  Uses: ["Email", "Calendar", "Web"],
  Runs: ["Daily", "Weekdays", "Weekly"],
} as const;
export const ALL_TAGS: string[] = Object.values(TAG_GROUPS).flat();
export const tagSlug = (t: string) => t.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const tagFromSlug = (s: string) => ALL_TAGS.find((t) => tagSlug(t) === s);

const HELPS: Record<string, string[]> = {
  "daily-sports-viewing-brief": ["Events", "Planning"],
  "school-notices-to-weekly-checklist": ["Home", "Planning"],
  "turn-messy-notes-into-next-steps": ["Writing", "Planning"],
  "make-this-message-clearer": ["Writing", "Planning"],
  "app-update-digest": ["Learning"], "artist-and-show-watch": ["Events"], "bill-due-reminders": ["Home"],
  "birthday-occasion-radar": ["Planning"], "daily-word-and-idea": ["Learning"], "desk-break-nudges": ["Habits"],
  "end-of-day-shutdown": ["Planning"], "flight-change-watch": ["Travel"], "follow-up-tracker": ["Inbox"],
  "free-evening-finder": ["Planning"], "free-games-and-sales-watch": ["Gaming", "Shopping & Deals"], "friday-weekly-review": ["Planning"],
  "game-night-planner": ["Gaming"], "game-patch-notes-tracker": ["Gaming"], "game-release-date-watch": ["Gaming"],
  "home-maintenance-calendar": ["Home", "Planning"], "job-search-scout": ["Career"], "language-practice-drill": ["Learning"],
  "local-events-weekly": ["Events"], "meeting-prep-brief": ["Meetings"], "morning-day-brief": ["Planning"],
  "morning-inbox-triage": ["Inbox"], "package-tracker-digest": ["Packages"], "plant-and-pet-care-reminders": ["Home"],
  "reading-check-in": ["Learning", "Habits"], "reservation-and-check-in-reminder": ["Travel"], "return-window-reminder": ["Packages", "Shopping & Deals"],
  "routine-usage-audit": ["Planning"], "saved-link-reading-queue": ["Learning"], "skill-streak-coach": ["Habits", "Learning"],
  "sleep-wind-down-reminder": ["Habits"], "stay-in-touch-nudge": ["Habits"], "store-email-sale-watch": ["Shopping & Deals"],
  "subscription-renewal-watch": ["Home"], "ticket-on-sale-reminder": ["Events"], "topic-watch": ["Learning"],
  "trip-planner": ["Travel"], "unread-newsletter-digest": ["Inbox"], "warranty-and-registration-reminder": ["Home"],
  "week-ahead-preview": ["Planning"], "weekend-plan": ["Planning"], "weekly-dinner-plan-and-grocery-list": ["Home", "Planning"],
  "weekly-errand-planner": ["Home"], "weekly-gaming-news-digest": ["Gaming"], "weekly-reflection-prompt": ["Habits"],
  "workout-scheduler": ["Habits"],
  // Gmail Pack (unpublished)
  "needs-reply-list": ["Inbox"],
  "vip-sender-digest": ["Inbox"],
  "promises-i-made": ["Inbox", "Planning"],
  "waiting-on-others": ["Inbox"],
  "deadline-finder": ["Planning"],
  "rsvp-and-invite-watch": ["Events"],
  "long-thread-catch-up": ["Inbox"],
  "security-alert-check": ["Inbox"],
  "unsubscribe-candidates": ["Inbox"],
  "attachment-roundup": ["Inbox"],
  "back-from-time-off-brief": ["Inbox"],
  "quick-reply-drafts": ["Inbox"],
  // Outlook Pack (unpublished)
  "calendar-overload-check": ["Planning"],
  "double-booking-finder": ["Planning"],
  "focus-time-finder": ["Planning", "Habits"],
  "weekly-meeting-time-tally": ["Planning", "Habits"],
  "recurring-meeting-review": ["Planning"],
  "meetings-without-an-agenda": ["Planning"],
  "off-hours-meeting-watch": ["Planning", "Habits"],
  "travel-gap-check": ["Planning", "Travel"],
  "flagged-email-roundup": ["Inbox"],
  "invite-conflict-check": ["Inbox", "Planning"],
  "out-of-office-tracker": ["Inbox"],
  "cancelled-and-moved-meetings": ["Inbox", "Planning"],
  // Google Calendar Pack (unpublished)
  "tomorrow-at-a-glance": ["Planning", "Meetings"],
  "cross-calendar-conflict-scan": ["Planning"],
  "time-zone-clash-watch": ["Meetings", "Planning"],
  "hold-and-tbd-cleanup": ["Planning"],
  "missing-video-link-check": ["Meetings"],
  "shared-calendar-changes": ["Planning"],
  "meeting-buffer-check": ["Meetings", "Habits"],
  "one-on-one-load-check": ["Meetings"],
  "declined-events-still-showing": ["Planning"],
  "free-slot-finder": ["Meetings", "Planning"],
};

export function runsTag(schedule: string): string | null {
  const s = schedule.toLowerCase();
  if (s.startsWith("every weekday")) return "Weekdays";
  if (s.startsWith("every day")) return "Daily";
  if (/monday|tuesday|wednesday|thursday|friday|saturday|sunday/.test(s)) return "Weekly";
  return null; // monthly or on demand
}

export function tagsFor(r: Routine): string[] {
  const helps = HELPS[r.slug] ?? (r.pack.startsWith("fantasy-") ? ["Fantasy Sports"] : []);
  const n = needsFor(r.slug);
  const uses = [n.email && "Email", n.calendar && "Calendar", n.web && "Web"].filter(Boolean) as string[];
  const out = [...helps, ...uses];
  const run = runsTag(r.schedule);
  if (run && out.length < 4) out.push(run);
  return out;
}

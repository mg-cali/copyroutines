// Which email/calendar services each routine needs. No claims about which assistant supports which account.

export type Need = "required" | "optional";
export type Needs = { provider?: "google" | "outlook"; email?: Need; calendar?: Need; calendarWrite?: boolean | "changes"; web?: Need };

const R = "required", O = "optional";
/** Audited by reading every prompt (not the shared safety boilerplate). Routines not listed need no email or calendar. */
export const NEEDS: Record<string, Needs> = {
  "daily-sports-viewing-brief": { web: R },
  "baseball-daily-lineup-and-news-check": { email: O }, "basketball-daily-lineup-and-news-check": { email: O },
  "football-daily-lineup-and-news-check": { email: O }, "hockey-daily-lineup-and-news-check": { email: O },
  "baseball-trade-and-drop-check": { email: O }, "basketball-trade-and-drop-check": { email: O },
  "football-trade-and-drop-check": { email: O }, "hockey-trade-and-drop-check": { email: O },
  "baseball-weekly-matchup-recap": { email: O }, "basketball-weekly-matchup-recap": { email: O },
  "football-weekly-matchup-recap": { email: O }, "hockey-weekly-matchup-recap": { email: O },
  "bill-due-reminders": { email: R, calendar: R },
  "birthday-occasion-radar": { calendar: R },
  "desk-break-nudges": { calendar: R },
  "end-of-day-shutdown": { email: R, calendar: R },
  "flight-change-watch": { email: R },
  "follow-up-tracker": { email: R },
  "free-games-and-sales-watch": { email: R },
  "friday-weekly-review": { email: R, calendar: R },
  "game-night-planner": { calendar: R, calendarWrite: true },
  "game-patch-notes-tracker": { email: O },
  "job-search-scout": { email: O },
  "local-events-weekly": { email: O, calendar: O },
  "meeting-prep-brief": { email: R, calendar: R },
  "morning-day-brief": { email: R, calendar: R },
  "morning-inbox-triage": { email: R },
  "package-tracker-digest": { email: R },
  "plant-and-pet-care-reminders": { calendar: O },
  "return-window-reminder": { email: R },
  "saved-link-reading-queue": { email: R },
  "sleep-wind-down-reminder": { calendar: R },
  "stay-in-touch-nudge": { email: O },
  "store-email-sale-watch": { email: R },
  "subscription-renewal-watch": { email: R },
  "trip-planner": { email: R, calendar: R },
  "reservation-and-check-in-reminder": { email: R, calendar: R },
  "ticket-on-sale-reminder": { email: O },
  "free-evening-finder": { calendar: R, calendarWrite: true },
  "weekend-plan": { calendar: R, calendarWrite: true },
  "week-ahead-preview": { calendar: R },
  "warranty-and-registration-reminder": { email: R },
  "needs-reply-list": { email: R },
  "vip-sender-digest": { email: R },
  "promises-i-made": { email: R },
  "waiting-on-others": { email: R },
  "deadline-finder": { email: R, calendar: O, calendarWrite: true },
  "rsvp-and-invite-watch": { email: R },
  "long-thread-catch-up": { email: R },
  "security-alert-check": { email: R },
  "unsubscribe-candidates": { email: R },
  "attachment-roundup": { email: R },
  "back-from-time-off-brief": { email: R },
  "quick-reply-drafts": { email: R },
  "calendar-overload-check": { calendar: R },
  "double-booking-finder": { calendar: R },
  "focus-time-finder": { calendar: R, calendarWrite: true },
  "weekly-meeting-time-tally": { calendar: R },
  "recurring-meeting-review": { calendar: R },
  "meetings-without-an-agenda": { calendar: R },
  "off-hours-meeting-watch": { calendar: R },
  "travel-gap-check": { calendar: R },
  "flagged-email-roundup": { email: R },
  "invite-conflict-check": { email: R, calendar: R },
  "out-of-office-tracker": { email: R },
  "cancelled-and-moved-meetings": { email: R, calendar: R },
  // Google Calendar Pack (unpublished)
  "tomorrow-at-a-glance": { calendar: R },
  "cross-calendar-conflict-scan": { calendar: R },
  "time-zone-clash-watch": { calendar: R },
  "hold-and-tbd-cleanup": { calendar: R, calendarWrite: "changes" },
  "missing-video-link-check": { calendar: R, calendarWrite: "changes" },
  "shared-calendar-changes": { calendar: R },
  "meeting-buffer-check": { calendar: R },
  "one-on-one-load-check": { calendar: R },
  "declined-events-still-showing": { calendar: R },
  "free-slot-finder": { calendar: R, calendarWrite: true },
  "unread-newsletter-digest": { email: R },
  "weekly-errand-planner": { email: O, calendar: O, calendarWrite: true, web: O },
  "weekly-gaming-news-digest": { email: O },
  "weekly-reflection-prompt": { calendar: R },
  "workout-scheduler": { calendar: R, calendarWrite: true },
};
const WEB: Record<string, Need> = { ...Object.fromEntries(["app-update-digest", "artist-and-show-watch", "baseball-daily-lineup-and-news-check", "baseball-trade-and-drop-check", "basketball-daily-lineup-and-news-check", "basketball-trade-and-drop-check", "football-daily-lineup-and-news-check", "football-trade-and-drop-check", "hockey-daily-lineup-and-news-check", "hockey-trade-and-drop-check", "baseball-waiver-wire-watch", "basketball-waiver-wire-watch", "football-waiver-wire-watch", "hockey-waiver-wire-watch", "free-games-and-sales-watch", "game-patch-notes-tracker", "job-search-scout", "local-events-weekly", "morning-day-brief", "topic-watch", "ticket-on-sale-reminder", "game-release-date-watch", "weekly-gaming-news-digest", "saved-link-reading-queue"].map((k) => [k, R])), ...Object.fromEntries(["return-window-reminder"].map((k) => [k, O])) } as Record<string, Need>;
const GOOGLE_ONLY = new Set(["attachment-roundup","back-from-time-off-brief","cross-calendar-conflict-scan","deadline-finder","declined-events-still-showing","free-slot-finder","hold-and-tbd-cleanup","long-thread-catch-up","meeting-buffer-check","missing-video-link-check","needs-reply-list","one-on-one-load-check","promises-i-made","quick-reply-drafts","rsvp-and-invite-watch","security-alert-check","shared-calendar-changes","time-zone-clash-watch","tomorrow-at-a-glance","unsubscribe-candidates","vip-sender-digest","waiting-on-others"]);
const OUTLOOK_ONLY = new Set(["calendar-overload-check","cancelled-and-moved-meetings","double-booking-finder","flagged-email-roundup","focus-time-finder","invite-conflict-check","meetings-without-an-agenda","off-hours-meeting-watch","out-of-office-tracker","recurring-meeting-review","travel-gap-check","weekly-meeting-time-tally"]);
export const needsFor = (slug: string): Needs => { const n = { ...(NEEDS[slug] ?? {}) }; if (WEB[slug] && !n.web) n.web = WEB[slug]; if (GOOGLE_ONLY.has(slug)) n.provider = "google"; if (OUTLOOK_ONLY.has(slug)) n.provider = "outlook"; return n; };

/** "Needs: Gmail or Outlook email" style line, or null if the routine needs neither. */
export function worksWith(n: Needs): string | null {
  const parts: string[] = [];
  if (n.email) parts.push(`${n.email === "optional" ? "optional: " : ""}${n.provider === "google" ? "Gmail" : n.provider === "outlook" ? "Outlook email" : "Gmail or Outlook email"}`);
  if (n.calendar) parts.push(`${n.calendar === "optional" ? "optional: " : ""}${n.provider === "google" ? "Google Calendar" : n.provider === "outlook" ? "Outlook Calendar" : "Google Calendar or Outlook Calendar"}${n.calendarWrite === "changes" ? " (adds or changes events only after you say yes)" : n.calendarWrite ? " (adds events only after you say yes)" : ""}`);
  if (n.web) parts.push(`${n.web === "optional" ? "optional: " : ""}web browsing`);
  if (!parts.length) return null;
  const anyReq = n.email === "required" || n.calendar === "required" || n.web === "required";
  return anyReq ? `Needs: ${parts.join("; ")}` : `Optional: ${parts.map((x) => x.replace(/^optional: /, "")).join("; ")}`;
}


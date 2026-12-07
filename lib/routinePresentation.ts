import type { Routine } from "./content";

const LIMIT_NOTES: Record<string, string> = {
  "calendar-overload-check": "All-day events and events marked free are excluded. Review all-day commitments separately in your calendar.",
  "double-booking-finder": "All-day events, events marked free and declined events are excluded. Review all-day commitments separately.",
  "cancelled-and-moved-meetings": "Whether a cancelled or moved meeting still appears on your calendar depends on the event details your assistant can read. Check Outlook before relying on that status.",
  "flagged-email-roundup": "An Overdue mark depends on the flag's due date being available and correct. Check it in Outlook before acting.",
  "invite-conflict-check": "Reply status may be unavailable or incomplete. Confirm unanswered invitations in Outlook.",
  "meetings-without-an-agenda": "Attendee lists may be unavailable or incomplete. Check the original invite before treating it as a meeting with other people.",
  "weekly-meeting-time-tally": "Meeting totals depend on complete attendee and event details. Compare the list with your calendar.",
};
export function routineLimitations(r: Routine) {
  return [...new Set(r.limitations.map(note => r.slug === "meeting-prep-brief" && /roles.*guess/i.test(note) ? "Roles and companies are included only when stated in the invite or an email signature." : /not yet tested|untested|sample data/i.test(note) ? LIMIT_NOTES[r.slug] : note).filter((note): note is string => !!note && !/^Only as good as the .*(?:can read|calendar|email)/i.test(note)))];
}
export function routineNotes(r: Routine) {
  return r.instructions.map(note => r.slug === "weekly-errand-planner" ? "Email and calendar access are optional. Connect a notes/tasks app only if you want to use it and your assistant supports it." : note).filter(note => !/^(Nothing to connect for this one\.|Connect (Gmail|Outlook|Google Calendar|your email and calendar|your email|your calendar)( \(optional\))?( in your assistant)?\.)$/.test(note));
}

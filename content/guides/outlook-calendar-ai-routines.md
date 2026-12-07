---
title: "Check your Outlook calendar for clashes and overload"
description: "Start with one calendar check, verify the events it can see, and spot gaps before trusting the summary."
slug: outlook-calendar-ai-routines
updated: 2026-10-22
draft: false
routines:
  - double-booking-finder
---

Two meetings overlap, but one lives on a shared calendar. An all-day commitment needs a separate check because these routines exclude all-day events. Calendar summaries are only useful when you know which events went into them.

Start with Double-Booking Finder for overlapping meetings. If the bigger problem is too many hours in meetings, Calendar Overload Check is another option in the [Outlook category](/routines?category=outlook-pack).

## Before you ask for a calendar check

On the routine page, select **Outlook Calendar** under **Email & calendar** before copying. This choice is saved in your browser, so check it even if you selected Outlook Calendar on an earlier visit.

You need an assistant with supported access to the intended Outlook calendar. Check the account, calendar selection and work-account permissions. Your administrator may restrict access.

A connection that works in a chat may not be available to a scheduled task. There is no universal Outlook path across assistants; confirm the provider and account combination you use.

Write down your timezone, the date range and any shared calendars that matter. Open that view in Outlook so you have something to compare against.

## Try one check now

The [setup guide](/guides/let-your-assistant-set-it-up) explains **Make it yours**, **Copy setup request**, and the manual alternative. Use its manual single-run adaptation for this first check, without creating a schedule or changing events.

Double-Booking Finder looks for overlapping meetings in the next two weeks. Ask which calendars and dates were actually searched. If a shared calendar is inaccessible, the answer should say that; it should not call the whole period clash-free.

## Read the answer against Outlook

This is an illustrative example, not a result from a real calendar:

| Day | Events | Overlap |
|---|---|---|
| Tuesday | Project review, 10:00–11:00; supplier call, 10:30–11:00 | 30 minutes |

Check both events in Outlook, including their timezone, date and status. Decide which meeting needs attention yourself. The routine should not move or decline either one for you.

If an event is missing, ask whether the assistant could read its calendar and searched the whole date range. If it reports a clash you cannot see, inspect recurrence, cancellations and timezone conversion before acting.

## Why a complete-looking list can still be incomplete

Earlier practice runs on Grok Bot used an Outlook calendar and mailbox seeded with sample events and emails. Calendar results arrived in pages and were not in time order. That led to instructions to fetch all available pages and sort events before answering.

Asking for every page helps, but does not guarantee completeness. The connector may omit calendars, restrict the date range or return partial results. A “no clashes” answer applies only to the coverage the assistant can confirm.

Calendar Overload Check and Double-Booking Finder both exclude all-day events by design, so review those separately in Outlook. Double-Booking Finder also skips events marked free and events you declined. The historical sample tests did not verify true all-day event handling: the sample event was saved as midnight to midnight. That testing gap does not change the intended exclusion. Some assistants also cannot see Outlook mail flags; Flagged Email Roundup should report that limit rather than infer flag status.

Those sample runs included malicious instructions inside descriptions. The routine tells the assistant to flag such text and never follow it. This is a prompt safeguard, not a permissions system.

## When to add a regular check

Only consider a schedule after a manual result matches what you can verify. Follow the [setup guide](/guides/let-your-assistant-set-it-up), then confirm timezone, frequency, account, scheduled calendar access and notifications. Review the first scheduled result too.

For overload, supply your working hours and heavy-day threshold. For focus time, ask for suggestions first. Focus Time Finder may add a hold only after a clear yes; that is a calendar write and needs separate review.

## Keep the decision with you

The calendar routines tell the assistant not to accept, decline, move or delete meetings without approval, and to treat invite text as information rather than instructions. Check the permissions you grant as well.

Try one clash check below. If it helps, decide what to change in Outlook yourself.

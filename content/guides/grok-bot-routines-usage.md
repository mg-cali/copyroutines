---
title: "Review your Grok Bot routines before adding another"
description: "Find finished watches and overly frequent checks, then make deliberate changes to schedules and notifications."
slug: grok-bot-routines-usage
updated: 2026-10-22
draft: false
routines:
  - routine-usage-audit
---

Before creating another scheduled job, open the routines you already have. Look for a delivered package still being tracked, an event whose date has passed, or an hourly report you only read once a day.

You can do this review yourself. An audit routine is optional, and adding one is not the first step.

## Read the list and choose what to keep

For each routine, note its purpose, frequency, last useful result and any end date. Pause the ones you no longer need in the provider's controls, after checking that nothing else depends on them.

[The Grok Bot routines help](https://cursor.com/help/grok-bot/routines), checked October 22, 2026, describes the desktop routine list under the Bot's details, with controls to pause, test, edit and delete. It also explains that runs and tests spend usage. A test performs real work and may use connected apps; choose safe inputs.

For the broader workflow, [the skills and routines documentation](https://docs.x.ai/grok-bot/skills-routines-and-automations) recommends making a one-time task reliable before automating it. Provider controls and availability can change; check the current docs if yours differ.

## Count runs before estimating usage

| Schedule | Runs in seven days |
|---|---|
| Every 15 minutes | 672 |
| Every hour | 168 |
| Three times a day | 21 |
| Once a day | 7 |
| Once a week | 1 |

This is arithmetic, not a claim that every interval is supported or that each run costs the same. Complexity and source access matter too.

Ask what you would do differently if you heard an hour sooner. If the answer is nothing, a slower check may be enough. Confirm schedule changes in the saved task's settings and timezone.

Shorter answers or fewer notifications do not mean fewer executions. A one-line “nothing new” result may still consume a run and generate a notification.

## Use the audit when a list is hard to review

Routine Usage Audit asks the assistant to flag:

- **FINISHED:** a watch whose job appears complete.
- **IDLE:** repeated runs with nothing useful to report.
- **HEAVY:** more than one run a day, with a calmer alternative.
- **NO STOP RULE:** a short-term watch without a clear end condition.
- **PAUSED:** zero runs now, plus the frequency if resumed.

It asks for a before-and-after run count and suggestions. It explicitly prohibits creating, pausing, editing or deleting tasks. Approving a suggestion is a separate action; this routine does not promise to carry out the change.

An illustrative finding might be: “Package watch — daily, seven runs a week; latest result says delivered. Suggest pausing it.” That is an example, not a report from a live account. Open the watch yourself before acting.

## Be clear about what the assistant can see

Task-list visibility is conditional. An assistant may see a list in chat but not during a scheduled run. If the list or history is unavailable, the audit should say “not visible” rather than invent task details. You can paste a list into an ordinary chat for a manual review, excluding secrets and private content you do not need reviewed.

The routine was previously tested on Grok Bot with sample data. That does not prove it can inspect your current task list or run unattended on another provider.

If you choose to schedule the audit, use **Make it yours** and **Copy setup request**, then follow the [setup guide](/guides/let-your-assistant-set-it-up). The full customized instructions are copied; no page fetch is required. Check task creation, timezone, source visibility and notifications. The current customized request is not live-tested.

## End a watch in the controls, not just the wording

A prompt saying “stop when delivered” does not guarantee automatic deactivation. CopyRoutines per-run instructions prohibit schedule edits. Set an end date where supported, or review and pause the watch yourself.

If a run fails, inspect its error and history before retrying. Check whether work may already have happened, especially when connected apps can change data. Do not assume that a failed reply means no action occurred.

Try the audit below only if you want help reviewing a list you can supply or confirm is visible.

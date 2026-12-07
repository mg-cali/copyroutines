---
title: "Set up a routine in your AI assistant"
description: "Personalize a routine, copy its complete instructions, and check what your assistant can actually run."
slug: let-your-assistant-set-it-up
updated: 2026-10-22
draft: false
routines:
  - daily-word-and-idea
---

A routine page gives you instructions to use in your own AI assistant. CopyRoutines does not run the routine or connect to your email or calendar. You can browse and copy without an account.

Start with one job whose answer you can check. Daily Word & Idea needs no email or calendar connection; an inbox or calendar routine needs access to the relevant account.

## 1. Make it yours

Open a routine and find **Make it yours**. Fill in the details it asks for, choose the service you use where offered, and review any optional extras. Leave an extra off if you do not need it. For a scheduled routine, choose a day and time that your assistant supports.

These details are saved in this browser, including shared fields used by other routines. Someone else using the browser may see them. Use **Clear saved setup details** to remove them from this browser.

## 2. Copy the complete setup request

Under **Ask your assistant to help**, open **Review customized setup request** if you want to read it first. **Copy setup request** copies your chosen details and the full routine instructions. Your assistant does not need to fetch the routine page to receive them.

Paste the request into a new chat. Answer any questions about missing details. Ask the assistant to explain any requirement it cannot meet rather than quietly substituting another source.

For example, choosing gardening as the topic for Daily Word & Idea puts that topic into the copied request. The response you want at this stage is an explanation of what has been created, or what is still missing.

The current customized setup request has not been live-tested in an assistant. Earlier setup testing used a page-link request on Grok Bot; that does not prove this flow works across providers. Check the result yourself before relying on it.

## 3. Check the setup, not just the reply

A message saying “Done” is not enough for a scheduled routine. Open your assistant's task list and check:

- Exactly one task exists, with the intended name.
- The day, frequency and timezone are correct. A suggested exact time may become a flexible window on your plan.
- The instructions contain your details and optional choices, with no unanswered brackets.
- Required email, calendar or web access is available to the scheduled task, not just the current chat.
- Notifications are set the way you want.

The task text starts with a guard line saying this is one run of an already-scheduled task and must not create or edit schedules. Keep that line in scheduled instructions. It helps separate the job from its schedule; it is an instruction, not a technical restriction.

Review the first result when it arrives. Check its sources and omissions. Setup being accepted does not prove that the next run will succeed.

## Copy manually when you need more control

**Copy manually** shows the setup card and task text separately. Create the task in your assistant's own task settings, use the setup card for the name and timing, and paste the customized task text into its instructions. Check your selected details before saving.

Manual copying cannot add scheduling, browsing or a connector that your assistant lacks.

If scheduling is unavailable, ask for a single result in the current chat when the necessary sources are accessible. Replace the opening paragraph about an already-scheduled task with: “Do this once in this chat and reply now. Do not create, edit or schedule any task, reminder or routine.” Keep the remaining instructions and ground rules. Save the text somewhere you can find it again; reusable workflows inside an assistant are not supported everywhere.

## If something goes wrong

**A required connection is missing:** pause setup and check supported apps and account permissions. A work account may need administrator approval.

**The assistant asks about a detail you already filled in:** inspect the copied request. If the detail is present, point it out. If it is missing, return to Make it yours and copy again.

**Two tasks appeared:** pause the duplicate and inspect both before deleting anything. Keep timing in the setup request and task settings rather than adding it to per-run instructions.

**The answer has gaps:** check requirements and limitations. An unavailable inbox or incomplete calendar should be reported as missing, not treated as empty.

**A short-term watch is finished:** review and pause or delete it in task settings. Adding “stop when done” to a prompt does not prove the schedule will stop itself.

## Start with a small check

Daily Word & Idea is a first check without an inbox connection: choose a subject, inspect the copied instructions, then decide whether you want one result now or a supported schedule.

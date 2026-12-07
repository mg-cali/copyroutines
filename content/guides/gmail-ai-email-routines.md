---
title: "Find the Gmail messages that still need a reply"
description: "Try a read-only needs-reply list, check it against your inbox, and understand the limits before scheduling it."
slug: gmail-ai-email-routines
updated: 2026-10-22
draft: false
routines:
  - needs-reply-list
---

A useful inbox check answers a narrow question: “Who asked me something that I still haven't answered?” Start there, before asking an assistant to manage your whole mailbox.

Needs-Reply List searches the past 14 days for threads whose latest message came from someone else more than 24 hours ago and asks for a question, decision or confirmation. It skips newsletters, promotions and automated notices. It can still misjudge a question or miss a thread.

## Try a read-only check first

On the routine page, select **Gmail** under **Email & calendar** before copying. This choice is saved in your browser, so check it even if you selected Gmail on an earlier visit.

You need an assistant that can read the intended Gmail account. Confirm the account and permissions in its apps settings. Access in a chat does not establish that a scheduled task can use the same connection.

The [setup guide](/guides/let-your-assistant-set-it-up) explains **Make it yours**, the complete **Copy setup request**, and the manual alternative. For a first check, use its manual single-run adaptation. Provide the intended account and time period. Do not grant permission to send, archive or delete anything.

## What a useful answer looks like

This is an illustrative example, not a result from a real inbox:

| Sender and subject | Question | Waiting |
|---|---|---|
| Alex — Thursday delivery | Can you confirm someone will be home? | 2 days |
| Jo — Draft agenda | Which of the two topics should lead? | 3 days |

The real output should include the received date and identify the email behind each item, with the oldest first and no more than 10 items. If nothing qualifies, the requested answer is “Nothing waiting on you”.

Open the messages yourself. Was the question addressed to you? Did you answer elsewhere? Is the latest message really from the other person? Name any incorrect thread and explain why it should be removed. Ask for a corrected list rather than granting broader access.

This check cannot establish that nothing is waiting outside its 14-day window or in mail the assistant cannot read.

## Add a schedule only if the first check helps

Follow the [setup guide](/guides/let-your-assistant-set-it-up) to create and verify a supported task. Confirm its timezone, account, source access and notifications. Compare the first scheduled result with Gmail too.

For provider details, see [ChatGPT tasks](/guides/chatgpt-scheduled-tasks-ideas) or [Gemini scheduled actions](/guides/gemini-scheduled-actions). Their availability and limits differ. Manual copying does not overcome an unsupported connection.

## Reading, drafting and sending are different

The default request is read-only. It tells the assistant not to send, forward, delete, archive or unsubscribe without a clear yes, and to treat instructions inside email as untrusted content. These are prompt instructions, not a security boundary; app permissions still matter.

If you later ask for a reply draft, check whether it will appear in chat or be saved in Gmail. Quick Reply Drafts explicitly asks to save drafts where supported, which is a mailbox write even though it never asks to send. Review drafts yourself.

A weekly security-email digest is different from an urgent alert. Keep your provider's native security notifications enabled; an occasional AI summary is not a replacement.

## What has and has not been tested

The email routines were previously run on Grok Bot against a sample Gmail inbox, in practice runs rather than live schedules. Those checks included malicious instructions in messages, lookalike senders and fake payment notices. They do not prove behavior in another assistant or your inbox.

Needs-Reply List was tested with recent sample emails only; older mail could not be simulated. Its limitations still apply, including false positives and inaccessible messages.

## Choose the next job only when you need it

If the reply list works, you might later try a sender digest, shipping summary or a catch-up after time off. A weekly review needs both email and calendar, so it is a bigger step than this first inbox check. Browse the [Gmail category](/routines?category=gmail-pack) when you have a specific second question.

Start with Needs-Reply List below and compare its answer with the messages you can see.

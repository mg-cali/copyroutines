// Transactional email via Resend's HTTP API when RESEND_API_KEY is set; otherwise logs (local stub).

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
function html(url: string) {
  const u = esc(url);
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#f7f9fb;font-family:-apple-system,'Segoe UI',Inter,Arial,sans-serif;color:#0f1f2e">
<div style="display:none;max-height:0;overflow:hidden">Your one-time login link. It expires in 15 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f9fb;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border:1px solid #e3e9ef;border-radius:14px;overflow:hidden">
<tr><td style="height:6px;background:#0d7a6f;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:24px 28px 8px;font-size:20px;font-weight:800"><span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:7px;background:#0d7a6f;color:#fff;font-size:14px;margin-right:8px">C</span>Copy<span style="color:#0d7a6f">Routines</span></td></tr>
<tr><td style="padding:12px 28px 0;font-size:22px;font-weight:700">Your login link</td></tr>
<tr><td style="padding:10px 28px 22px;font-size:16px;line-height:1.55;color:#33485c">Tap the button to log in. No password needed: this link is your key.</td></tr>
<tr><td align="center" style="padding:0 28px 14px"><a href="${u}" style="display:block;background:#0d7a6f;color:#fff;text-decoration:none;font-weight:700;font-size:18px;padding:16px 24px;border-radius:10px">Log in to CopyRoutines</a></td></tr>
<tr><td style="padding:0 28px 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef7f5;border-radius:10px"><tr><td style="padding:12px 16px;font-size:14px;line-height:1.5;color:#33485c">&#9201; Works once and expires in 15 minutes.<br>&#128274; You'll stay logged in on this device for 30 days.</td></tr></table></td></tr>
<tr><td style="padding:0 28px 22px;font-size:13px;line-height:1.5;color:#6a7f92">Button not working? Paste this link into your browser:<br><a href="${u}" style="color:#0d7a6f;word-break:break-all">${u}</a></td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid #e3e9ef;font-size:12px;line-height:1.5;color:#8a9bab">Didn't ask for this? You can safely ignore this email. Nobody can log in without this link.<br>CopyRoutines · <a href="https://copyroutines.com" style="color:#8a9bab">copyroutines.com</a></td></tr>
</table></td></tr></table></body></html>`;
}
export async function sendMagicLink(email: string, url: string): Promise<{ stubbed: boolean }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("Transactional email is unavailable");
    console.info("Development mail stub; no message delivered.");
    return { stubbed: true };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "CopyRoutines <login@copyroutines.com>",
      to: email,
      subject: "Your CopyRoutines login link",
      html: html(url),
      text: `Log in to CopyRoutines\n\nOpen this link to log in (works once, expires in 15 minutes):\n${url}\n\nYou'll stay logged in on this device for 30 days.\n\nIf you didn't ask for this, you can ignore this email.\n\nCopyRoutines · https://copyroutines.com`,
    }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}`);
  return { stubbed: false };
}

function wrap(title: string, intro: string, button: string, url: string, extras: string) {
  const u = esc(url);
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#f7f9fb;font-family:-apple-system,'Segoe UI',Inter,Arial,sans-serif;color:#0f1f2e">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f9fb;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border:1px solid #e3e9ef;border-radius:14px;overflow:hidden">
<tr><td style="height:6px;background:#0d7a6f;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:24px 28px 8px;font-size:20px;font-weight:800"><span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:7px;background:#0d7a6f;color:#fff;font-size:14px;margin-right:8px">C</span>Copy<span style="color:#0d7a6f">Routines</span></td></tr>
<tr><td style="padding:12px 28px 0;font-size:22px;font-weight:700">${esc(title)}</td></tr>
<tr><td style="padding:10px 28px 22px;font-size:16px;line-height:1.55;color:#33485c">${esc(intro)}</td></tr>
<tr><td align="center" style="padding:0 28px 14px"><a href="${u}" style="display:block;background:#0d7a6f;color:#fff;text-decoration:none;font-weight:700;font-size:18px;padding:16px 24px;border-radius:10px">${esc(button)}</a></td></tr>
<tr><td style="padding:0 28px 22px;font-size:13px;line-height:1.5;color:#6a7f92">${extras}<br><a href="${u}" style="color:#0d7a6f;word-break:break-all">${u}</a></td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid #e3e9ef;font-size:12px;line-height:1.5;color:#8a9bab">CopyRoutines · <a href="https://copyroutines.com" style="color:#8a9bab">copyroutines.com</a> · <a href="mailto:support@copyroutines.com" style="color:#8a9bab">support@copyroutines.com</a></td></tr>
</table></td></tr></table></body></html>`;
}

async function sendResend(to: string, subject: string, htmlBody: string, text: string, replyTo?: string, idempotencyKey?: string): Promise<{ stubbed: boolean; id?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("Transactional email is unavailable");
    console.info("Development mail stub; no message delivered.");
    return { stubbed: true };
  }
  const body: Record<string, unknown> = {
    from: process.env.EMAIL_FROM || "CopyRoutines <login@copyroutines.com>",
    to,
    subject,
    html: htmlBody,
    text,
  };
  if (replyTo) body.reply_to = replyTo;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}) },
    signal: idempotencyKey ? AbortSignal.timeout(15000) : undefined,
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}`);
  const data = (await res.json().catch(() => ({}))) as { id?: string };
  return { stubbed: false, id: data.id };
}

export function emailChangeNotice(nextEmail: string): { subject: string; text: string } {
  const subject = "CopyRoutines email change requested";
  const text = `A request was made to change the email on your CopyRoutines account to ${nextEmail}.\n\nIf this was you, check that inbox for a confirmation link. If no link arrives, the change was not started and this address stays on the account.\n\nIf you didn't ask for this, ignore this message.\n\nCopyRoutines · https://copyroutines.com`;
  return { subject, text };
}

export async function sendEmailChangeRequested(currentEmail: string, nextEmail: string): Promise<{ stubbed: boolean }> {
  const notice = emailChangeNotice(nextEmail);
  const htmlBody = wrap(
    "Email change requested",
    `A request was made to change the email on your CopyRoutines account to ${nextEmail}. If this was you, check that inbox for a confirmation link. If no link arrives, the change was not started and this address stays on the account.`,
    "Review account",
    "https://copyroutines.com/account",
    "If you didn't ask for this, ignore this message.",
  );
  return sendResend(currentEmail, notice.subject, htmlBody, notice.text);
}

export async function sendEmailChangeVerify(newEmail: string, url: string): Promise<{ stubbed: boolean }> {
  const htmlBody = wrap(
    "Confirm your new email",
    "Someone (hopefully you) asked to change the CopyRoutines account email to this address. Tap below to confirm. Your saved library stays with your account.",
    "Confirm new email",
    url,
    "This link works once and expires in 1 hour. If you didn't ask for this, ignore this email.",
  );
  return sendResend(
    newEmail,
    "Confirm your new CopyRoutines email",
    htmlBody,
    `Confirm your new CopyRoutines email\n\nOpen this link (once, expires in 1 hour):\n${url}\n\nIf you didn't ask for this, ignore this email.\n\nCopyRoutines · https://copyroutines.com`,
  );
}

export async function sendDeleteConfirm(email: string, url: string): Promise<{ stubbed: boolean }> {
  const htmlBody = wrap(
    "Confirm account deletion",
    "You asked to permanently delete your CopyRoutines account. Tap below to finish. This cannot be undone.",
    "Delete my account",
    url,
    "This link works once and expires in 1 hour. We keep minimal purchase records (no personal email) for tax and payment records. If you didn't ask for this, ignore this email and stay logged in.",
  );
  return sendResend(
    email,
    "Confirm deleting your CopyRoutines account",
    htmlBody,
    `Confirm deleting your CopyRoutines account\n\nOpen this link to finish (once, expires in 1 hour):\n${url}\n\nThis cannot be undone. We keep minimal purchase records for tax and payment purposes.\nIf you didn't ask for this, ignore this email.\n\nCopyRoutines · https://copyroutines.com`,
  );
}


export async function sendRoutineReport(report: import("./feedback").RoutineReport & { title: string }): Promise<void> {
  const { feedbackConfigured, REPORT_CATEGORIES } = await import("./feedback");
  if (!feedbackConfigured()) throw new Error("Feedback is not configured");
  const text = "Routine: " + report.title + "\nhttps://copyroutines.com/routines/" + report.slug + "\nCategory: " + REPORT_CATEGORIES[report.category] + "\n\n" + report.message + (report.email ? "\n\nReply email: " + report.email : "");
  const result = await sendResend(process.env.FEEDBACK_TO!.trim(), "Routine problem: " + report.title, "<pre>" + esc(text) + "</pre>", text, report.email || undefined, "routine-report/" + report.requestId);
  if (result.stubbed || !result.id) throw new Error("Feedback delivery not confirmed");
}

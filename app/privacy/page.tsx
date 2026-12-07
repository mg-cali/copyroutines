import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy policy", description: "How CopyRoutines handles your information.", alternates: { canonical: "/privacy" } };

export default function Page() {
  return (<main className="wrap" style={{ maxWidth: 760, paddingBottom: 48 }}>
    <div className="crumb"><Link href="/">Home</Link> › Privacy policy</div>
    <div className="rhead"><h1>Privacy policy</h1><p>Last updated December 5, 2026</p></div>

    <p style={{ marginTop: 12 }}>CopyRoutines is operated by Moshe Goldstein, an individual in California, United States. Contact: <a href="mailto:support@copyroutines.com" style={{ color: "#0d7a6f", fontWeight: 600 }}>support@copyroutines.com</a>. We usually reply within 1–2 business days.</p>
    <p style={{ marginTop: 10, fontSize: 14, color: "#5a6f82" }}>This page describes our practices in plain English. It is not legal advice. If California&apos;s CCPA/CPRA applies to us as we grow, we will update this policy. See also our <Link href="/terms">Terms</Link> and <Link href="/refunds">Refunds</Link>.</p>

    <h2 style={{ marginTop: 24 }}>What we collect</h2>
    <ul style={{ paddingLeft: 20, marginTop: 8 }}>
      <li><b>Account email</b> — to log you in (magic link) if you choose to use an account for your saved library. All published routines are free to read and copy without an account.</li>
      <li><b>Historical purchases</b> — for purchases made before routines became free, we retain the pack bought, date, payment provider sale id and refund status. Card numbers remain with the payment provider; we never see or store them. We no longer take payments for routines.</li>
      <li><b>Library state</b> — which routines you save or mark as set up (when you use My Library).</li>
      <li><b>Previous newsletter interest</b> - new newsletter signup and marketing opt-ins are paused. Existing account choices and separate signup records remain stored. Account lets you remove both for your current email; no newsletter is being sent.</li>
      <li><b>Login cookie</b> — an httpOnly session cookie (<code>cr_session</code>) to keep you signed in for up to 30 days when you use an account. Used for account features, not advertising.</li>
      <li><b>Routine problem reports</b> - when report delivery is enabled, the routine identifier, category, your message and optional reply email are sent to our support mailbox through Resend. Saved routine setup details are not attached. Do not include private prompts, inbox content, passwords or other secrets.</li>
      <li><b>Optional first-party site counts</b> — when enabled, we count public-page views, broad entrance-source categories and successful routine-copy button actions. The counter receives only a known page or routine identifier and a small set of categories, not your prompt text, customization, raw referring URL, query string, email or account identity. It does not set analytics cookies or create visitor IDs. Browser Do Not Track and Global Privacy Control signals disable this collection. Our host still processes ordinary requests as described below.</li>
      <li><b>Server logs</b> — standard request metadata (such as IP, time and path) processed by our host for security and debugging. Retention follows the hosting configuration; we have not established a fixed period for this policy.</li>
    </ul>
    <p style={{ marginTop: 10 }}>We do <b>not</b> see your inbox, calendar, or what your AI assistant does. Routines run inside your own assistant.</p>

    <h2 style={{ marginTop: 24 }}>Who helps us process data (service providers)</h2>
    <ul style={{ paddingLeft: 20, marginTop: 8 }}>
      <li><b>Vercel</b> — hosts the website.</li>
      <li><b>Neon</b> — PostgreSQL database.</li>
      <li><b>Historical payment provider</b> — retains records of past payments and handles related refunds or disputes under its own privacy policy. Making routines free does not delete those records.</li>
      <li><b>Resend</b> — sends login and account emails, and previously sent purchase emails.</li>
    </ul>
    <p style={{ marginTop: 10 }}>We do not use advertising pixels or third-party analytics cookies on the site today.</p>

    <h2 style={{ marginTop: 24 }}>How we use information</h2>
    <p>To provide optional account features (login and My Library), send transactional email, handle historical purchase records and refund requests, improve reliability and security, and handle your existing communication choices. Newsletter collection and sending are paused. We do not sell your personal information, and we do not share it for cross-context behavioral advertising.</p>

    <h2 style={{ marginTop: 24 }}>Do Not Sell or Share</h2>
    <p>We do not sell or share personal information as those terms are commonly used under California law for advertising. If that ever changes, we will add a clear opt-out link.</p>

    <h2 style={{ marginTop: 24 }}>Retention</h2>
    <p>Account and library data stay while your account exists. After you delete your account, we remove or anonymize personal data. Deleting a website account does not automatically delete support correspondence. We keep minimal historical purchase records (pack, date, payment provider sale id, anonymized email) for accounting, refunds and payment disputes. When an account is deleted, its associated legacy provider payloads and license keys are cleared; unrelated historical rows are not changed. The move to free routines does not erase historical records held by us or the payment provider. Session cookies expire in 30 days or when you log out. Magic-link tokens expire in 15 minutes (login) or 1 hour (email change / delete confirm). Expiry stops their use; it is not immediate deletion of the stored record. Manual maintenance can remove used or expired authentication rows after a seven-day grace period, in bounded batches. No automatic schedule is installed, so records may remain until maintenance runs. Hashed rate-limit hits older than 24 hours are removed in bounded batches on accepted requests or manual maintenance; inactive periods can leave older rows.</p>

    <p>Hosting logs, provider backups and support correspondence follow their own retention settings; deleting an account does not immediately erase those copies. Contact support for questions about them. Routine setup details saved in this browser are separate from your account. On a shared device, use <b>Clear saved setup details</b> on a routine page; logout and account deletion do not clear those preferences.</p>

    <p>Anonymous daily counters use a 90-calendar-day reporting window. Older counter rows are deleted on the next analytics ingestion, owner report read or maintenance run; if none occurs, they may remain until cleanup runs. These counts are not linked to accounts. Aggregate saved-routine counts come from existing library state, which retains its normal account-data lifetime.</p>

    <h2 style={{ marginTop: 24 }}>Your choices</h2>
    <ul style={{ paddingLeft: 20, marginTop: 8 }}>
      <li>Change email, download your data (JSON), remove existing newsletter interest, or delete your account in <Link href="/account" style={{ color: "#0d7a6f", fontWeight: 600 }}>Account</Link>.</li>
      <li>Or email <a href="mailto:support@copyroutines.com" style={{ color: "#0d7a6f", fontWeight: 600 }}>support@copyroutines.com</a> to access, correct, or delete what we hold.</li>
    </ul>

    <h2 style={{ marginTop: 24 }}>Children under 13</h2>
    <p>CopyRoutines is for adults and is not directed at children under 13. We do not knowingly collect personal information from children under 13. If you believe a child under 13 created an account, email us and we will delete it. (See the FTC&apos;s COPPA guidance.)</p>

    <h2 style={{ marginTop: 24 }}>Security</h2>
    <p>We use HTTPS, httpOnly session cookies, and hashed login and account-confirmation tokens. No method is perfect; protect your email inbox, since login links go there.</p>

    <h2 style={{ marginTop: 24 }}>Changes</h2>
    <p>We may update this policy. The &quot;Last updated&quot; date above will change when we do.</p>
  </main>);
}


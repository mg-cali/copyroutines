import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const OK: Record<string, string> = {
  email_sent: "Check your new email for a confirmation link. Your saved library stays with this account.",
  email_changed: "Email updated. Your saved library stayed with you.",
  prefs: "Email preferences saved.",
  opted_out: "Existing newsletter interest was removed from your account and signup list.",
  delete_sent: "Check your email for a confirmation link to finish deleting your account.",
};

const ERR: Record<string, string> = {
  email: "Enter a valid email address.",
  same: "That is already your current email.",
  taken: "That email is already used by another account.",
  expired: "That link expired or was already used. Try again from Account.",
  mail: "We couldn't send the email. Try again in a few minutes, or write to support@copyroutines.com.",
  rate: "Too many requests. Please wait and try again later.",
  prefs: "Couldn't save preferences. Try again.",
  delete_confirm: "Type DELETE in capital letters to confirm.",
  delete: "Couldn't delete the account. Write to support@copyroutines.com.",
};

export default async function Account({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/account");
  const sp = await searchParams;

  const [local, domain] = user.email.split("@");
  const flashOk = sp.ok && OK[sp.ok];
  const flashErr = sp.err && ERR[sp.err];

  return (
    <main className="wrap narrow">
      <div className="box">
        <h2>Account</h2>
        <p>Logged in as <b className="email">{local}<wbr />@{domain}</b></p>
        <p className="muted" style={{ marginTop: 8 }}>
          All routines are free without an account. Manage your email, preferences and data here, and keep your saved routines in <Link href="/library" style={{ color: "#0d7a6f", fontWeight: 600 }}>My Library</Link>.
        </p>
        <p style={{ marginTop: 14 }}><Link className="btn" href="/library">Open My Library</Link></p>
      </div>

      {flashOk && <p className="notice" role="status">{flashOk}</p>}
      {flashErr && <p className="acct-err" role="alert">{flashErr}</p>}

      <div className="box">
        <h2>Change email</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          We&apos;ll send a confirmation link to the new address. Your saved library and any historical purchase records follow this account, not the old email.
        </p>
        <form method="post" action="/api/account/email/request" className="acct-form">
          <label htmlFor="new-email">New email</label>
          <input id="new-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" maxLength={254} />
          <button className="btn" type="submit">Send confirmation</button>
        </form>
      </div>

      <div className="box">
        <h2>Email preferences</h2>
        <p className="muted" style={{ marginBottom: 12 }}>Newsletter signup is paused, and no newsletters are being sent. Login links and account emails still work. Previous choices remain stored until you remove them.</p>
        <form method="post" action="/api/account/prefs" className="acct-form">
          <input type="hidden" name="marketing" value="0" />
          <button className="btn ghost" type="submit">Remove my existing newsletter interest</button>
        </form>
      </div>

      <div className="box">
        <h2>Download my data</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          Get a JSON file of your profile, listed historical purchase fields (if any) and saved routines/setup status. Legacy provider payloads are not included; contact support about those records.
        </p>
        <p><a className="btn ghost" href="/api/account/export">Download JSON</a></p>
      </div>

      <div className="box acct-danger">
        <h2>Delete account</h2>
        <p className="muted" style={{ marginBottom: 12 }}>
          This permanently deletes your login, saved routines and newsletter signup. All published routines remain free to use without an account.
          We keep minimal historical purchase records (pack, date, payment provider sale id) with an anonymized email for accounting, refunds and payment disputes. Legacy provider payloads and license keys are cleared when the account is deleted.
          Saved setup details in this browser remain until you use Clear saved setup details on a routine page. You will be logged out everywhere. Type <b>DELETE</b> below, then confirm via the email we send.
        </p>
        <form method="post" action="/api/account/delete/request" className="acct-form">
          <label htmlFor="delete-confirm">Type DELETE to continue</label>
          <input id="delete-confirm" name="confirm" type="text" required autoComplete="off" placeholder="DELETE" pattern="DELETE" title="Type DELETE in capital letters" />
          <button className="btn danger" type="submit">Email me a delete link</button>
        </form>
      </div>

      <form method="post" action="/api/auth/logout" style={{ margin: "4px 0 40px" }}>
        <button className="btn ghost" type="submit">Log out</button>
      </form>
    </main>
  );
}

import Link from "next/link";
import { devLoginHref } from "@/lib/auth";

export default async function Sent({ searchParams }: { searchParams: Promise<{ email?: string; dev?: string; next?: string }> }) {
  const { email = "", dev, next = "/account" } = await searchParams;
  const devHref = devLoginHref(dev);
  return (<main className="wrap narrow"><div className="box">
    <h2>Check your email</h2>
    <p>We sent a login link to <b className="email">{email.split("@")[0]}<wbr />@{email.split("@")[1]}</b>. It works once and expires in 15 minutes.</p>
    <p className="muted" style={{ marginTop: 10 }}>Not there after a minute? Check your spam or promotions folder for a message from login@copyroutines.com.</p>
    {devHref && <div className="notice">Dev mode (no RESEND_API_KEY): <a id="dev-link" href={devHref} style={{ textDecoration: "underline" }}>open the magic link</a></div>}
    <div className="actions">
      <form method="post" action="/api/auth/request" style={{ flex: "1 1 auto" }}>
        <input type="hidden" name="email" value={email} /><input type="hidden" name="next" value={next} />
        <button className="btn" type="submit" style={{ width: "100%" }}>Resend link</button>
      </form>
      <Link className="btn ghost" href={`/login?next=${encodeURIComponent(next)}`}>Use a different email</Link>
    </div>
  </div></main>);
}

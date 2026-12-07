export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; email?: string }> }) {
  const { next, error, email } = await searchParams;
  return (<main className="wrap narrow"><div className="box">
    <h2>Your free CopyRoutines account</h2>
    <p style={{ color: "#5a6f82" }}>All routines are free, with no account needed. Create a free account or log in to save routines and setup status in My Library. If this is your first visit, the email link creates your account. We&apos;ll send you a one-time login link. No password.</p>
    {error && <p style={{ color: "#b3261e", marginTop: 10 }}>{error === "rate" ? "Too many sign-in links requested. Please wait a bit (up to an hour) and try again, or use the most recent link we already emailed you." : error === "soon" ? "Login is coming soon. We're finishing email delivery, so please check back shortly." : error === "expired" ? "That link expired or was already used. Request a new one." : "Please enter a valid email."}</p>}
    <form className="form" method="post" action="/api/auth/request">
      <input type="email" name="email" aria-label="Email address" required placeholder="you@example.com" defaultValue={email || ""} autoComplete="email" />
      <input type="hidden" name="next" value={next || "/library"} />
      <button className="btn" type="submit">Send link</button>
    </form></div></main>);
}


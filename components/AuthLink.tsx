"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Shared in-flight request so the desktop and mobile menus don't double-fetch;
// cleared after it settles so every navigation/focus re-checks the session.
let inflight: Promise<boolean> | null = null;
const checkSession = () => (inflight ??= fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
  .then((r) => (r.ok ? r.json() : { loggedIn: false }))
  .then((d: { loggedIn?: boolean }) => !!d.loggedIn)
  .catch(() => false)
  .finally(() => { setTimeout(() => { inflight = null; }, 0); }));

/** Initial label comes from the server (session cookie present), rendered in the first HTML; re-checks quietly. */
export function AuthLink({ initial }: { initial: boolean }) {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState<boolean>(initial);
  useEffect(() => {
    let live = true;
    const run = () => checkSession().then((v) => { if (live) setLoggedIn(v); });
    run();
    const onVis = () => { if (document.visibilityState === "visible") run(); };
    window.addEventListener("focus", run);
    document.addEventListener("visibilitychange", onVis);
    return () => { live = false; window.removeEventListener("focus", run); document.removeEventListener("visibilitychange", onVis); };
  }, [pathname]);
  return loggedIn
    ? <Link className="authl" href="/library">My Library</Link>
    : <Link className="authl" href="/login">Log in</Link>;
}

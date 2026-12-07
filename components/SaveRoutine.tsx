"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function SaveRoutine({ slug }: { slug: string }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let live = true;
    setState("loading"); setMessage("");
    fetch(`/api/library/state?slug=${encodeURIComponent(slug)}`, { credentials: "same-origin", cache: "no-store" })
      .then(async response => {
        if (!live) return;
        if (response.status === 401) { setState("anonymous"); return; }
        if (!response.ok) throw new Error("load");
        const data = await response.json();
        if (typeof data?.pinned !== "boolean") throw new Error("response");
        if (live) { setSaved(data.pinned); setState("ready"); }
      })
      .catch(() => { if (live) setState("error"); });
    return () => { live = false; };
  }, [slug, retry]);
  const login = `/login?next=${encodeURIComponent(`/routines/${slug}#save-routine`)}`;
  const toggle = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/library/state", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ slug, pinned: !saved }) });
      if (response.status === 401) { setState("anonymous"); setMessage("Log in again to save changes."); router.refresh(); return; }
      if (!response.ok) throw new Error("save");
      const data = await response.json();
      if (typeof data.pinned !== "boolean") throw new Error("response");
      setSaved(data.pinned); setMessage(data.pinned ? "Saved to My Library." : "Removed from My Library. Your setup status is kept.");
      router.refresh();
    } catch {
      setMessage("Couldn't confirm the update. Checking your saved status…");
      try {
        const response = await fetch(`/api/library/state?slug=${encodeURIComponent(slug)}`, { credentials: "same-origin", cache: "no-store" });
        if (response.status === 401) { setState("anonymous"); setMessage("Couldn't confirm the update. Log in again to check your saved routines."); return; }
        if (!response.ok) throw new Error("read");
        const data = await response.json();
        if (typeof data?.pinned !== "boolean") throw new Error("response");
        setSaved(data.pinned); setState("ready");
        setMessage("Couldn't confirm the update. Latest saved status is shown above.");
      } catch {
        setState("error"); setMessage("Couldn't confirm the update or check your saved status. Try again before making another change.");
      } finally { router.refresh(); }
    }
    finally { setBusy(false); }
  };
  return <div className="save-routine" id="save-routine">
    {state === "loading" ? <button className="btn ghost" disabled>Checking saved routine…</button>
      : state === "anonymous" ? <><Link className="btn ghost" href={login}>Save with a free account</Link><p className="muted">Create a free account or log in to keep routines across devices. Browsing and copying stay free without an account.</p></>
      : state === "error" ? <><p className="muted">We couldn&apos;t check your saved routines.</p><button className="btn ghost" onClick={() => setRetry(n => n + 1)}>Try again</button></>
      : <><button className="btn ghost" type="button" disabled={busy} aria-pressed={saved} onClick={toggle}>{busy ? "Saving…" : saved ? "Remove from My Library" : "Save to My Library"}</button><Link className="saved-library-link" href="/library">Open My Library</Link></>}
    <p className="muted" role="status" aria-live="polite">{message}</p>
  </div>;
}

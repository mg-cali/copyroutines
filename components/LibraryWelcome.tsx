import Link from "next/link";

export function LibraryWelcome({ mode }: { mode: "signed-out" | "empty" | "unavailable" }) {
  return <main className="wrap narrow library-welcome">
    <div className="crumb"><Link href="/">Home</Link> &gt; My Library</div>
    <div className="rhead"><h1>My Library</h1><p>Your own collection of free AI routines.</p></div>
    <div className="box">
      <h2>{mode === "signed-out" ? "Keep the routines you want to try" : mode === "empty" ? "Save your first routine" : "Your saved routines couldn’t be loaded"}</h2>
      {mode === "signed-out" ? <><p>Create a free account or log in with an email link to save routines across devices. No password needed.</p><p>All routines are free to browse, customize and copy without an account.</p><div className="actions"><Link className="btn" href="/login?next=/library">Create a free account or log in</Link><Link className="btn ghost" href="/routines">Browse routines</Link></div></>
        : mode === "empty" ? <><p>Browse the free routines, open one you like, and choose “Save to My Library”. Your saved routines will appear here.</p><p className="muted">Existing setup status is kept separately, so removing a saved routine won’t erase it.</p><div className="actions"><Link className="btn" href="/routines">Find a routine to save</Link><Link className="btn ghost" href="/account">Your free account</Link></div></>
        : <><p>Your saved routines haven’t been removed. Please try loading them again.</p><div className="actions"><Link className="btn" href="/library">Try again</Link><Link className="btn ghost" href="/routines">Browse routines</Link></div></>}
    </div>
  </main>;
}

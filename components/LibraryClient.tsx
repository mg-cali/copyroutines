"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { QuickSetupDrawer } from "@/components/QuickSetupDrawer";
import type { LibraryItem } from "@/lib/library";

type Props = {
  items: LibraryItem[];
  view: "list" | "pack";
  total: number;
  page: number;
  pages: number;
  baseQuery: string;
};

async function patchState(slug: string, body: { pinned?: boolean; setupStatus?: string }) {
  const uncertain = "Couldn't confirm the update. Reloading your library.";
  let res: Response;
  try {
    res = await fetch("/api/library/state", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ slug, ...body }) });
  } catch { throw new Error(uncertain); }
  if (!res.ok) throw new Error(res.status === 401 ? "Your session expired. Log in again to update your library." : uncertain);
  try {
    const data = await res.json();
    if (typeof data?.pinned !== "boolean" || !["set_up", "not_started"].includes(data?.setupStatus)) throw new Error("response");
    return data as { pinned: boolean; setupStatus: "set_up" | "not_started" };
  } catch { throw new Error(uncertain); }
}

function Row({
  item,
  onChange,
  onQuickSetup,
  onReload,
}: {
  item: LibraryItem;
  onChange: (slug: string, next: Partial<LibraryItem>) => void;
  onQuickSetup: (slug: string) => void;
  onReload: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const togglePin = async () => {
    setBusy(true); setError("");
    try {
      const r = await patchState(item.slug, { pinned: !item.pinned });
      onChange(item.slug, { pinned: r.pinned });
    } catch (error) { const message = (error as Error).message; setError(message); onReload(message); }
    setBusy(false);
  };
  const toggleSetup = async () => {
    setBusy(true); setError("");
    try {
      const next = item.setupStatus === "set_up" ? "not_started" : "set_up";
      const r = await patchState(item.slug, { setupStatus: next });
      onChange(item.slug, { setupStatus: r.setupStatus as LibraryItem["setupStatus"] });
    } catch (error) { const message = (error as Error).message; setError(message); onReload(message); }
    setBusy(false);
  };
  return (
    <li className={`librow${item.pinned ? " pinned" : ""}${item.setupStatus === "set_up" ? " done" : ""}`}>
      <div className="libmain">

        <div className="libmeta">
          <Link href={`/routines/${item.slug}`} className="libtitle"><b>{item.title}</b></Link>
          <small>{item.packName} · {item.schedule}{item.access === "free" ? " · Free" : ""}{item.apps.length ? ` · ${item.apps.join(", ")}` : ""}</small>
        </div>
        <span className={`libstatus${item.setupStatus === "set_up" ? " ok" : ""}`}>{item.setupStatus === "set_up" ? "Set up" : "Not set up"}</span>
      </div>
      <div className="libactions">
        <Link className="btn ghost" href={`/routines/${item.slug}`}>Open</Link>
        <button type="button" className="btn ghost" aria-label={`Remove ${item.title} from My Library`} disabled={busy} onClick={togglePin}>Remove</button>
        {item.canQuickSetup ? (
          <button type="button" className="btn" onClick={() => onQuickSetup(item.slug)}>Quick setup</button>
        ) : null}
        <button type="button" className="btn ghost" disabled={busy} onClick={toggleSetup}>
          {item.setupStatus === "set_up" ? "Mark not set up" : "Mark set up"}
        </button>
      </div>
      {error && <p className="library-error" role="alert">{error} {error.startsWith("Your session expired") && <Link href="/login?next=/library">Log in</Link>}</p>}
    </li>
  );
}

function Pager({ page, pages, total, pageHref }: { page: number; pages: number; total: number; pageHref: (p: number) => string }) {
  if (pages <= 1) return <p className="muted libpager">{total} routine{total === 1 ? "" : "s"}</p>;
  return (
    <nav className="libpager" aria-label="Pages">
      <span className="muted">{total} routines · page {page} of {pages}</span>
      <span className="libpagebtns">
        {page > 1 ? <Link className="btn ghost" href={pageHref(page - 1)}>Previous</Link> : null}
        {page < pages ? <Link className="btn ghost" href={pageHref(page + 1)}>Next</Link> : null}
      </span>
    </nav>
  );
}

export function LibraryList({ items, view, total, page, pages, baseQuery }: Props) {
  const [rows, setRows] = useState(items);
  const [notice, setNotice] = useState("");
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const router = useRouter();
  const [, start] = useTransition();

  useEffect(() => { setRows(items); }, [items]);

  const onChange = (slug: string, next: Partial<LibraryItem>) => {
    if (next.pinned === false) setNotice("Routine removed from My Library. Its setup status is kept.");
    setRows((prev) => prev.map((r) => (r.slug === slug ? { ...r, ...next } : r)).filter(r => r.pinned));
    start(() => router.refresh());
  };

  const onReload = (message: string) => { setNotice(message); start(() => router.refresh()); };

  const pageHref = (p: number) => {
    const u = new URLSearchParams(baseQuery);
    if (p > 1) u.set("page", String(p)); else u.delete("page");
    const s = u.toString();
    return s ? `/library?${s}` : "/library";
  };

  const openItem = openSlug ? rows.find((r) => r.slug === openSlug) : null;

  if (!rows.length) {
    return (
      <div className="box empty-state">
        <p className="muted" role="status" aria-live="polite">{notice}</p>
        <p><b>No saved routines match.</b></p>
        <p className="muted" style={{ margin: "8px 0 14px" }}>Clear search or filters, or browse topics for more routines.</p>
        <div className="empty-actions">
          <Link className="btn" href="/library">Show all saved routines</Link>
          <Link className="btn ghost" href="/routines">Browse routines</Link>
        </div>
      </div>
    );
  }

  const list = view === "pack" ? (
    <div className="liblist">
      {(() => {
        const groups = new Map<string, LibraryItem[]>();
        for (const it of rows) {
          const g = groups.get(it.packName) ?? [];
          g.push(it);
          groups.set(it.packName, g);
        }
        return (
          <>
            {[...groups.entries()].map(([name, group]) => (
              <details className="libpack" key={name} open>
                <summary>{name} <span>{group.length}</span></summary>
                <ul>{group.map((it) => <Row key={it.slug} item={it} onChange={onChange} onQuickSetup={setOpenSlug} onReload={onReload} />)}</ul>
              </details>
            ))}
            <Pager page={page} pages={pages} total={total} pageHref={pageHref} />
          </>
        );
      })()}
    </div>
  ) : (
    <div className="liblist">
      <ul>{rows.map((it) => <Row key={it.slug} item={it} onChange={onChange} onQuickSetup={setOpenSlug} onReload={onReload} />)}</ul>
      <Pager page={page} pages={pages} total={total} pageHref={pageHref} />
    </div>
  );

  return (
    <>
      <p className="muted" role="status" aria-live="polite">{notice}</p>
      {list}
      {openItem ? (
        <QuickSetupDrawer
          slug={openItem.slug}
          setupStatus={openItem.setupStatus}
          onClose={() => setOpenSlug(null)}
          onMarked={(setupStatus) => onChange(openItem.slug, { setupStatus })}
        />
      ) : null}
    </>
  );
}

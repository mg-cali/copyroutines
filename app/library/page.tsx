import { categoryName } from "@/lib/discovery";
import Link from "next/link";
import type { Metadata } from "next";
import { LibraryWelcome } from "@/components/LibraryWelcome";
import { LibraryList } from "@/components/LibraryClient";
import { getCurrentUser } from "@/lib/auth";
import { getPacks } from "@/lib/content";
import {
  buildLibraryItems,
  continueSetupSlugs,
  savedLibraryRoutines,
  loadLibraryStates,
  type LibraryFilters,
} from "@/lib/library";
import { TAG_GROUPS, tagFromSlug, tagSlug } from "@/lib/tags";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "My Library",
  robots: { index: false, follow: false },
};

type SP = Promise<{
  q?: string; pack?: string; tag?: string; app?: string; status?: string;
  hide?: string; sort?: string; view?: string; page?: string;
}>;

const APPS = ["Email", "Calendar", "Web"] as const;

export default async function LibraryPage({ searchParams }: { searchParams: SP }) {
  const user = await getCurrentUser();
  if (!user) return <LibraryWelcome mode="signed-out" />;

  const sp = await searchParams;
  const states = await loadLibraryStates(user.id).catch(() => null);
  if (!states) return <LibraryWelcome mode="unavailable" />;
  const allRoutines = savedLibraryRoutines(states);
  if (!allRoutines.length) return <LibraryWelcome mode="empty" />;
  const packs = getPacks();

  const tag = sp.tag ? tagFromSlug(sp.tag) : undefined;
  const app = APPS.find((a) => a.toLowerCase() === (sp.app ?? "").toLowerCase());
  const status = sp.status === "not_started" || sp.status === "set_up" || sp.status === "pinned" ? sp.status : undefined;
  const sort = sp.sort === "title" || sp.sort === "pack" || sp.sort === "status" ? sp.sort : "status";
  const view = sp.view === "pack" ? "pack" : "list";
  const hideSetup = sp.hide === "1";
  const pack = sp.pack && packs.some((p) => p.slug === sp.pack) ? sp.pack : undefined;
  const page = Math.max(1, parseInt(sp.page ?? "1", 10) || 1);
  const q = (sp.q ?? "").trim().slice(0, 100);

  const filters: LibraryFilters = { q, pack, tag, app, status, hideSetup, sort, view, page };
  const { items, total, notSetUp, page: curPage, pages } = await buildLibraryItems(states, filters);
  const continueList = continueSetupSlugs(states, 5);

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (pack) params.set("pack", pack);
  if (tag) params.set("tag", tagSlug(tag));
  if (app) params.set("app", app);
  if (status) params.set("status", status);
  if (hideSetup) params.set("hide", "1");
  if (sort !== "status") params.set("sort", sort);
  if (view === "pack") params.set("view", "pack");
  const baseQuery = params.toString();

  const href = (patch: Record<string, string | null | undefined>) => {
    const u = new URLSearchParams(baseQuery);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === undefined || v === "") u.delete(k);
      else u.set(k, v);
    }
    u.delete("page");
    const s = u.toString();
    return s ? `/library?${s}` : "/library";
  };

  const setUp = allRoutines.length - notSetUp;

  return (
    <main className="wrap libpage">
      <div className="crumb"><Link href="/">Home</Link> › My Library · <Link href="/account">Account</Link></div>
      <div className="rhead">
        <h1>My Library</h1>
        <p>{allRoutines.length} saved routine{allRoutines.length === 1 ? "" : "s"} · {notSetUp} not set up · {setUp} set up. Your free account keeps this collection across devices.</p>
        <p><Link className="btn ghost" href="/routines">Find more routines to save</Link></p>
      </div>

      {continueList.length > 0 && (
        <div className="box libcontinue">
          <h2>Continue setup</h2>
          <ul className="libcontinuelist">
            {continueList.map((c) => (
              <li key={c.slug}><Link href={`/routines/${c.slug}`}>{c.title}</Link></li>
            ))}
          </ul>
          {notSetUp > continueList.length ? <p className="muted"><Link href={href({ status: "not_started" })}>See all {notSetUp} not set up</Link></p> : null}
        </div>
      )}

      <form className="rsearch" action="/library" method="get">
        {pack && <input type="hidden" name="pack" value={pack} />}
        {tag && <input type="hidden" name="tag" value={tagSlug(tag)} />}
        {app && <input type="hidden" name="app" value={app} />}
        {status && <input type="hidden" name="status" value={status} />}
        {hideSetup && <input type="hidden" name="hide" value="1" />}
        {sort !== "status" && <input type="hidden" name="sort" value={sort} />}
        {view === "pack" && <input type="hidden" name="view" value="pack" />}
        <input type="search" name="q" key={q} defaultValue={q} placeholder="Search your routines…" aria-label="Search library" />
        <button className="btn" type="submit">Search</button>
      </form>

      <div className="libtoolbar">
        <nav className="fchips" aria-label="Status">
          <Link href={href({ status: null })} className={!status ? "on" : ""}>All saved <span>{allRoutines.length}</span></Link>
          <Link href={href({ status: "not_started" })} className={status === "not_started" ? "on" : ""}>Not set up <span>{notSetUp}</span></Link>
          <Link href={href({ status: "set_up" })} className={status === "set_up" ? "on" : ""}>Set up <span>{setUp}</span></Link>
        </nav>
        <div className="libtoggles">
          <Link className={`libtoggle${hideSetup ? " on" : ""}`} href={href({ hide: hideSetup ? null : "1" })}>Hide set up</Link>
          <Link className={`libtoggle${view === "list" ? " on" : ""}`} href={href({ view: null })}>List</Link>
          <Link className={`libtoggle${view === "pack" ? " on" : ""}`} href={href({ view: "pack" })}>By topic</Link>
        </div>
      </div>

      <details className="catalog-filters"><summary>Filter saved routines{[pack ? categoryName(packs.find(p => p.slug === pack)!) : "", tag, app].filter(Boolean).length ? ` · ${[pack ? categoryName(packs.find(p => p.slug === pack)!) : "", tag, app].filter(Boolean).join(", ")}` : ""}</summary>
      <nav className="fchips" aria-label="Topic filter">
        <Link href={href({ pack: null })} className={!pack ? "on" : ""}>Any topic</Link>
        {packs.filter((p) => !p.includes?.length).map((p) => {
          const n = allRoutines.filter((r) => r.pack === p.slug).length;
          if (!n) return null;
          return <Link key={p.slug} href={href({ pack: p.slug })} className={pack === p.slug ? "on" : ""}>{categoryName(p)} <span>{n}</span></Link>;
        })}
      </nav>

      <div className="tagfilters" aria-label="App and tag filters">
        <div className="tgroup"><span className="tglabel">Uses</span>
          {APPS.map((a) => (
            <Link key={a} href={href({ app: app === a ? null : a })} className={`rtag${app === a ? " on" : ""}`}>{a}</Link>
          ))}
        </div>
        {Object.entries(TAG_GROUPS).filter(([g]) => g === "Helps with" || g === "Runs").map(([g, ts]) => (
          <div key={g} className="tgroup"><span className="tglabel">{g}</span>
            {ts.map((t) => (
              <Link key={t} href={href({ tag: tag === t ? null : tagSlug(t) })} className={`rtag${tag === t ? " on" : ""}`} aria-current={tag === t ? "true" : undefined}>{t}</Link>
            ))}
          </div>
        ))}
      </div>

      </details>
      {(q || pack || tag || app || status || hideSetup) && <p className="filter-reset"><Link className="btn ghost" href="/library">Clear all filters &amp; search</Link></p>}
      <div className="libsort muted">
        Sort:{" "}
        {([["status", "Not set up first"], ["title", "A–Z"], ["pack", "Topic"]] as const).map(([k, label]) => (
          <Link key={k} href={href({ sort: k === "status" ? null : k })} className={sort === k ? "on" : ""}>{label}</Link>
        ))}
        <span> · Showing {total}</span>
      </div>

      <LibraryList items={items} view={view} total={total} page={curPage} pages={pages} baseQuery={baseQuery} />
    </main>
  );
}


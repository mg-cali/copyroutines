import { NOTHING_TO_CONNECT_PATH, NO_APP_CONNECTIONS_TITLE } from "@/lib/collections";
import { matchesSearch, categoryName, categoryHref } from "@/lib/discovery";
import Link from "next/link";
import type { Metadata } from "next";
import { getPacks, getRoutines, orderFor } from "@/lib/content";
import { RoutineCard } from "@/components/RoutineCard";
import { TAG_GROUPS, tagsFor, tagSlug, tagFromSlug } from "@/lib/tags";

export const metadata: Metadata = {
  title: "Browse routines",
  description: "Every CopyRoutines routine is free. Browse by topic, filter by tag, or search for a task.",
  alternates: { canonical: "/routines" },
};

type SP = Promise<{ pack?: string; category?: string; q?: string; tag?: string }>;

export default async function BrowsePage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const packs = getPacks();
  const leaves = packs.filter((p) => !p.includes?.length);
  const selected = sp.category ?? sp.pack;
  const all = getRoutines().filter((r) => packs.some((p) => p.slug === r.pack));
  const slugsFor = (slug: string) => packs.find((p) => p.slug === slug)?.includes ?? [slug];
  const pack = selected && selected !== "all-access-bundle" && packs.some((p) => p.slug === selected) ? selected : undefined;
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 100);
  const tag = sp.tag ? tagFromSlug(sp.tag) : undefined;
  const filtered = !!(pack || q || tag);
  const scoped = (xs: typeof all) => xs.filter((r) => !pack || slugsFor(pack).includes(r.pack));
  let list = all;
  if (pack) list = list.filter((r) => slugsFor(pack).includes(r.pack));
  if (tag) list = list.filter((r) => tagsFor(r).includes(tag));
  if (q) list = list.filter((r) => matchesSearch(r, q));
  const href = (o: { pack?: string; tag?: string | null }) => {
    const u = new URLSearchParams();
    if (o.pack) u.set("category", o.pack);
    const t = o.tag === undefined ? tag : o.tag ?? undefined;
    if (t) u.set("tag", tagSlug(t));
    if (q) u.set("q", q);
    const s = u.toString();
    return s ? `/routines?${s}` : "/routines";
  };
  const chips = [
    { key: "all", label: "All", n: all.length, href: href({}), on: !pack },
    ...leaves.map((p) => ({ key: p.slug, label: categoryName(p), n: all.filter((r) => r.pack === p.slug).length, href: href({ pack: p.slug }), on: pack === p.slug })),
  ];

  return (<main className="wrap">
    <div className="crumb"><Link href="/">Home</Link> › Browse routines</div>
    <div className="rhead"><h1>Browse routines</h1><p>All {all.length} routines are free, with full instructions ready to copy. Browse by topic or filter for the job you want your assistant to handle.</p></div>
    <p className="section-link"><Link href={NOTHING_TO_CONNECT_PATH}>{NO_APP_CONNECTIONS_TITLE}</Link> — five ideas for an ordinary AI chat.</p>
    <form className="rsearch" action="/routines" method="get">
      {pack && <input type="hidden" name="category" value={pack} />}{tag && <input type="hidden" name="tag" value={tagSlug(tag)} />}
      <input type="search" name="q" key={q} defaultValue={q} placeholder="Search routines…" aria-label="Search routines" />
      <button className="btn" type="submit">Search</button>
    </form>
    {filtered && <p className="filter-reset"><Link className="btn ghost" href="/routines">Clear all filters &amp; search</Link></p>}
    <nav className="fchips wrapchips" aria-label="Filter routines">{chips.map((c) => <Link key={c.key} href={c.href} className={c.on ? "on" : ""} aria-current={c.on ? "true" : undefined}>{c.label} <span>{c.n}</span></Link>)}</nav>
    <details className="catalog-filters">
      <summary>Advanced filters{tag ? ` · Selected: ${tag}` : ""}</summary>
    <div className="tagfilters" aria-label="Filter by tag">{Object.entries(TAG_GROUPS).map(([g, ts]) => <div key={g} className="tgroup"><span className="tglabel">{g}</span>
      {ts.map((t) => { const on = tag === t; const n = scoped(all).filter((r) => tagsFor(r).includes(t)).length;
        return <Link key={t} href={href({ pack, tag: on ? null : t })} className={`rtag${on ? " on" : ""}`} aria-current={on ? "true" : undefined}>{t} <span>{n}</span></Link>; })}</div>)}</div>
    </details>

    {filtered ? (<>
      <p className="muted" style={{ margin: "6px 0 18px" }} data-count={list.length}>{list.length} routine{list.length === 1 ? "" : "s"}{tag ? ` tagged “${tag}”` : ""}{q ? ` matching “${q}”` : ""}</p>
      {list.length ? <div className="cards" style={{ paddingBottom: 48 }}>{list.map((r) => <RoutineCard key={r.slug} r={r} />)}</div>
        : <div className="box empty-state" style={{ marginBottom: 48 }}>
            <p><b>No routines match.</b></p>
            <p className="muted" style={{ margin: "8px 0 14px" }}>Try an everyday word like meal, travel or email. Or clear everything and start again.</p>
            <div className="empty-actions">
              <Link className="btn" href="/routines">Clear all &amp; show routines</Link>
              <Link className="btn ghost" href="/">Browse by goal</Link>
            </div>
          </div>}
    </>) : (<div style={{ paddingBottom: 48 }}>
      {leaves.map((p) => {
        const rs = orderFor(all.filter((r) => r.pack === p.slug), p.order ?? []);
        if (!rs.length) return null;
        return (<section key={p.slug} className="rgroup" aria-labelledby={`g-${p.slug}`}>
          <div className="rghead">
            <div><h2 id={`g-${p.slug}`}><Link href={categoryHref(p)}>{categoryName(p)}</Link></h2>
              <p className="muted">{rs.length} routines · free to use</p></div>
          </div>
          <div className="cards">{rs.map((r) => <RoutineCard key={r.slug} r={r} grouped />)}</div>
        </section>);
      })}
    </div>)}
  </main>);
}


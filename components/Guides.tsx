import { categoryName, categoryHref } from "@/lib/discovery";
import Link from "next/link";
import { getPack, getRoutine, type Pack, type Routine } from "@/lib/content";
import type { Block, Guide, Inline } from "@/lib/guides";
import { formatGuideDate } from "@/lib/guides";
import { RoutineCard } from "@/components/RoutineCard";

function Inlines({ items }: { items: Inline[] }) {
  return items.map((item, i) => {
    if (item.type === "text") return <span key={i}>{item.text}</span>;
    if (item.type === "strong") return <strong key={i}><Inlines items={item.inlines} /></strong>;
    if (item.type === "em") return <em key={i}><Inlines items={item.inlines} /></em>;
    if (item.type === "code") return <code key={i}>{item.text}</code>;
    if (item.type === "link" && item.href.startsWith("/")) return <Link key={i} href={item.href}>{item.text}</Link>;
    if (item.type === "link") return <a key={i} href={item.href} rel="noreferrer">{item.text}</a>;
    return null;
  });
}

function GuideBlock({ block }: { block: Block }) {
  if (block.type === "h2") return <h2><Inlines items={block.inlines} /></h2>;
  if (block.type === "h3") return <h3><Inlines items={block.inlines} /></h3>;
  if (block.type === "p") return <p><Inlines items={block.inlines} /></p>;
  if (block.type === "quote") return <blockquote><Inlines items={block.inlines} /></blockquote>;
  if (block.type === "code") return <pre><code>{block.text}</code></pre>;
  if (block.type === "ul") return <ul>{block.items.map((item, i) => <li key={i}><Inlines items={item} /></li>)}</ul>;
  if (block.type === "ol") return <ol>{block.items.map((item, i) => <li key={i}><Inlines items={item} /></li>)}</ol>;
  if (block.type === "table") return (
    <div className="gtable">
      <table>
        <thead><tr>{block.header.map((cell, i) => <th key={i}><Inlines items={cell} /></th>)}</tr></thead>
        <tbody>{block.rows.map((row, r) => <tr key={r}>{row.map((cell, c) => <td key={c}><Inlines items={cell} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
  return null;
}

export function GuideBody({ blocks }: { blocks: Block[] }) {
  return <div className="gbody"><p className="notice">Check current features in your assistant before following a guide. Scheduling, web access and connections vary by provider, plan and region. Suggested timings are examples.</p>{blocks.map((block, i) => <GuideBlock key={i} block={block} />)}</div>;
}

export function GuideCard({ guide, prerequisite }: { guide: Guide; prerequisite?: string }) {
  return (
    <Link className="card gcard" href={`/guides/${guide.slug}`}>
      <div className="ctop">
        <span className="tag">{prerequisite ?? "Guide"}</span>
        {guide.draft && <span className="todo">Draft</span>}
      </div>
      <h3 className="clamp2">{guide.title}</h3>
      <p className="clamp3">{guide.description}</p>
      <div className="meta"><span>{formatGuideDate(guide.updated)}</span><span className="ok">Read the guide</span></div>
    </Link>
  );
}

function packLine(pack: Pack) {
  return pack.bullets.find((b) => !/\$\d/.test(b)) ?? "Explore related routines for your assistant.";
}

export function RelatedGuides({ routines, packs }: { routines: string[]; packs: string[] }) {
  const foundRoutines = routines.map((slug) => getRoutine(slug)).filter((r): r is Routine => !!r);
  const foundPacks = packs.map((slug) => getPack(slug)).filter((p): p is Pack => !!p);
  if (!foundRoutines.length && !foundPacks.length) return null;
  return (
    <section className="related" aria-labelledby="related-h">
      <h2 id="related-h">{foundRoutines.length === 1 && !foundPacks.length ? "Try this routine" : "Related routines"}</h2>
      <div className="cards">
        {foundRoutines.map((r) => <RoutineCard key={r.slug} r={r} />)}
        {foundPacks.map((pack) => (
          <Link className="card gcard" href={categoryHref(pack)} key={pack.slug}>
            <div className="ctop"><span className="tag">Explore a topic</span></div>
            <h3 className="clamp2">{pack.slug === "all-access-bundle" ? "All routines" : categoryName(pack)}</h3>
            <p className="clamp3">{pack.includes ? "Browse free routines for this topic." : packLine(pack)}</p>
            <div className="meta"><span className="ok">See the routines</span></div>
          </Link>
        ))}
      </div>
    </section>
  );
}

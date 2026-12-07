import Link from "next/link";
import { NOTHING_TO_CONNECT_PATH, NO_APP_CONNECTIONS_TITLE } from "@/lib/collections";
import { getRoutines } from "@/lib/content";
import { dailyPicks, GOALS, FEATURED_ROUTINE_SLUGS } from "@/lib/discovery";
import { EXAMPLES } from "@/lib/examples";
import { RoutineCard } from "@/components/RoutineCard";
import { GuideCard } from "@/components/Guides";
import { getGuides } from "@/lib/guides";
import { selectHomepageGuides } from "@/lib/homeGuides";

export const revalidate = 3600;

export default function Home() {
  const routines = getRoutines();
  const starters = FEATURED_ROUTINE_SLUGS.map(s => routines.find(r=>r.slug===s)!).filter(Boolean);
  const picks = dailyPicks(routines, Math.floor(Date.now()/86400000));
  const guides = selectHomepageGuides(getGuides("production"));
  return <main>
    <div className="hero discovery-hero"><div className="wrap">
      <p className="eyebrow">A little inspiration. A useful next step.</p>
      <h1>Discover useful things<br className="desk-only" /> to do with <em>AI.</em></h1>
      <p>Plan dinner. Catch up on your inbox. Learn something new.<br />Find a routine, make it yours, and copy it into your own AI assistant.</p>
      <div className="facts">{routines.length} free routines · No signup needed</div>
      <form className="rsearch" action="/routines"><input type="search" name="q" placeholder="What would you like help with? Try meal planning" aria-label="Search routines"/><button className="btn">Find a routine</button></form>
      <nav className="goal-nav" aria-label="Browse by goal">{GOALS.map(([label,category])=><Link key={category} href={`/routines?category=${category}`}>{label} <span aria-hidden="true">↗</span></Link>)}<Link href="/routines">Explore all →</Link></nav>
    </div></div>
    <section className="starter-section"><div className="wrap"><span className="eyebrow">Start with one small win</span><h2>See what you could get</h2><p className="sub">Illustrative results to help you choose a routine.</p>
      <div className="starter-grid">{starters.map(r=><Link className="starter-card" key={r.slug} href={`/routines/${r.slug}`}><h3>{r.title}</h3><p>{r.summary}</p><div className="starter-preview"><small>ILLUSTRATIVE RESULT</small><pre>{EXAMPLES[r.slug].output}</pre></div><span className="starter-action">Make this yours →</span></Link>)}</div>
    </div></section>
    <section><div className="wrap"><span className="eyebrow">A mix of possibilities</span><h2>Today&apos;s discoveries</h2><p className="sub">A rotating mix across topics. Some picks may carry over to the next day.</p><div className="cards">{picks.map(r=><RoutineCard key={r.slug} r={r}/>)}</div><p className="section-link"><Link className="btn ghost" href="/routines">Explore all {routines.length} routines →</Link></p></div></section>
    <section id="how"><div className="wrap"><span className="eyebrow">From idea to useful habit</span><h2>How it works</h2><div className="steps">
      <div className="step"><div className="n">1</div><h3>Find a useful job</h3><p>Search for what you want help with. Check the example and what the routine needs. <Link href={NOTHING_TO_CONNECT_PATH}>{NO_APP_CONNECTIONS_TITLE}</Link>.</p></div>
      <div className="step"><div className="n">2</div><h3>Make it yours</h3><p>Choose your details and optional parts. Copy the setup request or the full instructions.</p></div>
      <div className="step"><div className="n">3</div><h3>Try it in your assistant</h3><p>Review one result before relying on it. Scheduling, browsing and connections depend on your assistant and plan.</p></div>
    </div></div></section>
    <section><div className="wrap"><span className="eyebrow">What&apos;s changed</span><h2>A clearer way to get started</h2><div className="update-note"><b>Discovery &amp; setup refresh · October 2026</b><p>Search now connects everyday words such as “meal” and “dinner”. Selected routines include illustrative results. Customized setup carries your selected services and optional details.</p><p>Check each routine’s requirements and limitations, then review the result in your own assistant.</p></div></div></section>
    <section><div className="wrap"><h2>A little guidance</h2><p className="sub">Understand your assistant&apos;s features before setting up a routine.</p><div className="cards">{guides.map(g=><GuideCard key={g.slug} guide={g}/>)}</div></div></section>
  </main>;
}

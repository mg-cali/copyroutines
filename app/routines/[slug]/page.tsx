import { socialMetadata } from "@/lib/socialMetadata";
import { routineLimitations, routineNotes } from "@/lib/routinePresentation";
import { ReportRoutineProblem } from "@/components/ReportRoutineProblem";
import { feedbackConfigured } from "@/lib/feedback";
import { EXAMPLES } from "@/lib/examples";
import { categoryName, categoryHref, relatedRoutines } from "@/lib/discovery";
import { RoutineCard } from "@/components/RoutineCard";
import { SaveRoutine } from "@/components/SaveRoutine";
import Link from "next/link";
import { tagsFor, tagSlug } from "@/lib/tags";
import { notFound } from "next/navigation";
import { getPack, getPreviewPack, getRoutine, getRoutines } from "@/lib/content";
import { Workbench } from "@/components/Workbench";
import { parseSchedule } from "@/lib/customize";
import { needsFor } from "@/lib/compat";
import { WorksWith } from "@/components/Compat";
import { RoutineFaq, faqJsonLd, routineFaq } from "@/components/RoutineFaq";
import type { Metadata } from "next";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = getRoutine(slug);
  if (!r) return { title: "Routine not found" };
  const title = `${r.title}: AI assistant routine`;
  const description = `${r.summary} Copy-paste routine for your AI assistant. Suggested timing: ${r.schedule.toLowerCase()}.`.slice(0, 300);
  return { ...socialMetadata(title, description), title, description, alternates: { canonical: `/routines/${r.slug}` },
    openGraph: { ...socialMetadata(title, description).openGraph, type: "article", url: `/routines/${r.slug}`, title, description } };
}

export const dynamic = "force-dynamic";

export default async function RoutinePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = getRoutine(slug);
  if (!r) notFound();
  const pack = getPack(r.pack);
  const preview = pack ? undefined : getPreviewPack(r.pack);
  const needs = needsFor(r.slug);
  const mail = !!(needs.email || needs.calendar);
  const calendar = !!needs.calendar;
  const faq = routineFaq(r);
  const notes = routineNotes(r);

  return (<main className="wrap">
    <div className="crumb"><Link href="/">Home</Link> › {pack ? <Link href={categoryHref(pack)}>{categoryName(pack)}</Link> : preview?.name} › {r.title}</div>
    <div className="rhead"><div className="tag">{pack ? categoryName(pack) : preview?.name}</div><h1>{r.title}</h1><p>{r.summary}</p>

      <div className="rtags" aria-label="Tags">{tagsFor(r).map((t) => <Link key={t} className="rtag" href={`/routines?tag=${tagSlug(t)}`}>{t}</Link>)}</div></div>
    <SaveRoutine slug={r.slug} />
    <ReportRoutineProblem slug={r.slug} title={r.title} available={feedbackConfigured()} />
    <div className="grid2"><div>
      {EXAMPLES[slug] && <div className="box example-output"><span className="tag">Illustrative example</span><h2>What the result could look like</h2><p className="muted">{EXAMPLES[slug].input}</p><pre>{EXAMPLES[slug].output}</pre></div>}
      <div className="box"><h2>Who it&apos;s for</h2><ul>{r.whoFor.map((w) => <li key={w}>{w}</li>)}</ul></div>
      <WorksWith needs={needs} />
      <>
        {notes.length > 0 && <div className="box"><h2>Before you start</h2><ul>{notes.map(note => <li key={note}>{note}</li>)}</ul></div>}
        <Workbench slug={r.slug} prompt={r.prompt} schedule={r.schedule} sched={parseSchedule(r.schedule)} name={r.name ?? r.title} connect={r.connect ?? ""} mail={mail} calendar={calendar} email={!!needs.email} needs={needs} optionals={r.optionals ?? []} free={true} setupUrl={null} />
        <div className="box"><h2>Limitations</h2><ul>{routineLimitations(r).map((l) => <li key={l}>{l}</li>)}</ul></div>
      </>
      <RoutineFaq items={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd(faq)).replace(/</g, "\\u003c") }} />
    </div>
    <aside className="side"><div className="box"><h2>Try another routine</h2><p style={{ color: "#5a6f82", fontSize: 14.5 }}>Explore another useful job for your assistant.</p>
      <div className="related-list">{relatedRoutines(r, getRoutines()).map(item => <RoutineCard key={item.slug} r={item} />)}</div>
      {preview && <span className="btn ghost" style={{ display: "block", textAlign: "center", cursor: "default" }} aria-disabled="true">Coming soon</span>}
    </div></aside></div>
  </main>);
}

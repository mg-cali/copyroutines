import { socialMetadata } from "@/lib/socialMetadata";
import Link from "next/link";
import type { Metadata } from "next";
import { GuideCard } from "@/components/Guides";
import { getGuides } from "@/lib/guides";
import { groupGuides, GUIDE_PREREQUISITES } from "@/lib/guideHub";

const description = "Practical ways to get a useful answer from AI: what to provide, what to check, and what to change when the first result misses.";

export const metadata: Metadata = {
  title: "Guides", description,
  alternates: { canonical: "/guides" },
  ...socialMetadata("Guides", description),
  openGraph: { ...socialMetadata("Guides", description).openGraph, url: "/guides", title: "Guides", description },
};

export default function GuidesPage() {
  const { sections, other } = groupGuides(getGuides());
  return (
    <main className="wrap guide-hub">
      <div className="crumb"><Link href="/">Home</Link> &gt; Guides</div>
      <div className="rhead">
        <h1>Make AI useful for something real</h1>
        <p>{description}</p>
      </div>
      <nav className="guide-jumps" aria-label="Guide sections">
        {sections.filter(section => section.guides.length).map(section => <a key={section.id} href={`#${section.id}`}>{section.title}</a>)}
      </nav>
      {sections.filter(section => section.guides.length).map(section => (
        <section className="guide-section" key={section.id} aria-labelledby={section.id}>
          <h2 id={section.id}>{section.title}</h2>
          <p className="muted">{section.description}</p>
          <div className="cards">
            {section.guides.map(guide => <GuideCard key={guide.slug} guide={guide} prerequisite={GUIDE_PREREQUISITES[guide.slug]} />)}
          </div>
        </section>
      ))}
      {other.length > 0 && <section className="guide-section" aria-labelledby="more-guides"><h2 id="more-guides">More guides</h2><div className="cards">{other.map(guide => <GuideCard key={guide.slug} guide={guide} />)}</div></section>}
    </main>
  );
}

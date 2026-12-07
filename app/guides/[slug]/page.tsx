import { socialMetadata } from "@/lib/socialMetadata";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideBody, RelatedGuides } from "@/components/Guides";
import { articleJsonLd, formatGuideDate, getGuide, guideStaticParams, jsonLdScript } from "@/lib/guides";

/** Pre-render every published guide. Drafts are left out of this list. */
export function generateStaticParams() {
  return guideStaticParams();
}

/** Unknown and draft slugs 404. On-demand rendering would hit the session cookie and 500. */
export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) return { title: "Guide not found" };
  const title = guide.title;
  const description = guide.description;
  return {
    ...socialMetadata(title, description),
    title,
    description,
    alternates: { canonical: `/guides/${guide.slug}` },
    openGraph: {
      ...socialMetadata(title, description).openGraph,
      type: "article",
      url: `/guides/${guide.slug}`,
      title,
      description,
      modifiedTime: `${guide.updated}T00:00:00.000Z`,
    },
    ...(guide.draft ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  return (
    <main className="wrap">
      <div className="crumb"><Link href="/">Home</Link> › <Link href="/guides">Guides</Link> › {guide.title}</div>
      <article className="guide">
        <div className="rhead">
          <div className="tag">Guide</div>
          <h1>{guide.title}</h1>
          <p>{guide.description}</p>
          <div className="badges">
            <span className="badge">Updated {formatGuideDate(guide.updated)}</span>
            {guide.draft && <span className="badge">Draft</span>}
          </div>
        </div>
        {guide.draft && <p className="draftnote">Draft preview. This guide is left out of the live guides index, sitemap, and production build.</p>}
        <GuideBody blocks={guide.body} />
      </article>
      <RelatedGuides routines={guide.routines} packs={guide.packs} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(articleJsonLd(guide)) }} />
    </main>
  );
}

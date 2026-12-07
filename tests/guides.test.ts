import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSitemap } from "../app/sitemap";
import { getPacks, getRoutines } from "../lib/content";
import {
  articleJsonLd,
  getGuide,
  getGuides,
  guideSitemapEntries,
  guideStaticParams,
  isSafeHref,
  jsonLdScript,
  parseGuide,
  parseMarkdown,
  type Inline,
  publishedGuides,
  readAllGuides,
  validateGuideLinks,
} from "../lib/guides";
import { NOTHING_TO_CONNECT_PATH } from "../lib/collections";
import { groupGuides, GUIDE_PREREQUISITES } from "../lib/guideHub";
import { readFileSync } from "node:fs";
import { SITE_NAME, SITE_URL } from "../lib/site";

const publishedMd = `---
title: "How to run a Friday review"
description: "A plain-English way to have your assistant recap the week."
slug: friday-review
updated: 2026-10-16
draft: false
routines:
  - friday-weekly-review
packs:
  - work-inbox-pack
---

Ask your assistant for a Friday recap.

## The short version

Paste the routine in, then read what came back.

- It lists what got done.
- It lists what slipped.

See the [Friday Weekly Review](/routines/friday-weekly-review). Ignore [this](javascript:alert(1)).
`;

test("frontmatter parses title, description, slug, related slugs, and updated date", () => {
  const guide = parseGuide(publishedMd, "friday-review.md");
  assert.equal(guide.title, "How to run a Friday review");
  assert.equal(guide.description, "A plain-English way to have your assistant recap the week.");
  assert.equal(guide.slug, "friday-review");
  assert.equal(guide.updated, "2026-10-16");
  assert.equal(guide.draft, false);
  assert.deepEqual(guide.routines, ["friday-weekly-review"]);
  assert.deepEqual(guide.packs, ["work-inbox-pack"]);
  assert.equal(guide.body[0]?.type, "p");
  const heading = guide.body.find((b) => b.type === "h2");
  assert.ok(heading && heading.type === "h2");
  assert.equal(heading.inlines[0]?.type === "text" ? heading.inlines[0].text : "", "The short version");
  const list = guide.body.find((b) => b.type === "ul");
  assert.ok(list && list.type === "ul");
  assert.equal(list.items.length, 2);
  const link = guide.body.flatMap((b) => ("inlines" in b ? b.inlines : [])).find((n) => n.type === "link");
  assert.ok(link && link.type === "link");
  assert.equal(link.href, "/routines/friday-weekly-review");
  const rawScript = guide.body.flatMap((b) => ("inlines" in b ? b.inlines : [])).some((n) => n.type === "link" && n.href.startsWith("javascript:"));
  assert.equal(rawScript, false);
});

test("frontmatter rejects a slug that does not match the file, a bad date, and an empty guide", () => {
  assert.throws(() => parseGuide(publishedMd, "other-name.md"), /does not match the file name/);
  assert.throws(() => parseGuide(publishedMd.replace("2026-10-16", "2026-02-31"), "friday-review.md"), /updated must be a real date/);
  assert.throws(() => parseGuide(publishedMd.replace("draft: false", "author: Ada"), "friday-review.md"), /unknown field/);
  const bare = publishedMd.replace(/routines:[\s\S]*?packs:\n {2}- work-inbox-pack\n/, "");
  assert.throws(() => parseGuide(bare, "friday-review.md"), /at least one routine or pack/);
});

test("tables and links inside bold or italic stay links", () => {
  const blocks = parseMarkdown([
    "| Idea | Routine |",
    "| --- | --- |",
    "| Learn one thing | [Daily Word & Idea](/routines/daily-word-and-idea) |",
    "",
    "- **[Friday Weekly Review](/routines/friday-weekly-review):** sourced bullets.",
    "",
    '*See ["Schedules in Gemini Apps"](https://support.google.com/gemini/answer/16316416).*',
  ].join("\n"));
  const table = blocks.find((b) => b.type === "table");
  assert.ok(table && table.type === "table");
  assert.equal(table.header.length, 2);
  assert.equal(table.rows.length, 1);
  const cellLink = table.rows[0]?.[1]?.find((n) => n.type === "link");
  assert.ok(cellLink && cellLink.type === "link");
  assert.equal(cellLink.href, "/routines/daily-word-and-idea");
  const item = blocks.find((b) => b.type === "ul");
  assert.ok(item && item.type === "ul");
  const strong = item.items[0]?.find((n) => n.type === "strong");
  assert.ok(strong && strong.type === "strong");
  assert.equal(strong.inlines.some((n) => n.type === "link" && n.href === "/routines/friday-weekly-review"), true);
  const para = blocks.find((b) => b.type === "p");
  assert.ok(para && para.type === "p");
  const em = para.inlines.find((n) => n.type === "em");
  assert.ok(em && em.type === "em");
  assert.equal(em.inlines.some((n) => n.type === "link" && n.href.startsWith("https://support.google.com/")), true);
});

test("unsafe links are not turned into anchors", () => {
  assert.equal(isSafeHref("/routines/friday-weekly-review"), true);
  assert.equal(isSafeHref("https://copyroutines.com/guides"), true);
  assert.equal(isSafeHref("javascript:alert(1)"), false);
  assert.equal(isSafeHref("//evil.example/x"), false);
  const [para] = parseMarkdown("Read [more](javascript:alert(1)) here.");
  assert.ok(para?.type === "p");
  assert.equal(para.inlines.some((n) => n.type === "link"), false);
});

test("draft guides are omitted in every environment", () => {
  const published = parseGuide(publishedMd, "friday-review.md");
  const draft = parseGuide(publishedMd.replace('slug: friday-review', "slug: placeholder-sample").replace("draft: false", "draft: true"), "placeholder-sample.md");
  for (const env of ["production", "development", "test", undefined]) {
    assert.deepEqual(publishedGuides([published, draft], env).map((g) => g.slug), ["friday-review"]);
  }
  assert.equal(getGuide("placeholder-sample", "production"), undefined);
  assert.equal(getGuide("placeholder-sample", "development"), undefined);
  for (const env of ["production", "development"]) {
    const slugs = guideStaticParams(env).map((p) => p.slug);
    assert.equal(slugs.includes("placeholder-sample"), false);
    assert.ok(slugs.includes("let-your-assistant-set-it-up"));
  }
});

const publishedSlugs = [
  "spoiler-free-sports-viewing-brief",
  "turn-notes-into-next-steps",
  "your-first-useful-ai-result",
  "plan-dinners-and-fix-the-grocery-list",
  "chatgpt-scheduled-tasks-ideas",
  "gemini-scheduled-actions",
  "gmail-ai-email-routines",
  "grok-bot-routines-usage",
  "let-your-assistant-set-it-up",
  "outlook-calendar-ai-routines",
];

function hrefsOf(guide: ReturnType<typeof readAllGuides>[number]): string[] {
  const out: string[] = [];
  const walk = (items: Inline[]) => {
    for (const item of items) {
      if (item.type === "link") out.push(item.href);
      if (item.type === "strong" || item.type === "em") walk(item.inlines);
    }
  };
  for (const block of guide.body) {
    if (block.type === "h2" || block.type === "h3" || block.type === "p" || block.type === "quote") walk(block.inlines);
    if (block.type === "ul" || block.type === "ol") for (const item of block.items) walk(item);
    if (block.type === "table") {
      for (const cell of block.header) walk(cell);
      for (const row of block.rows) for (const cell of row) walk(cell);
    }
  }
  return out;
}

test("published guides resolve and drafts are not on disk", () => {
  const all = readAllGuides();
  assert.equal(all.some((g) => g.slug === "placeholder-sample" || g.draft), false);
  const live = getGuides("production");
  assert.deepEqual(live.map((g) => g.slug).sort(), [...publishedSlugs].sort());
  assert.deepEqual(getGuides("development").map((g) => g.slug).sort(), [...publishedSlugs].sort());
  const sample = parseGuide(publishedMd.replace('slug: friday-review', "slug: placeholder-sample").replace("draft: false", "draft: true"), "placeholder-sample.md");
  assert.throws(
    () => validateGuideLinks([{ ...sample, routines: ["missing-routine"], packs: [] }], getRoutines().map((r) => r.slug), getPacks().map((p) => p.slug)),
    /unknown routines: missing-routine/,
  );
});

test("guide cross-links, routine links and pack links resolve", () => {
  const guides = readAllGuides();
  const bySlug = new Set(guides.map((g) => g.slug));
  const routines = new Set(getRoutines().map((r) => r.slug));
  const packs = new Set(getPacks().map((p) => p.slug));
  for (const guide of guides) {
    assert.ok(guide.body.length > 0);
    for (const href of hrefsOf(guide)) {
      if (href.startsWith("/guides/")) {
        const slug = href.slice("/guides/".length).split(/[?#]/)[0];
        assert.ok(bySlug.has(slug) && slug !== "placeholder-sample", `${guide.slug} links to missing guide ${href}`);
      } else if (href.startsWith("/routines/")) {
        const slug = href.slice("/routines/".length).split(/[?#]/)[0];
        assert.ok(routines.has(slug), `${guide.slug} links to missing routine ${href}`);
      } else if (href.startsWith("/routines?")) {
        const category = new URL(href, SITE_URL).searchParams.get("category");
        assert.ok(category && packs.has(category), `${guide.slug} links to missing category ${href}`);
      } else if (href.startsWith("/collections/")) {
        assert.equal(href, NOTHING_TO_CONNECT_PATH);
      } else if (href.startsWith("/packs/")) {
        const slug = href.slice("/packs/".length).split(/[?#]/)[0];
        assert.ok(packs.has(slug), `${guide.slug} links to missing pack ${href}`);
      }
    }
  }
  const gemini = guides.find((g) => g.slug === "gemini-scheduled-actions");
  assert.ok(gemini);
  assert.equal(hrefsOf(gemini).includes("https://support.google.com/gemini/answer/16316416"), true);
});

test("sitemap includes the guides index and published guides, and omits drafts in production", () => {
  const published = parseGuide(publishedMd, "friday-review.md");
  const entries = guideSitemapEntries(publishedGuides([published], "production"));
  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.url, `${SITE_URL}/guides/friday-review`);
  assert.equal(entries[0]?.changeFrequency, "monthly");
  assert.equal((entries[0]?.lastModified as Date).toISOString(), "2026-10-16T00:00:00.000Z");

  const live = buildSitemap("production").map((e) => e.url);
  assert.ok(live.includes(`${SITE_URL}/guides`));
  for (const slug of publishedSlugs) assert.ok(live.includes(`${SITE_URL}/guides/${slug}`));
  assert.equal(live.includes(`${SITE_URL}/guides/placeholder-sample`), false);
  assert.ok(live.includes(`${SITE_URL}/routines`));
  assert.ok(!live.some(url => url.includes("/packs/")), "Legacy topic URLs redirect and are omitted from sitemap");

  const preview = buildSitemap("development").map((e) => e.url);
  assert.ok(preview.includes(`${SITE_URL}/guides`));
  assert.equal(preview.includes(`${SITE_URL}/guides/placeholder-sample`), false);
});

test("article JSON-LD uses the guide title, description, and canonical URL", () => {
  const guide = parseGuide(publishedMd, "friday-review.md");
  const data = articleJsonLd(guide);
  assert.equal(data["@type"], "Article");
  assert.equal(data.headline, guide.title);
  assert.equal(data.description, guide.description);
  assert.equal(data.dateModified, "2026-10-16T00:00:00.000Z");
  assert.equal(data.url, `${SITE_URL}/guides/friday-review`);
  assert.equal(data.mainEntityOfPage["@id"], `${SITE_URL}/guides/friday-review`);
  assert.equal(data.author.name, SITE_NAME);
  assert.equal(data.publisher.name, SITE_NAME);
  assert.equal(jsonLdScript({ headline: "</script><b>" }).includes("<"), false);
});

test("guide hub leads with useful first steps and includes each published guide once", () => {
  const { sections, other } = groupGuides(getGuides("production"));
  assert.deepEqual(sections.map(s => s.title), ["Start here", "Try something useful", "Get better results"]);
  assert.deepEqual(sections[0].guides.map(g => g.slug), ["your-first-useful-ai-result", "let-your-assistant-set-it-up"]);
  assert.equal(sections[1].guides[0].slug, "turn-notes-into-next-steps");
  const listed = sections.flatMap(s => s.guides.map(g => g.slug));
  assert.deepEqual([...listed].sort(), [...publishedSlugs].sort());
  assert.equal(new Set(listed).size, listed.length);
  assert.equal(other.length, 0);
  assert.ok(listed.every(slug => GUIDE_PREREQUISITES[slug]));
});

test("published guidance uses current copying flow and honest example labels", () => {
  for (const slug of publishedSlugs) {
    const source = readFileSync("content/guides/" + slug + ".md", "utf8");
    assert.doesNotMatch(source, /Option ?[12]|\]\(\/packs\//i, slug + " has obsolete setup or category links");
    assert.match(source, /Copy setup request/, slug + " points to current copying flow");
  }
  for (const slug of ["your-first-useful-ai-result", "plan-dinners-and-fix-the-grocery-list"]) {
    const guide = getGuide(slug, "production");
    assert.deepEqual(guide?.packs, []);
    assert.equal(guide?.routines.length, 1);
    const source = readFileSync("content/guides/" + slug + ".md", "utf8");
    assert.match(source, /illustrative/);
    assert.match(source, /not a live test result|not an assistant test/);
    assert.match(source, /Copy manually/);
    assert.match(source, /Do not create/);
  }
  const setup = readFileSync("content/guides/let-your-assistant-set-it-up.md", "utf8");
  assert.match(setup, /has not been live-tested/);
  assert.match(setup, /timezone/);
  assert.match(setup, /Clear saved setup details/);
});

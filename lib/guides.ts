import fs from "node:fs";
import path from "node:path";
import type { MetadataRoute } from "next";
import { getPacks, getRoutines } from "@/lib/content";
import { SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * Guides are Markdown files in content/guides/<slug>.md.
 * A draft (draft: true) is omitted from the index, sitemap, and static paths
 * in every environment.
 */

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FIELDS = new Set(["title", "description", "slug", "updated", "draft", "routines", "packs"]);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type Inline =
  | { type: "text"; text: string }
  | { type: "strong" | "em"; inlines: Inline[] }
  | { type: "code"; text: string }
  | { type: "link"; text: string; href: string };

export type Block =
  | { type: "h2" | "h3" | "p" | "quote"; inlines: Inline[] }
  | { type: "ul" | "ol"; items: Inline[][] }
  | { type: "code"; text: string }
  | { type: "table"; header: Inline[][]; rows: Inline[][][] };

export type Guide = {
  title: string;
  description: string;
  slug: string;
  updated: string;
  draft: boolean;
  routines: string[];
  packs: string[];
  body: Block[];
};

const guidesDir = path.join(process.cwd(), "content", "guides");

export function isSafeHref(href: string): boolean {
  if (href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/\\")) return true;
  try {
    const u = new URL(href);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function formatGuideDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function publishedGuides<T extends { draft: boolean }>(guides: T[], env?: string): T[] {
  void env;
  return guides.filter((g) => !g.draft);
}

function fileLabel(filename: string): string {
  return `content/guides/${path.basename(filename)}`;
}

function fail(filename: string, message: string): never {
  throw new Error(`${fileLabel(filename)}: ${message}`);
}

function unquote(raw: string): string {
  const t = raw.trim();
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) return t.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  if (t.length >= 2 && t.startsWith("'") && t.endsWith("'")) return t.slice(1, -1).replace(/''/g, "'");
  return t;
}

function parseScalar(raw: string, filename: string, key: string): string | boolean {
  const t = raw.trim();
  if (t === "true") return true;
  if (t === "false") return false;
  if (t.startsWith('"') || t.startsWith("'")) return unquote(t);
  if (/[[\]{}#]/.test(t) || t.includes(": ")) fail(filename, `quote the value for ${key}`);
  return t;
}

function parseFrontmatter(raw: string, filename: string): { data: Record<string, unknown>; body: string } {
  const text = raw.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  if (!text.startsWith("---\n")) fail(filename, "frontmatter must start with ---");
  let end = text.indexOf("\n---\n", 3);
  let bodyStart = end + 5;
  if (end < 0 && text.endsWith("\n---")) {
    end = text.length - 4;
    bodyStart = text.length;
  }
  if (end < 0) fail(filename, "frontmatter is missing the closing ---");
  const data: Record<string, unknown> = {};
  const lines = text.slice(4, end).split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) { i++; continue; }
    const m = /^([A-Za-z][A-Za-z0-9]*):\s*(.*)$/.exec(line);
    if (!m) fail(filename, `could not read frontmatter line "${line.trim()}"`);
    const key = m[1];
    if (key in data) fail(filename, `duplicate field ${key}`);
    if (m[2].trim() === "") {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && /^ {2}- /.test(lines[j])) {
        const items: string[] = [];
        while (j < lines.length && /^ {2}- /.test(lines[j])) {
          const value = lines[j].slice(4).trim();
          if (!value) fail(filename, `empty item in ${key}`);
          items.push(unquote(value));
          j++;
        }
        data[key] = items;
        i = j;
        continue;
      }
      data[key] = "";
      i++;
      continue;
    }
    data[key] = parseScalar(m[2], filename, key);
    i++;
  }
  return { data, body: text.slice(bodyStart).replace(/^\n/, "") };
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function expectString(data: Record<string, unknown>, key: string, filename: string): string {
  const v = data[key];
  if (typeof v !== "string" || !v.trim()) fail(filename, `${key} must be a non-empty string`);
  return v.trim();
}

function expectSlugList(data: Record<string, unknown>, key: string, filename: string): string[] {
  if (data[key] === undefined) return [];
  const v = data[key];
  if (!Array.isArray(v)) fail(filename, `${key} must be a list of slugs`);
  const slugs: string[] = [];
  for (const item of v) {
    if (typeof item !== "string" || !SLUG.test(item)) fail(filename, `${key} slug "${String(item)}" must be lowercase words separated by hyphens`);
    if (!slugs.includes(item)) slugs.push(item);
  }
  return slugs;
}

export function parseInlines(input: string): Inline[] {
  const out: Inline[] = [];
  let text = "";
  let i = 0;
  const flush = () => {
    if (text) out.push({ type: "text", text });
    text = "";
  };
  while (i < input.length) {
    if (input.startsWith("**", i)) {
      const end = input.indexOf("**", i + 2);
      if (end > i + 2) {
        flush();
        out.push({ type: "strong", inlines: parseInlines(input.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (input[i] === "`") {
      const end = input.indexOf("`", i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: "code", text: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (input[i] === "[") {
      const close = input.indexOf("]", i + 1);
      const hrefStart = close + 2;
      if (close > i + 1 && input[close + 1] === "(") {
        const end = input.indexOf(")", hrefStart);
        if (end > hrefStart) {
          const label = input.slice(i + 1, close);
          const href = input.slice(hrefStart, end).trim();
          flush();
          if (label && isSafeHref(href)) out.push({ type: "link", text: label, href });
          else out.push({ type: "text", text: label || input.slice(i, end + 1) });
          i = end + 1;
          continue;
        }
      }
    }
    if (input[i] === "*" && input[i + 1] !== "*") {
      const end = input.indexOf("*", i + 1);
      if (end > i + 1) {
        flush();
        out.push({ type: "em", inlines: parseInlines(input.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    text += input[i];
    i++;
  }
  flush();
  return out;
}

function splitCells(line: string): string[] {
  let t = line.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|")) t = t.slice(0, -1);
  return t.split("|").map((cell) => cell.trim());
}

function isSeparatorRow(line: string): boolean {
  const cells = splitCells(line);
  return cells.length > 1 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || /^---+$/.test(line.trim()) || /^\*\*\*+$/.test(line.trim())) { i++; continue; }
    if (line.startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i].startsWith("```")) { code.push(lines[i]); i++; }
      if (i < lines.length) i++;
      blocks.push({ type: "code", text: code.join("\n") });
      continue;
    }
    const heading = /^(#{1,6})\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push({ type: heading[1].length <= 2 ? "h2" : "h3", inlines: parseInlines(heading[2].trim()) });
      i++;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const quote: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", inlines: parseInlines(quote.join(" ").trim()) });
      continue;
    }
    if (/^[-*]\s+/.test(line)) {
      const items: Inline[][] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(parseInlines(lines[i].replace(/^[-*]\s+/, "").trim()));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: Inline[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(parseInlines(lines[i].replace(/^\d+\.\s+/, "").trim()));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }
    if (line.trim().startsWith("|") && isSeparatorRow(lines[i + 1] ?? "")) {
      const header = splitCells(line).map((cell) => parseInlines(cell));
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|") && !isSeparatorRow(lines[i])) {
        rows.push(splitCells(lines[i]).map((cell) => parseInlines(cell)));
        i++;
      }
      blocks.push({ type: "table", header, rows });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(?:#{1,6}\s|```|[-*]\s|\d+\.\s|>\s?|---+$|\*\*\*+$)/.test(lines[i])) {
      para.push(lines[i].trim());
      i++;
    }
    const joined = para.join(" ").replace(/\s+/g, " ").trim();
    if (joined) blocks.push({ type: "p", inlines: parseInlines(joined) });
  }
  return blocks;
}

export function parseGuide(raw: string, filename: string): Guide {
  const { data, body } = parseFrontmatter(raw, filename);
  for (const key of Object.keys(data)) {
    if (!FIELDS.has(key)) fail(filename, `unknown field "${key}"`);
  }
  const title = expectString(data, "title", filename);
  const description = expectString(data, "description", filename);
  const slug = expectString(data, "slug", filename);
  const updated = expectString(data, "updated", filename);
  if (title.length > 120) fail(filename, "title must be 120 characters or fewer");
  if (description.length > 300) fail(filename, "description must be 300 characters or fewer");
  if (!SLUG.test(slug)) fail(filename, "slug must be lowercase words separated by hyphens");
  const base = path.basename(filename).replace(/\.md$/, "");
  if (slug !== base) fail(filename, `slug "${slug}" does not match the file name`);
  if (!isIsoDate(updated)) fail(filename, "updated must be a real date in YYYY-MM-DD form");
  let draft = false;
  if (data.draft !== undefined) {
    if (typeof data.draft !== "boolean") fail(filename, "draft must be true or false");
    draft = data.draft;
  }
  const routines = expectSlugList(data, "routines", filename);
  const packs = expectSlugList(data, "packs", filename);
  if (!routines.length && !packs.length) fail(filename, "add at least one routine or pack slug");
  const blocks = parseMarkdown(body);
  if (!blocks.length) fail(filename, "write the guide under the frontmatter");
  return { title, description, slug, updated, draft, routines, packs, body: blocks };
}

export function validateGuideLinks(guides: Guide[], routineSlugs: Iterable<string>, packSlugs: Iterable<string>) {
  const routines = new Set(routineSlugs);
  const packs = new Set(packSlugs);
  for (const g of guides) {
    const badR = g.routines.filter((s) => !routines.has(s));
    const badP = g.packs.filter((s) => !packs.has(s));
    if (badR.length || badP.length) {
      const bits = [badR.length ? `routines: ${badR.join(", ")}` : "", badP.length ? `packs: ${badP.join(", ")}` : ""].filter(Boolean);
      throw new Error(`content/guides/${g.slug}.md: unknown ${bits.join("; ")}`);
    }
  }
}

export function readAllGuides(): Guide[] {
  if (!fs.existsSync(guidesDir)) return [];
  const guides = fs.readdirSync(guidesDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => parseGuide(fs.readFileSync(path.join(guidesDir, f), "utf8"), f));
  const seen = new Set<string>();
  for (const g of guides) {
    if (seen.has(g.slug)) throw new Error(`content/guides/${g.slug}.md: duplicate slug`);
    seen.add(g.slug);
  }
  validateGuideLinks(guides, getRoutines().map((r) => r.slug), getPacks().map((p) => p.slug));
  return guides.sort((a, b) => b.updated.localeCompare(a.updated) || a.title.localeCompare(b.title));
}

export function getGuides(env: string | undefined = process.env.NODE_ENV): Guide[] {
  return publishedGuides(readAllGuides(), env);
}

export function getGuide(slug: string, env: string | undefined = process.env.NODE_ENV): Guide | undefined {
  return getGuides(env).find((g) => g.slug === slug);
}

export function guideStaticParams(env: string | undefined = process.env.NODE_ENV): { slug: string }[] {
  return getGuides(env).map((g) => ({ slug: g.slug }));
}

export function guideSitemapEntries(guides: Pick<Guide, "slug" | "updated">[]): MetadataRoute.Sitemap {
  return guides.map((g) => ({
    url: `${SITE_URL}/guides/${g.slug}`,
    lastModified: new Date(`${g.updated}T00:00:00.000Z`),
    changeFrequency: "monthly" as const,
    priority: 0.6,
  }));
}

export function articleJsonLd(g: Guide) {
  const url = `${SITE_URL}/guides/${g.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: g.title,
    description: g.description,
    dateModified: `${g.updated}T00:00:00.000Z`,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  };
}

export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

import { categoryName, matchesSearch } from "./discovery";
import { prisma } from "./db";
import { getPacks, getRoutine, getRoutines, type Pack, type Routine } from "./content";
import { tagsFor } from "./tags";
import { needsFor } from "./compat";
import { hasAssistantSetup } from "./assistantSetup";

export type SetupStatus = "not_started" | "set_up";
export type LibraryState = { pinned: boolean; setupStatus: SetupStatus };

export type LibraryItem = {
  slug: string;
  title: string;
  summary: string;
  schedule: string;
  pack: string;
  packName: string;
  access: "free";
  tags: string[];
  apps: string[]; // Email | Calendar | Web
  pinned: boolean;
  setupStatus: SetupStatus;
  /** True when Quick setup / Option 1 is available for this published routine. */
  canQuickSetup: boolean;
  onDemand: boolean;
};

export const PAGE_SIZE = 50;

/** All published catalog routines, each slug once. Hidden packs stay out via getRoutines. */
export function libraryRoutines(): Routine[] {
  const seen = new Set<string>();
  const out: Routine[] = [];
  for (const r of getRoutines()) {
    if (seen.has(r.slug)) continue;
    seen.add(r.slug);
    out.push(r);
  }
  return out;
}

/** Existing pins are saved membership. Setup status remains independent and is never deleted on removal. */
export function savedLibraryRoutines(states: Map<string, LibraryState>): Routine[] {
  return libraryRoutines().filter(r => states.get(r.slug)?.pinned === true);
}

export async function readLibraryState(userId: string, slug: string): Promise<LibraryState> {
  const row = await prisma.routineState.findUnique({ where: { userId_slug: { userId, slug } } });
  return { pinned: !!row?.pinned, setupStatus: row?.setupStatus === "set_up" ? "set_up" : "not_started" };
}

/** True if this routine is in the published catalog. Purchases are not required. */
export function inLibrary(r: Routine) {
  return !!getRoutine(r.slug);
}

export function appsFor(r: Routine): string[] {
  const n = needsFor(r.slug);
  return [n.email && "Email", n.calendar && "Calendar", n.web && "Web"].filter(Boolean) as string[];
}

export function packNameOf(slug: string, packs: Pack[] = getPacks()) {
  const pack = packs.find((p) => p.slug === slug);
  return pack ? categoryName(pack) : slug;
}

/** Load only this user's saved membership/status; callers show a retry state if storage is unavailable. */
export async function loadLibraryStates(userId: string): Promise<Map<string, LibraryState>> {
  const rows = await prisma.routineState.findMany({ where: { userId } });
  return new Map(rows.map(row => [row.slug, { pinned: row.pinned, setupStatus: row.setupStatus === "set_up" ? "set_up" : "not_started" }]));
}

export async function upsertLibraryState(userId: string, slug: string, patch: Partial<LibraryState>) {
  const data: { pinned?: boolean; setupStatus?: string } = {};
  if (typeof patch.pinned === "boolean") data.pinned = patch.pinned;
  if (patch.setupStatus === "not_started" || patch.setupStatus === "set_up") data.setupStatus = patch.setupStatus;
  if (!Object.keys(data).length) return null;
  return prisma.routineState.upsert({
    where: { userId_slug: { userId, slug } },
    create: { userId, slug, pinned: data.pinned ?? false, setupStatus: data.setupStatus ?? "not_started" },
    update: data,
  });
}

export type LibraryFilters = {
  q?: string;
  pack?: string;
  tag?: string;
  app?: string; // Email | Calendar | Web
  status?: "not_started" | "set_up" | "pinned";
  hideSetup?: boolean;
  sort?: "status" | "title" | "pack";
  view?: "list" | "pack";
  page?: number;
};

/** Build display rows from the free catalog and the user's saved pins/status. */
export async function buildLibraryItems(
  states: Map<string, LibraryState>,
  filters: LibraryFilters,
): Promise<{ items: LibraryItem[]; total: number; notSetUp: number; page: number; pages: number }> {
  const packs = getPacks();
  const packBySlug = new Map(packs.map((p) => [p.slug, p]));
  const slugsForPack = (slug: string) => packBySlug.get(slug)?.includes?.length
    ? packBySlug.get(slug)!.includes!
    : [slug];

  let list = savedLibraryRoutines(states).map((r) => {
    const st = states.get(r.slug);
    return {
      r,
      tags: tagsFor(r),
      apps: appsFor(r),
      packName: packNameOf(r.pack, packs),
      pinned: !!st?.pinned,
      setupStatus: (st?.setupStatus === "set_up" ? "set_up" : "not_started") as SetupStatus,
    };
  });

  const notSetUp = list.filter((x) => x.setupStatus === "not_started").length;

  const q = (filters.q ?? "").trim().toLowerCase().slice(0, 100);
  if (filters.pack && packBySlug.has(filters.pack)) {
    const want = new Set(slugsForPack(filters.pack));
    list = list.filter((x) => want.has(x.r.pack));
  }
  if (filters.tag) list = list.filter((x) => x.tags.includes(filters.tag!));
  if (filters.app) list = list.filter((x) => x.apps.includes(filters.app!));
  if (filters.status === "not_started") list = list.filter((x) => x.setupStatus === "not_started");
  if (filters.status === "set_up") list = list.filter((x) => x.setupStatus === "set_up");
  if (filters.status === "pinned") list = list.filter((x) => x.pinned);
  if (filters.hideSetup) list = list.filter((x) => x.setupStatus !== "set_up");
  if (q) {
    list = list.filter((x) =>
      matchesSearch(x.r, q) || x.packName.toLowerCase().includes(q),
    );
  }

  const sort = filters.sort ?? "status";
  list.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (sort === "status") {
      if (a.setupStatus !== b.setupStatus) return a.setupStatus === "not_started" ? -1 : 1;
    }
    if (sort === "pack") {
      const c = a.packName.localeCompare(b.packName);
      if (c) return c;
    }
    return a.r.title.localeCompare(b.r.title);
  });

  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page ?? 1), pages);
  const slice = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const items: LibraryItem[] = slice.map(({ r, tags, apps, packName, pinned, setupStatus }) => {
    const onDemand = /^on demand/i.test(r.schedule);
    const canQuickSetup = hasAssistantSetup(r.slug);
    return {
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      schedule: r.schedule,
      pack: r.pack,
      packName,
      access: "free",
      tags,
      apps,
      pinned,
      setupStatus,
      canQuickSetup,
      onDemand,
    };
  });

  return { items, total, notSetUp, page, pages };
}

/** Continue-setup strip: first few not-set-up (pinned first), no phrases needed. */
export function continueSetupSlugs(states: Map<string, LibraryState>, limit = 5) {
  const list = savedLibraryRoutines(states).map((r) => {
    const st = states.get(r.slug);
    return { slug: r.slug, title: r.title, pinned: !!st?.pinned, setupStatus: st?.setupStatus === "set_up" ? "set_up" : "not_started" as SetupStatus };
  }).filter((x) => x.setupStatus === "not_started");
  list.sort((a, b) => (a.pinned === b.pinned ? a.title.localeCompare(b.title) : a.pinned ? -1 : 1));
  return list.slice(0, limit);
}



import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getRoutine, getRoutines, type Routine } from "../lib/content";
import {
  libraryRoutines, inLibrary, appsFor, buildLibraryItems, continueSetupSlugs,
  upsertLibraryState, savedLibraryRoutines, loadLibraryStates, readLibraryState, PAGE_SIZE, type LibraryState,
} from "../lib/library";
import { prisma } from "../lib/db";
import { hasAssistantSetup } from "../lib/assistantSetup";

const savedCatalog = () => new Map(libraryRoutines().map(r => [r.slug, { pinned: true, setupStatus: "not_started" as const }]));

test("all published routines can be saved without a purchase", () => {
  const list = libraryRoutines();
  const slugs = list.map((r) => r.slug);
  assert.equal(slugs.length, new Set(slugs).size);
  assert.deepEqual(slugs, getRoutines().map((r) => r.slug));
  assert.ok(list.every((r) => r.access === "free"));
  assert.ok(list.some((r) => r.slug === "daily-word-and-idea"));
  assert.ok(list.some((r) => r.slug === "morning-day-brief"));
  assert.ok(list.some((r) => r.pack === "gaming-pack"));
});

test("only published routines belong in the library", () => {
  for (const r of getRoutines()) assert.ok(inLibrary(r), r.slug);
  const hidden = JSON.parse(fs.readFileSync("content/routines/tomorrow-at-a-glance.json", "utf8")) as Routine;
  assert.equal(inLibrary(hidden), false);
  assert.equal(inLibrary({ ...hidden, slug: "not-a-real-routine" }), false);
  assert.ok(!libraryRoutines().some((r) => r.pack === "google-calendar-pack"));
});

test("library facets work across all free packs", async () => {
  const list = libraryRoutines();
  const result = await buildLibraryItems(savedCatalog(), { pack: "work-inbox-pack", app: "Email" });
  assert.ok(result.total > 0);
  assert.ok(result.items.every((r) => r.pack === "work-inbox-pack" && r.apps.includes("Email")));
  assert.equal(result.total, list.filter((r) => r.pack === "work-inbox-pack" && appsFor(r).includes("Email")).length);
  const search = await buildLibraryItems(savedCatalog(), { q: "morning" });
  assert.ok(search.items.some((r) => r.slug === "morning-day-brief" || r.slug.includes("morning")));
});

test("library rows expose Quick setup without buyer email, purchases or signed links", async () => {
  const result = await buildLibraryItems(savedCatalog(), {});
  assert.equal(result.total, libraryRoutines().length);
  assert.equal(result.notSetUp, result.total);
  for (const item of result.items) {
    assert.equal(item.access, "free");
    assert.equal(item.canQuickSetup, hasAssistantSetup(item.slug));
    assert.equal(item.setupStatus, "not_started");
    assert.equal(item.pinned, true);
  }
});

test("personal pins, status filters and continue setup remain supported", async () => {
  const states = new Map<string, LibraryState>([
    ["morning-day-brief", { pinned: true, setupStatus: "not_started" }],
    ["daily-word-and-idea", { pinned: true, setupStatus: "set_up" }],
  ]);
  const result = await buildLibraryItems(states, {});
  assert.equal(result.items[0].slug, "morning-day-brief");
  assert.equal(result.notSetUp, result.total - 1);
  const pinned = await buildLibraryItems(states, { status: "pinned" });
  assert.deepEqual(new Set(pinned.items.map((r) => r.slug)), new Set(["morning-day-brief", "daily-word-and-idea"]));
  const setUp = await buildLibraryItems(states, { status: "set_up" });
  assert.deepEqual(setUp.items.map((r) => r.slug), ["daily-word-and-idea"]);
  const hiddenSetUp = await buildLibraryItems(states, { hideSetup: true });
  assert.equal(hiddenSetUp.total, result.total - 1);
  assert.ok(hiddenSetUp.items.every((r) => r.setupStatus === "not_started"));
  const next = continueSetupSlugs(states, 5);
  assert.equal(next.length, 1);
  assert.equal(next[0].slug, "morning-day-brief");
  assert.ok(!next.some((r) => r.slug === "daily-word-and-idea"));
});

test("pin/status updates stay scoped to the signed-in user's record", async () => {
  const r = getRoutine("morning-day-brief")!;
  const calls: unknown[] = [];
  const original = prisma.routineState.upsert;
  const stub = async (args: unknown) => {
    calls.push(args);
    return { pinned: true, setupStatus: "set_up" };
  };
  prisma.routineState.upsert = stub as typeof original;
  assert.equal(prisma.routineState.upsert, stub);
  try {
    await upsertLibraryState("user-a", r.slug, { pinned: true, setupStatus: "set_up" });
    assert.deepEqual(calls, [{
      where: { userId_slug: { userId: "user-a", slug: r.slug } },
      create: { userId: "user-a", slug: r.slug, pinned: true, setupStatus: "set_up" },
      update: { pinned: true, setupStatus: "set_up" },
    }]);
    assert.equal(await upsertLibraryState("user-a", r.slug, {}), null);
    assert.equal(calls.length, 1);
  } finally {
    prisma.routineState.upsert = original;
  }
});

test("a new account sees an empty collection and legacy saved items remain saved", async () => {
  assert.equal((await buildLibraryItems(new Map(), {})).total, 0);
  assert.equal(continueSetupSlugs(new Map()).length, 0);
  const states = new Map<string, LibraryState>([
    ["morning-day-brief", { pinned: true, setupStatus: "not_started" }],
    ["daily-word-and-idea", { pinned: false, setupStatus: "set_up" }],
    ["tomorrow-at-a-glance", { pinned: true, setupStatus: "set_up" }],
  ]);
  assert.deepEqual(savedLibraryRoutines(states).map(r => r.slug), ["morning-day-brief"]);
  assert.equal((await buildLibraryItems(states, {})).total, 1);
  assert.equal(states.get("daily-word-and-idea")?.setupStatus, "set_up", "Unsave never erases setup history");
});

test("saved-state reads use only the authenticated user's composite key and report storage failures", async () => {
  const originalFind = prisma.routineState.findUnique;
  const originalMany = prisma.routineState.findMany;
  const calls: unknown[] = [];
  prisma.routineState.findUnique = (async args => { calls.push(args); return { pinned: false, setupStatus: "set_up" }; }) as typeof originalFind;
  prisma.routineState.findMany = (async args => { calls.push(args); return [{ slug: "daily-word-and-idea", pinned: true, setupStatus: "set_up" }]; }) as typeof originalMany;
  try {
    assert.deepEqual(await readLibraryState("fixture-a", "daily-word-and-idea"), { pinned: false, setupStatus: "set_up" });
    assert.equal((await loadLibraryStates("fixture-a")).get("daily-word-and-idea")?.pinned, true);
    assert.deepEqual(calls, [{ where: { userId_slug: { userId: "fixture-a", slug: "daily-word-and-idea" } } }, { where: { userId: "fixture-a" } }]);
    prisma.routineState.findMany = (async () => { throw new Error("fixture offline"); }) as typeof originalMany;
    await assert.rejects(loadLibraryStates("fixture-a"), /fixture offline/);
  } finally { prisma.routineState.findUnique = originalFind; prisma.routineState.findMany = originalMany; }
});

test("library pagination keeps the complete free catalog reachable", async () => {
  assert.ok(PAGE_SIZE >= 25 && PAGE_SIZE <= 100);
  const first = await buildLibraryItems(savedCatalog(), { sort: "title" });
  const all = [...first.items];
  for (let page = 2; page <= first.pages; page++) {
    all.push(...(await buildLibraryItems(savedCatalog(), { sort: "title", page })).items);
  }
  assert.equal(all.length, libraryRoutines().length);
  assert.equal(new Set(all.map((r) => r.slug)).size, all.length);
  const last = await buildLibraryItems(savedCatalog(), { page: 999 });
  assert.equal(last.page, first.pages);
});

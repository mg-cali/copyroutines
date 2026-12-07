import { test } from "node:test";
import assert from "node:assert/strict";
import { libraryStateHandlers } from "../lib/libraryStateRoute";
import { getRoutine } from "../lib/content";
import type { LibraryState } from "../lib/library";

function fixture() {
  let user: { id: string } | null = { id: "fixture-a" };
  const records = new Map<string, LibraryState>();
  const calls: { userId: string; slug: string; patch?: Partial<LibraryState> }[] = [];
  const deps = {
    origin: "https://fixture.invalid",
    currentUser: async () => user,
    publishedRoutine: getRoutine,
    read: async (userId: string, slug: string) => { calls.push({ userId, slug }); return records.get(userId + ":" + slug) ?? { pinned: false, setupStatus: "not_started" as const }; },
    write: async (userId: string, slug: string, patch: Partial<LibraryState>) => {
      calls.push({ userId, slug, patch });
      const next = { pinned: false, setupStatus: "not_started" as const, ...records.get(userId + ":" + slug), ...patch };
      records.set(userId + ":" + slug, next); return next;
    },
  };
  return { records, calls, deps, handlers: () => libraryStateHandlers(deps), as: (id: string | null) => { user = id ? { id } : null; } };
}
const get = (slug = "daily-word-and-idea") => new Request("https://fixture.invalid/api/library/state?slug=" + slug);
const post = (body: unknown) => new Request("https://fixture.invalid/api/library/state", { method: "POST", headers: { Origin: "https://fixture.invalid", "Content-Type": "application/json" }, body: JSON.stringify(body) });

test("anonymous saved-state reads and writes return 401 before accessing storage", async () => {
  const f = fixture(); f.as(null);
  assert.equal((await f.handlers().GET(get())).status, 401);
  assert.equal((await f.handlers().POST(post({ slug: "daily-word-and-idea", pinned: true }))).status, 401);
  assert.deepEqual(f.calls, []);
});
test("save, remount/read, remove and re-save persist without losing setup status or other users' records", async () => {
  const f = fixture(); const slug = "daily-word-and-idea";
  f.records.set("fixture-a:" + slug, { pinned: false, setupStatus: "set_up" });
  f.records.set("fixture-b:" + slug, { pinned: true, setupStatus: "not_started" });
  let result = await f.handlers().POST(post({ slug, pinned: true, userId: "fixture-b" }));
  assert.equal(result.status, 200); assert.equal((await result.json()).pinned, true);
  result = await f.handlers().GET(get()); assert.deepEqual(await result.json(), { slug, pinned: true, setupStatus: "set_up" });
  assert.equal(result.headers.get("Cache-Control"), "private, no-store");
  result = await f.handlers().POST(post({ slug, pinned: false }));
  assert.deepEqual(await result.json(), { slug, pinned: false, setupStatus: "set_up" });
  assert.deepEqual(f.records.get("fixture-b:" + slug), { pinned: true, setupStatus: "not_started" });
  assert.equal((await f.handlers().GET(get())).status, 200);
  await f.handlers().POST(post({ slug, pinned: true }));
  assert.deepEqual(f.records.get("fixture-a:" + slug), { pinned: true, setupStatus: "set_up" });
  assert.ok(f.calls.every(c => c.userId === "fixture-a"));
  f.as("fixture-c"); assert.equal((await (await f.handlers().GET(get())).json()).pinned, false);
});
test("hidden/unknown routines and malformed patches never reach storage", async () => {
  const f = fixture();
  for (const slug of ["tomorrow-at-a-glance", "unknown-routine"]) {
    assert.equal((await f.handlers().GET(get(slug))).status, 404);
    assert.equal((await f.handlers().POST(post({ slug, pinned: true }))).status, 404);
  }
  for (const body of [null, [], { slug: "daily-word-and-idea", pinned: "true" }, { slug: "daily-word-and-idea", setupStatus: "delete" }]) assert.equal((await f.handlers().POST(post(body))).status, 400);
  assert.deepEqual(f.calls, []);
});
test("storage failure is explicit and does not report a successful save/remove", async () => {
  const f = fixture(); f.deps.read = async () => { throw new Error("offline"); }; f.deps.write = async () => { throw new Error("offline"); };
  assert.equal((await f.handlers().GET(get())).status, 503);
  const response = await f.handlers().POST(post({ slug: "daily-word-and-idea", pinned: true }));
  assert.equal(response.status, 503); assert.deepEqual(await response.json(), { error: "db" });
});

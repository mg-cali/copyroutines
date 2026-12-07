import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { POST } from "../app/api/subscribe/route";
import { AUTH_GRACE_DAYS, CLEANUP_BATCH_SIZE } from "../lib/authCleanup";
test("parked signup endpoint returns explicit failure without importing storage or collecting an address", async () => {
  const r = await POST(); assert.equal(r.status,410); assert.equal((await r.json()).ok,false);
  assert.doesNotMatch(fs.readFileSync("app/api/subscribe/route.ts","utf8"), /prisma|req\.json|formData/);
});
test("parked homepage has no stale signup promise and manual retention is bounded", () => {
  assert.doesNotMatch(fs.readFileSync("app/page.tsx","utf8"), /Register your interest|We save your email|<Subscribe/);
  assert.doesNotMatch(fs.readFileSync("components/Subscribe.tsx","utf8"), /<input|<form|fetch\(/);
  assert.equal(AUTH_GRACE_DAYS,7); assert.equal(CLEANUP_BATCH_SIZE,100);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { getRoutines, getPacks, getRoutine } from "../lib/content";

test("all published routines are free, complete and have no price", () => {
  const routines = getRoutines();
  assert.equal(routines.length, 90);
  for (const r of routines) {
    assert.equal(r.access, "free");
    assert.ok(r.prompt.trim());
    assert.ok(r.instructions.length);
  }
  for (const p of getPacks()) {
    assert.equal("price" in p, false);
    assert.equal("compareAt" in p, false);
  }
});

test("unpublished packs and routines stay hidden", () => {
  const packs = JSON.parse(fs.readFileSync("content/packs.json", "utf8"));
  const hidden = new Set(packs.filter((p: {hidden?: boolean}) => p.hidden).map((p: {slug: string}) => p.slug));
  assert.ok(hidden.size > 0);
  for (const name of fs.readdirSync("content/routines")) {
    const r = JSON.parse(fs.readFileSync(`content/routines/${name}`, "utf8"));
    if (hidden.has(r.pack)) assert.equal(getRoutine(r.slug), undefined);
  }
});

test("commerce endpoints and dependency are removed", () => {
  for (const p of ["app/api/checkout/route.ts", "app/api/stripe/webhook/route.ts", "lib/stripe.ts", "components/CartLink.tsx"]) assert.equal(fs.existsSync(p), false);
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  assert.equal(pkg.dependencies.stripe, undefined);
});

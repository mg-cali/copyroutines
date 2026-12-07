import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { loadConfigFromFile } from "@prisma/config";
const require = createRequire(import.meta.url);
test("upstream Prisma config merger remains unoverridden and preserves plain configuration merging", async () => {
  const configRequire = createRequire(require.resolve("@prisma/config"));
  const merger = configRequire("deepmerge-ts") as { deepmerge: (...objects: unknown[])=>unknown };
  assert.deepEqual(merger.deepmerge({ datasource:{url:"fixture"}, migrations:{path:"migrations"} },{ datasource:{shadowDatabaseUrl:"fixture-shadow"} }), { datasource:{url:"fixture",shadowDatabaseUrl:"fixture-shadow"},migrations:{path:"migrations"} });
  const lock=JSON.parse(fs.readFileSync("package-lock.json","utf8"));
  assert.equal(JSON.parse(fs.readFileSync("package.json","utf8")).overrides, undefined);
  assert.ok(Object.entries(lock.packages as Record<string,{version:string}>).filter(([key])=>key.endsWith("/deepmerge-ts")).every(([,value])=>value.version==="7.1.5"));
});
test("actual Prisma config loader accepts the project plain schema/migration config with upstream merger", async () => {
  const dir=fs.mkdtempSync(path.resolve("screens","config-compat-"));
  try {
    const file=path.join(dir,"prisma.config.cjs");
    fs.writeFileSync(file,'module.exports = { schema: "./fixture.prisma", migrations: { path: "./migrations" } };');
    const loaded=await loadConfigFromFile({configFile:file,configRoot:dir});
    assert.equal(loaded.error,undefined);
    assert.ok(loaded.config?.schema?.endsWith("fixture.prisma"));
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});

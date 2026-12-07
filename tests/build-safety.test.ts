import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

test("deployment build never changes database schema, with or without a database URL", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "copyroutines-build-"));
  const log = path.join(dir, "calls");
  const fake = path.join(dir, "npx");
  fs.writeFileSync(fake, '#!/bin/sh\nprintf "%s\\n" "$*" >> "$BUILD_TEST_LOG"\n');
  fs.chmodSync(fake, 0o700);
  try {
    for (const url of ["", "postgresql://test.invalid/never-connect"]) {
      fs.writeFileSync(log, "");
      const result = spawnSync("sh", ["scripts/vercel-build.sh"], {
        env: { ...process.env, PATH: `${dir}${path.delimiter}${process.env.PATH}`, DATABASE_URL: url, BUILD_TEST_LOG: log },
        encoding: "utf8",
      });
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual(fs.readFileSync(log, "utf8").trim().split("\n"), ["prisma generate", "next build"]);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

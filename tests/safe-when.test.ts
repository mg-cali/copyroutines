import { test } from "node:test";
import assert from "node:assert/strict";
import { DAYS, formatSetupWhen } from "../lib/customize";
import { safeWhen } from "../lib/safeWhen";

const fallback = "Every weekday at 7:00 AM";

test("safeWhen keeps a normal schedule phrase", () => {
  assert.equal(safeWhen("every weekday at 6:30 AM", fallback), "every weekday at 6:30 AM");
});

test("safeWhen falls back on empty", () => {
  assert.equal(safeWhen("", fallback), fallback);
  assert.equal(safeWhen("   ", fallback), fallback);
});

test("safeWhen falls back on HTML-like or quoted input", () => {
  assert.equal(safeWhen("<script>", fallback), fallback);
  assert.equal(safeWhen("at 6 AM > noon", fallback), fallback);
  assert.equal(safeWhen(`every day at 6" AM`, fallback), fallback);
});

test("safeWhen falls back when longer than 120 characters", () => {
  const long = "a".repeat(121);
  assert.equal(safeWhen(long, fallback), fallback);
});

test("safeWhen keeps longest real customize when line (108 chars)", () => {
  const generated = formatSetupWhen(
    ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    "00:00",
    "America/Argentina/Rio_Gallegos",
  );
  assert.equal(generated.length, 108);
  assert.equal(safeWhen(generated, fallback), generated);
});

test("safeWhen keeps formatSetupWhen output from customize helpers", () => {
  const generated = formatSetupWhen(DAYS.slice(0, 5), "06:30", "America/Los_Angeles");
  assert.equal(safeWhen(generated, fallback), generated);
});

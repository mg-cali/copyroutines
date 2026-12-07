import { test } from "node:test";
import assert from "node:assert/strict";
import { devLoginHref } from "../lib/auth";

test("dev login link is only this app's verify URL outside production", () => {
  const previous = process.env.APP_URL;
  process.env.APP_URL = "http://127.0.0.1:3000";
  const token = "a".repeat(43);
  try {
    const good = `http://127.0.0.1:3000/api/auth/verify?token=${token}&next=%2Flibrary`;
    assert.equal(devLoginHref(good, "development"), `/api/auth/verify?token=${token}&next=%2Flibrary`);
    assert.equal(devLoginHref(good, "production"), null);
    assert.equal(devLoginHref(`https://evil.example/api/auth/verify?token=${token}`, "development"), null);
    assert.equal(devLoginHref(`http://127.0.0.1:3000.evil.example/api/auth/verify?token=${token}`, "development"), null);
    assert.equal(devLoginHref(`http://127.0.0.1:3000/login?token=${token}`, "development"), null);
    assert.equal(devLoginHref("http://127.0.0.1:3000/api/auth/verify", "development"), null);
    assert.equal(devLoginHref("javascript:alert(1)", "development"), null);
    assert.equal(devLoginHref(undefined, "development"), null);
  } finally {
    if (previous === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previous;
  }
});

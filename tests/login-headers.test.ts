import { test } from "node:test";
import assert from "node:assert/strict";

// Deliberately unreachable local database: malformed links must never access it.
process.env.DATABASE_URL = "postgresql://fixture:fixture@127.0.0.1:1/never";
process.env.APP_URL = "https://fixture.invalid";
const route = import("../app/api/auth/verify/route");

test("missing and malformed login links redirect privately without a session or database access", async () => {
  const { GET } = await route;
  for (const token of [null, "", "bad", "x".repeat(44), "not/a/token"]) {
    const url = new URL("/api/auth/verify", process.env.APP_URL);
    if (token !== null) url.searchParams.set("token", token);
    const response = await GET(new Request(url));
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), "https://fixture.invalid/login?error=expired");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("set-cookie"), null);
  }
});

test("unsuccessful login redirects do not reflect the token or untrusted next destination", async () => {
  const { GET } = await route;
  const response = await GET(new Request("https://fixture.invalid/api/auth/verify?token=PRIVATE_MALFORMED&next=https%3A%2F%2Fexternal.invalid%2Fprivate"));
  assert.equal(response.headers.get("location"), "https://fixture.invalid/login?error=expired");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.doesNotMatch(response.headers.get("location")!, /PRIVATE|external/);
});

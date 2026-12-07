import { test } from "node:test";
import assert from "node:assert/strict";
import { appUrl } from "../lib/auth";

const route = import("../app/api/auth/request/route");

test("an HTML login form is redirected to a friendly rate-limit error", async () => {
  const { loginRateLimitResponse } = await route;
  const response = loginRateLimitResponse(new Request("https://fixture.invalid/api/auth/request", {
    method: "POST",
    headers: { accept: "text/html,application/xhtml+xml", "sec-fetch-mode": "navigate" },
  }), false);
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), appUrl() + "/login?error=rate");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("content-type")?.includes("application/json") ?? false, false);
});

test("a fetch caller still receives JSON when sign-in is rate limited", async () => {
  const { loginRateLimitResponse } = await route;
  const response = loginRateLimitResponse(new Request("https://fixture.invalid/api/auth/request", {
    method: "POST",
    headers: { accept: "application/json", "sec-fetch-mode": "cors" },
  }), false);
  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), { error: "Too many sign-in requests. Please wait." });
  const outage = loginRateLimitResponse(new Request("https://fixture.invalid/api/auth/request", {
    headers: { accept: "text/html", "sec-fetch-mode": "navigate" },
  }), true);
  assert.equal(outage.status, 503);
  assert.equal((await outage.json()).error, "Sign-in is temporarily unavailable.");
});

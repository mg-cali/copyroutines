import { test } from "node:test";
import assert from "node:assert/strict";
import { mutationJson, requireMutation, boundedText, RequestError, safeNext, validToken } from "../lib/requestSecurity";
const origin = "https://fixture.invalid";
const req = (headers: Record<string,string>, body = "{}") => new Request(origin + "/api/library/state", { method: "POST", headers, body });
test("canonical origin rejects absent, sibling, misleading Host and wrong media type", () => {
  for (const headers of [{}, { origin: "https://sibling.fixture.invalid" }, { origin: "https://spoof.invalid", host: "spoof.invalid" }] as Record<string,string>[]) assert.throws(() => requireMutation(req(headers), "json", origin), (e: unknown) => e instanceof RequestError && e.status === 403);
  assert.throws(() => requireMutation(req({ origin, "content-type": "text/plain" }), "json", origin), (e: unknown) => e instanceof RequestError && e.status === 415);
  requireMutation(req({ origin, "content-type": "application/json; charset=utf-8" }), "json", origin);
});
test("body bound checks real streamed bytes even without declared length", async () => {
  await assert.rejects(boundedText(req({}, "x".repeat(8193))), (e: unknown) => e instanceof RequestError && e.status === 413);
  await assert.rejects(boundedText(req({ "content-length": "9000" })), (e: unknown) => e instanceof RequestError && e.status === 413);
  assert.deepEqual(await mutationJson(req({ origin, "content-type": "application/json" }, '{"pinned":true}'), origin), { pinned: true });
  await assert.rejects(mutationJson(req({ origin, "content-type": "application/json" }, "{"), origin), (e: unknown) => e instanceof RequestError && e.status === 400);
});
test("bearer length and redirect paths are bounded", () => {
  assert.equal(validToken("a".repeat(43)), true);
  for (const token of ["", "a".repeat(44), "../" + "a".repeat(40)]) assert.equal(validToken(token), false);
  for (const path of ["//other.invalid", "/\\other.invalid", "https://other.invalid", "/x\nheader"]) assert.equal(safeNext(path), "/account");
  assert.equal(safeNext("/library?next=1"), "/library?next=1");
});


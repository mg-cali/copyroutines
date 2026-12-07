import { test } from "node:test";
import assert from "node:assert/strict";
import { feedbackConfigured, parseRoutineReport } from "../lib/feedback";
import { feedbackHandler } from "../lib/feedbackRoute";
import { memoryStore } from "../lib/rateLimit";
import { getRoutine } from "../lib/content";
import { sendRoutineReport } from "../lib/mail";

const report = { slug: "daily-word-and-idea", category: "setup", message: "The copied instructions have a missing topic.", email: "", requestId: "6c70fd82-8c11-4d66-a109-421b361b4546" };
function request(body: unknown = report, origin = "https://fixture.invalid") {
  return new Request("https://fixture.invalid/api/routine-feedback", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify(body) });
}
function fixture(available = true) {
  const store = memoryStore(), sent: unknown[] = [];
  const deps = { origin: "https://fixture.invalid", available: () => available, publishedRoutine: getRoutine, store, send: async (data: unknown) => { sent.push(data); } };
  return { deps, store, sent, send: (body?: unknown, origin?: string) => feedbackHandler(deps)(request(body, origin)) };
}
test("feedback needs an explicit destination and mail key; no default recipient", () => {
  assert.equal(feedbackConfigured({ RESEND_API_KEY: "fixture-only" }), false);
  assert.equal(feedbackConfigured({ FEEDBACK_TO: "fixture@example.invalid" }), false);
  assert.equal(feedbackConfigured({ RESEND_API_KEY: "fixture-only", FEEDBACK_TO: "fixture@example.invalid" }), true);
});
test("feedback validates category, bounded message, optional email, ID and honeypot", () => {
  assert.ok(parseRoutineReport(report));
  for (const patch of [{ category: "__proto__" }, { message: "short" }, { message: "x".repeat(2001) }, { email: "bad" }, { email: "x@example.invalid\r\nBcc:x@y.com" }, { website: "bot" }, { requestId: "bad" }, { prompt: "private extras" }]) assert.equal(parseRoutineReport({ ...report, ...patch }), null);
});
test("disabled delivery and hidden routines produce no store writes or mail", async () => {
  const f = fixture(false);
  assert.equal((await f.send()).status, 503);
  assert.equal((await f.send({ ...report, slug: "tomorrow-at-a-glance" })).status, 404);
  assert.equal(f.store.hits.length, 0); assert.equal(f.sent.length, 0);
});
test("cross-origin and oversized requests are rejected before rate writes", async () => {
  const f = fixture();
  assert.equal((await f.send(report, "https://other.invalid")).status, 403);
  assert.equal((await f.send({ ...report, message: "x".repeat(9000) })).status, 413);
  assert.equal(f.store.hits.length, 0); assert.equal(f.sent.length, 0);
});
test("valid feedback derives the title on the server and rate limits later attempts", async () => {
  const f = fixture();
  for (let n = 0; n < 5; n++) assert.equal((await f.send()).status, 200);
  assert.equal((await f.send()).status, 429);
  assert.equal(f.sent.length, 5);
  assert.deepEqual(f.sent[0], { ...report, title: "Daily Word & Idea" });
  assert.ok(f.store.hits.every(hit => !hit.key.includes("unknown")));
});
test("feedback rate-store failures fail closed; delivery failure is uncertain", async () => {
  const f = fixture();
  f.deps.store.claim = async () => { throw Error("fixture"); };
  assert.equal((await f.send()).status, 503); assert.equal(f.sent.length, 0);
  const g = fixture(); g.deps.send = async () => { throw Error("lost response"); };
  const res = await g.send();
  assert.equal(res.status, 502);
  assert.match((await res.json()).error, /confirm delivery/);
});
test("report sender uses only mocked HTTP, escapes content and sets retry key/reply address", async () => {
  const env = { key: process.env.RESEND_API_KEY, to: process.env.FEEDBACK_TO }, realFetch = globalThis.fetch;
  process.env.RESEND_API_KEY = "fixture-never-real"; process.env.FEEDBACK_TO = "fixture@example.invalid";
  const requests: RequestInit[] = [];
  globalThis.fetch = async (url, init) => { assert.equal(url, "https://api.resend.com/emails"); requests.push(init!); return Response.json({ id: "fixture-id" }); };
  try {
    await sendRoutineReport({ ...report, category: "setup", title: "Daily Word & Idea", message: "<script>private</script> & text", email: "reply@example.invalid" });
    const body = JSON.parse(requests[0].body as string);
    assert.equal(body.to, "fixture@example.invalid"); assert.equal(body.reply_to, "reply@example.invalid");
    assert.ok(!body.html.includes("<script>")); assert.match(body.html, /&lt;script>/);
    assert.equal((requests[0].headers as Record<string,string>)["Idempotency-Key"], "routine-report/" + report.requestId);
    assert.ok(!("prompt" in body));
  } finally {
    globalThis.fetch = realFetch;
    if (env.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = env.key;
    if (env.to === undefined) delete process.env.FEEDBACK_TO; else process.env.FEEDBACK_TO = env.to;
  }
});

test("canonical origin is configured independently of untrusted Host", async () => {
 const f=fixture(false);
 f.deps.origin="http://127.0.0.1:3091";
 const req=new Request("http://localhost:3091/api/routine-feedback",{method:"POST",headers:{Host:"127.0.0.1:3091",Origin:"http://127.0.0.1:3091","Content-Type":"application/json"},body:JSON.stringify(report)});
 assert.equal((await feedbackHandler(f.deps)(req)).status,503);
 assert.equal(f.store.hits.length,0);
});

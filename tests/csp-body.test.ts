import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../app/api/csp-report/route";
import { contentSecurityPolicy } from "../lib/csp";
test("CSP collector bounds actual bytes and never logs oversized or malformed reports", async () => {
  const log = console.info, captured: unknown[] = []; console.info = (...args) => { captured.push(args); };
  try {
    for (const body of ["x".repeat(17000), "{"]) {
      const req = new Request("https://fixture.invalid/api/csp-report", { method: "POST", headers: { "content-type": "application/csp-report", "x-forwarded-for": "bounded-fixture" }, body });
      assert.equal((await POST(req)).status,204);
    }
    assert.deepEqual(captured, []);
    const req = new Request("https://fixture.invalid/api/csp-report", { method: "POST", headers: { "content-type": "application/csp-report", "x-forwarded-for": "summary-fixture" }, body: JSON.stringify({ "csp-report": { "effective-directive": "connect-src", "document-uri": "https://fixture.invalid/login?token=SECRET", "blocked-uri": "https://external.invalid/path?q=SECRET", "script-sample": "SECRET" } }) });
    assert.equal((await POST(req)).status,204); assert.ok(captured.length); assert.ok(!JSON.stringify(captured).includes("SECRET"));
  } finally { console.info = log; }
});
test("CSP collector rejects exhausted requests before reading their body", async () => {
  for (let i=0;i<30;i++) await POST(new Request("https://fixture.invalid/api/csp-report", { method:"POST",headers:{"content-type":"application/csp-report","x-forwarded-for":"exhausted-fixture"},body:"{}" }));
  const req = new Request("https://fixture.invalid/api/csp-report", {method:"POST",headers:{"content-type":"application/csp-report","x-forwarded-for":"exhausted-fixture"},body:"{}"});
  let reads=0; Object.defineProperty(req.body,"getReader",{value:()=>{reads++;throw Error("should not buffer");}});
  assert.equal((await POST(req)).status,204); assert.equal(reads,0);
});
test("local HTTP fixture may omit upgrade while HTTPS baseline enforces it", () => {
  assert.doesNotMatch(contentSecurityPolicy({upgradeInsecure:false}), /upgrade-insecure/);
  assert.match(contentSecurityPolicy(), /upgrade-insecure-requests/);
});


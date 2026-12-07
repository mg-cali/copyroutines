import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { contentSecurityPolicy, createCspLimiter, publicResource, reportingEndpointsHeader, summarizeCspReports } from "../lib/csp";

test("production policy matches first-party assets, Next inline, without payment-provider domains", () => {
  const csp = contentSecurityPolicy({ dev: false });
  assert.equal(csp.includes("\n"), false);
  assert.match(csp, /default-src 'self'/);
  assert.match(csp, /script-src /);
  assert.doesNotMatch(csp, /unsafe-eval|stripe/i);
  assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  assert.match(csp, /img-src /);
  assert.match(csp, /font-src 'self'/);
  assert.match(csp, /connect-src /);
  assert.match(csp, /frame-src /);
  assert.match(csp, /object-src 'none'/);
  assert.match(csp, /base-uri 'self'/);
  assert.match(csp, /form-action /);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /upgrade-insecure-requests/);
  assert.match(csp, /report-uri \/api\/csp-report/);
  assert.match(csp, /report-to csp-endpoint/);
  assert.doesNotMatch(csp, /vercel|google|resend|neon/i);
  assert.equal(reportingEndpointsHeader(), 'csp-endpoint="/api/csp-report"');
});

test("development policy adds unsafe-eval for the React dev overlay", () => {
  assert.match(contentSecurityPolicy({ dev: true }), /script-src 'self' 'unsafe-inline' 'unsafe-eval'/);
});

test("next config sends enforcing CSP and keeps the existing headers", () => {
  const src = fs.readFileSync("next.config.ts", "utf8");
  assert.match(src, /key:\s*"Content-Security-Policy"/);
  assert.match(src, /Reporting-Endpoints/);
  assert.doesNotMatch(src, /Content-Security-Policy-Report-Only/);
  for (const key of ["X-Frame-Options", "X-Content-Type-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]) {
    assert.match(src, new RegExp(key));
  }
  assert.match(src, /APP_URL\?\.startsWith\("https:\/\/"\)/);
});

test("report summary drops queries, samples, and data URLs", () => {
  const [line] = summarizeCspReports({
    "csp-report": {
      "document-uri": "https://copyroutines.com/purchase/success?session_id=cs_live_secret&email=buyer@example.com",
      referrer: "https://copyroutines.com/cart?email=buyer@example.com",
      "violated-directive": "script-src 'self'",
      "effective-directive": "script-src",
      "original-policy": "default-src 'self'",
      "blocked-uri": "https://evil.example/a.js?token=abc",
      "status-code": 200,
      "script-sample": "buyer@example.com secret",
    },
  });
  assert.deepEqual(line, {
    directive: "script-src",
    blocked: "https://evil.example/a.js",
    document: "https://copyroutines.com/purchase/success",
    status: 200,
  });
  assert.equal(JSON.stringify(line).includes("buyer@"), false);
  assert.equal(JSON.stringify(line).includes("session_id"), false);
  assert.equal(JSON.stringify(line).includes("secret"), false);

  const [data] = summarizeCspReports({ "csp-report": { "effective-directive": "img-src", "blocked-uri": "data:image/svg+xml;base64,PHN2Zy8+", "document-uri": "https://copyroutines.com/" } });
  assert.equal(data.blocked, "data");
  assert.equal(data.document, "https://copyroutines.com");

  const [inline] = summarizeCspReports([{ type: "csp-violation", body: { effectiveDirective: "script-src-elem", blockedURL: "inline", documentURL: "https://user:pass@copyroutines.com/routines/x?k=abc.def", statusCode: 0 } }]);
  assert.equal(inline.directive, "script-src-elem");
  assert.equal(inline.blocked, "inline");
  assert.equal(inline.document, "https://copyroutines.com/routines/x");
  assert.equal(inline.document.includes("abc"), false);

  const [at] = summarizeCspReports({ "csp-report": { "effective-directive": "script-src", "blocked-uri": "https://copyroutines.com/buyer@example.com/setup?k=1" } });
  assert.equal(at.blocked, "https://copyroutines.com");
  assert.equal(publicResource("blob:https://copyroutines.com/uuid"), "blob");
  assert.equal(summarizeCspReports({ nope: true }).length, 0);
  assert.equal(summarizeCspReports(Array.from({ length: 20 }, () => ({ "effective-directive": "script-src", "blocked-uri": "inline" }))).length, 8);
});

test("csp report limiter drops excess per IP and globally", () => {
  const allow = createCspLimiter({ perIp: 2, globalMax: 3, windowMs: 1000 });
  assert.equal(allow("1.1.1.1", 0), true);
  assert.equal(allow("1.1.1.1", 10), true);
  assert.equal(allow("1.1.1.1", 20), false);
  assert.equal(allow("2.2.2.2", 30), true);
  assert.equal(allow("3.3.3.3", 40), false);
  assert.equal(allow("1.1.1.1", 1000), true);
});


import { test } from "node:test";
import assert from "node:assert/strict";
import { checkAndHit, memoryStore, LOGIN_RULES, SUBSCRIBE_RULES, clientIp, rateKey } from "../lib/rateLimit";

test("5 per email per hour, case-insensitive", async () => {
  const s = memoryStore();
  for (let i = 0; i < 5; i++) assert.equal((await checkAndHit(s, LOGIN_RULES(`1.1.1.${i}`, "A@x.com"))).ok, true);
  const r = await checkAndHit(s, LOGIN_RULES("9.9.9.9", "a@x.com"));
  assert.deepEqual(r, { ok: false, scope: "login-email" });
});
test("5 subscribe attempts per IP per hour; 6th refused", async () => {
  const s = memoryStore();
  for (let i = 0; i < 5; i++) assert.equal((await checkAndHit(s, SUBSCRIBE_RULES("8.8.8.8", `u${i}@x.com`))).ok, true);
  assert.deepEqual(await checkAndHit(s, SUBSCRIBE_RULES("8.8.8.8", "new@x.com")), { ok: false, scope: "subscribe-ip" });
});
test("3 subscribe attempts per email per day", async () => {
  const s = memoryStore();
  for (let i = 0; i < 3; i++) assert.equal((await checkAndHit(s, SUBSCRIBE_RULES(`9.9.9.${i}`, "list@x.com"))).ok, true);
  assert.deepEqual(await checkAndHit(s, SUBSCRIBE_RULES("9.9.9.9", "list@x.com")), { ok: false, scope: "subscribe-email" });
});
test("20 per IP per hour across emails", async () => {
  const s = memoryStore();
  for (let i = 0; i < 20; i++) assert.equal((await checkAndHit(s, LOGIN_RULES("2.2.2.2", `u${i}@x.com`))).ok, true);
  assert.equal((await checkAndHit(s, LOGIN_RULES("2.2.2.2", "new@x.com"))).scope, "login-ip");
  assert.equal((await checkAndHit(s, LOGIN_RULES("3.3.3.3", "new@x.com"))).ok, true);
});
test("blocked attempts are not counted; window expires", async () => {
  const s = memoryStore();
  for (let i = 0; i < 5; i++) await checkAndHit(s, LOGIN_RULES("4.4.4.4", "b@x.com"));
  await checkAndHit(s, LOGIN_RULES("4.4.4.4", "b@x.com"));
  assert.equal(s.hits.filter((h) => h.key === rateKey("login-email", "b@x.com")).length, 5);
  assert.equal((await checkAndHit(s, LOGIN_RULES("4.4.4.4", "b@x.com"), new Date(Date.now() + 3601_000))).ok, true);
});
test("fails closed on store error; no raw values in keys", async () => {
  const bad = { claim: async () => { throw new Error("db down"); } };
  assert.equal((await checkAndHit(bad, LOGIN_RULES("1.1.1.1", "c@x.com"))).ok, false);
  assert.doesNotMatch(rateKey("login-email", "c@x.com"), /c@x/);
});
test("forwarded client IP is ignored unless the proxy is trusted", () => {
  const previous = { vercel: process.env.VERCEL, trust: process.env.TRUST_PROXY };
  const restore = () => {
    if (previous.vercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = previous.vercel;
    if (previous.trust === undefined) delete process.env.TRUST_PROXY; else process.env.TRUST_PROXY = previous.trust;
  };
  delete process.env.VERCEL;
  delete process.env.TRUST_PROXY;
  try {
    const spoofed = new Headers({ "x-forwarded-for": "5.6.7.8, 10.0.0.1", "x-real-ip": "9.9.9.9" });
    assert.equal(clientIp(spoofed), "unknown");
    process.env.TRUST_PROXY = "1";
    assert.equal(clientIp(spoofed), "5.6.7.8");
    assert.equal(clientIp(new Headers({ "x-real-ip": "9.9.9.9" })), "9.9.9.9");
    delete process.env.TRUST_PROXY;
    process.env.VERCEL = "1";
    assert.equal(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4", "x-real-ip": "9.9.9.9", "x-vercel-forwarded-for": "8.8.8.8, 1.1.1.1" })), "8.8.8.8");
    assert.equal(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4" })), "unknown");
  } finally { restore(); }
});

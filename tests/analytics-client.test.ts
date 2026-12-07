import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { classifyEntrance, privacySignalEnabled, createAnalyticsClient, type AnalyticsEvent } from "../lib/analyticsClient";

const origin = "https://copyroutines.com";
const catalog = { paths: ["/", "/routines/example", "/guides/example"], slugs: ["example"] };
const setup = (permitted = () => true) => {
  const batches: AnalyticsEvent[][] = [];
  const client = createAnalyticsClient({ ...catalog, permitted, send: async events => { batches.push(events); } });
  return { client, batches };
};

test("entrance categories use host boundaries and never transmit referrer contents", () => {
  assert.equal(classifyEntrance("", origin), "direct");
  assert.equal(classifyEntrance(`${origin}/login?token=private`, origin), null);
  assert.equal(classifyEntrance("https://www.google.com/search?q=private", origin), "google");
  assert.equal(classifyEntrance("https://google.co.uk/search?q=private", origin), "google");
  assert.equal(classifyEntrance("https://gemini.google.com/app/private", origin), "ai");
  for (const host of ["chatgpt.com", "chat.openai.com", "perplexity.ai", "claude.ai", "grok.com", "copilot.microsoft.com"]) assert.equal(classifyEntrance(`https://${host}/secret`, origin), "ai");
  for (const host of ["x.com", "twitter.com", "t.co"]) assert.equal(classifyEntrance(`https://${host}/secret`, origin), "x");
  for (const ref of ["https://google.com.evil.test", "https://notgoogle.com", "https://chatgpt.com.evil.test", "https://bing.com/search?q=private", "data:private", "not a URL"]) assert.equal(classifyEntrance(ref, origin), "other");
});

test("privacy signals opt out", () => {
  assert.equal(privacySignalEnabled({ globalPrivacyControl: true }), true);
  assert.equal(privacySignalEnabled({ doNotTrack: "1" }), true);
  assert.equal(privacySignalEnabled({ doNotTrack: "yes" }), true);
  assert.equal(privacySignalEnabled({}, "1"), true);
  assert.equal(privacySignalEnabled({ doNotTrack: "0" }), false);
});

test("public pageviews deduplicate renders but count Back navigation", async () => {
  const { client, batches } = setup();
  client.visit("/", "https://chatgpt.com/c/private?token=secret", origin);
  client.visit("/", "https://chatgpt.com/c/private?token=secret", origin);
  client.visit("/guides/example", "https://chatgpt.com/c/private?token=secret", origin);
  client.visit("/", "https://chatgpt.com/c/private?token=secret", origin);
  await client.flush();
  assert.deepEqual(batches[0], [
    { kind: "view", resource: "/", source: "none", copyType: "none" },
    { kind: "entrance", resource: "/", source: "ai", copyType: "none" },
    { kind: "view", resource: "/guides/example", source: "none", copyType: "none" },
    { kind: "view", resource: "/", source: "none", copyType: "none" },
  ]);
  assert.ok(!JSON.stringify(batches).includes("private"));
});

test("private and unknown paths excluded, initial private landing never creates a later entrance", async () => {
  const { client, batches } = setup();
  client.visit("/login", "https://google.com/search?q=private", origin);
  client.visit("/routines/draft", "", origin);
  client.visit("/routines/example?email=private", "", origin);
  client.visit("/routines/example", "https://google.com/search?q=private", origin);
  await client.flush();
  assert.deepEqual(batches[0], [{ kind: "view", resource: "/routines/example", source: "none", copyType: "none" }]);
});

test("same-origin document arrival is a view, not a referral", async () => {
  const { client, batches } = setup();
  client.visit("/", `${origin}/routines/example`, origin);
  await client.flush();
  assert.equal(batches[0].length, 1);
  assert.equal(batches[0][0].kind, "view");
});

test("only successful known-routine copies counted, report text is never accepted", async () => {
  const { client, batches } = setup();
  client.copy(false, { slug: "example", type: "task" });
  client.copy(true);
  client.copy(true, { slug: "unknown", type: "task" });
  client.copy(true, { slug: "example", type: "setup" });
  client.copy(true, { slug: "example", type: "task" });
  await client.flush();
  assert.deepEqual(batches[0], [
    { kind: "copy", resource: "example", source: "none", copyType: "setup" },
    { kind: "copy", resource: "example", source: "none", copyType: "task" },
  ]);
});

test("flush removes batch before send and never retries lost requests", async () => {
  let reject!: (reason?: unknown) => void;
  let sends = 0;
  const client = createAnalyticsClient({ ...catalog, permitted: () => true, send: () => { sends++; return new Promise((_resolve, rejectRequest) => { reject = rejectRequest; }); } });
  client.copy(true, { slug: "example", type: "task" });
  const pending = client.flush();
  const duplicate = client.flush();
  assert.equal(pending, duplicate);
  await Promise.resolve();
  assert.equal(sends, 1);
  reject(new Error("offline"));
  await pending;
  await client.flush();
  assert.equal(sends, 1);
});

test("queued events bounded while delivery is stalled", async () => {
  let finish!: () => void;
  const batches: AnalyticsEvent[][] = [];
  const client = createAnalyticsClient({ ...catalog, permitted: () => true, send: events => { batches.push(events); return new Promise(resolve => { finish = () => resolve(undefined); }); } });
  client.copy(true, { slug: "example", type: "task" });
  await Promise.resolve(); // First delivery remains in flight during the burst.
  for (let i = 0; i < 500; i++) client.copy(true, { slug: "example", type: "task" });
  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 1);
  finish();
  await new Promise(resolve => setImmediate(resolve));
  const pending = client.flush();
  assert.equal(batches.length, 2);
  assert.equal(batches[1].length, 20);
  finish(); await pending;
  await client.flush();
  assert.equal(batches.length, 2);
});

test("privacy opt-out or disabled runtime clears pending counters", async () => {
  let permitted = true;
  const { client, batches } = setup(() => permitted);
  client.copy(true, { slug: "example", type: "task" });
  permitted = false;
  await client.flush();
  permitted = true;
  await client.flush();
  assert.equal(batches.length, 0);
  client.copy(true, { slug: "example", type: "task" });
  client.stop();
  await client.flush();
  assert.equal(batches.length, 0);
});

test("clipboard integration is singular and excludes support reports", () => {
  const button = fs.readFileSync("components/CopyButton.tsx", "utf8");
  assert.match(button, /const ok = await copyText\(text\);\s*recordRoutineCopy\(ok, analytics\);/);
  assert.equal((button.match(/recordRoutineCopy\(ok, analytics\)/g) ?? []).length, 1);
  assert.ok(!fs.readFileSync("components/ReportRoutineProblem.tsx", "utf8").includes("analytics="));
  assert.equal((fs.readFileSync("components/Workbench.tsx", "utf8").match(/analytics=\{/g) ?? []).length, 3);
  assert.equal((fs.readFileSync("components/QuickSetupDrawer.tsx", "utf8").match(/analytics=\{/g) ?? []).length, 2);
});

test("confirmed copies flush without a timer and repeated actions stay separate", async () => {
  const {client,batches}=setup();
  client.copy(false,{slug:"example",type:"task"});
  await Promise.resolve(); assert.equal(batches.length,0);
  client.copy(true,{slug:"example",type:"task"});
  await Promise.resolve(); assert.equal(batches.length,1);
  client.copy(true,{slug:"example",type:"task"});
  client.copy(true,{slug:"example",type:"setup"});
  await client.flush();
  assert.deepEqual(batches.flat().map(e=>e.copyType),["task","task","setup"]);
  await client.flush(); assert.equal(batches.flat().length,3);
});
test("a copy queued during a request drains promptly after failure without resending the failed batch", async () => {
  let reject!: (error: Error) => void;
  const sent: AnalyticsEvent[][]=[];
  const client=createAnalyticsClient({...catalog,permitted:()=>true,send:events=>{sent.push(events);return sent.length===1?new Promise((_resolve,r)=>{reject=r}):Promise.resolve();}});
  client.visit("/","",origin); const pending=client.flush(); await Promise.resolve();
  client.copy(true,{slug:"example",type:"task"});
  client.copy(false,{slug:"example",type:"task"});
  reject(new Error("synthetic connection failure")); await pending;
  assert.equal(sent.length,2); assert.equal(sent[0].length,2);
  assert.deepEqual(sent[1],[{kind:"copy",resource:"example",source:"none",copyType:"task"}]);
  await client.flush(); assert.equal(sent.length,2);
});

test("a copy arriving between drain completion and finalization flushes without another trigger", async () => {
  let finish!: () => void;
  const gate=new Promise<void>(resolve=>{finish=resolve});
  const sent: AnalyticsEvent[][]=[];
  const client=createAnalyticsClient({...catalog,permitted:()=>true,send:events=>{sent.push(events);return sent.length===1?gate:Promise.resolve();}});
  client.copy(true,{slug:"example",type:"task"}); await Promise.resolve();
  void gate.then(()=>client.copy(true,{slug:"example",type:"setup"}));
  const pending=client.flush(); finish(); await pending;
  assert.deepEqual(sent.flat().map(e=>e.copyType),["task","setup"]);
  await client.flush(); assert.equal(sent.length,2);
});

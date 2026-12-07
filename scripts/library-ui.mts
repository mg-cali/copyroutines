/** Isolated UI fixtures only. This server never uses real sessions, users, email, or database writes. */
import { createServer } from "node:http";
import fs from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { getRoutine } from "../lib/content";
import { buildLibraryItems, type LibraryState } from "../lib/library";
import { libraryStateHandlers } from "../lib/libraryStateRoute";

const out = "screens/discovery-refresh/library";
fs.mkdirSync(out, { recursive: true });
const slug = "daily-word-and-idea";
const records = new Map<string, LibraryState>([
  ["fixture-legacy:" + slug, { pinned: true, setupStatus: "set_up" }],
  ["fixture-other:" + slug, { pinned: true, setupStatus: "not_started" }],
]);
const entry = `import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {SaveRoutine} from './components/SaveRoutine';
import {LibraryList} from './components/LibraryClient';
import {LibraryWelcome} from './components/LibraryWelcome';
function Fixture(){const [data,setData]=useState(null);useEffect(()=>{const refresh=()=>fetch('/fixture/collection').then(r=>r.json()).then(setData);refresh();window.addEventListener('fixture:refresh',refresh);return()=>window.removeEventListener('fixture:refresh',refresh);},[]);
if(!data)return <p>Loading fixture…</p>;
return <><div className="wrap"><p className="notice">Local test preview · sample saved routines only</p><SaveRoutine slug="daily-word-and-idea"/></div>{!data.user?<LibraryWelcome mode="signed-out"/>:!data.items.length?<LibraryWelcome mode="empty"/>:<main className="wrap libpage"><h1>My Library</h1><LibraryList {...data} view="list" baseQuery=""/></main>}</>;}
createRoot(document.getElementById('root')).render(<Fixture/>);`;
const bundle = await build({ stdin: { contents: entry, loader: "tsx", resolveDir: process.cwd() }, bundle: true, write: false, platform: "browser", format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' }, plugins: [{
  name: "fixture-next-adapters",
  setup(builder) {
    builder.onResolve({ filter: /^next\/(link|navigation)$/ }, args => ({ path: args.path, namespace: "fixture-next" }));
    builder.onLoad({ filter: /.*/, namespace: "fixture-next" }, args => ({ resolveDir: process.cwd(), loader: "js", contents: args.path === "next/link"
      ? "import React from 'react'; export default function Link({href,children,...props}){return React.createElement('a',{...props,href},children)}"
      : "export const useRouter=()=>({refresh:()=>window.dispatchEvent(new Event('fixture:refresh'))});" }));
  },
}] });
const cookieUser = (cookie = "") => /(?:^|;\s*)fixture_user=(fixture-[a-z]+)(?:;|$)/.exec(cookie)?.[1] ?? null;
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url!, "http://127.0.0.1:3093");
    const userId = cookieUser(req.headers.cookie);
    if (url.pathname === "/bundle.js") { res.setHeader("Content-Type", "text/javascript"); res.end(bundle.outputFiles[0].contents); return; }
    if (url.pathname === "/globals.css") { res.setHeader("Content-Type", "text/css"); res.end(fs.readFileSync("app/globals.css")); return; }
    if (url.pathname === "/fixture/collection") {
      const states = new Map([...records.entries()].filter(([key]) => key.startsWith(userId + ":")).map(([key, value]) => [key.slice(userId!.length + 1), value]));
      res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ user: userId, ...await buildLibraryItems(states, {}), state: userId ? records.get(userId + ":" + slug) : null })); return;
    }
    if (url.pathname === "/api/library/state") {
      const handlers = libraryStateHandlers({ currentUser: async () => userId ? { id: userId } : null, publishedRoutine: getRoutine,
        read: async (id, s) => records.get(id + ":" + s) ?? { pinned: false, setupStatus: "not_started" },
        write: async (id, s, patch) => { const next = { pinned: false, setupStatus: "not_started" as const, ...records.get(id + ":" + s), ...patch }; records.set(id + ":" + s, next); return next; },
      });
      const chunks = []; for await (const chunk of req) chunks.push(chunk);
      const request = new Request(url, { method: req.method, body: req.method === "POST" ? Buffer.concat(chunks).toString() : undefined, headers: { "Content-Type": "application/json" } });
      const response = req.method === "POST" ? await handlers.POST(request) : await handlers.GET(request);
      res.writeHead(response.status, Object.fromEntries(response.headers)); res.end(await response.text()); return;
    }
    res.setHeader("Content-Type", "text/html"); res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/globals.css"></head><body><div id="root"></div><script src="/bundle.js"></script></body></html>');
  } catch (error) { res.statusCode = 500; res.end(String(error)); }
});
await new Promise<void>(resolve => server.listen(3093, "127.0.0.1", resolve));
const browser = await chromium.launch({ headless: true, channel: "msedge" });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage(); page.setDefaultTimeout(15000);
const errors: string[] = [], external: string[] = [];
page.on("pageerror", error => errors.push(error.message));
await context.route("**/*", route => {
  if (new URL(route.request().url()).hostname !== "127.0.0.1") { external.push(route.request().url()); return route.abort(); }
  return route.continue();
});
const setUser = async (id: string | null) => { await context.clearCookies(); if (id) await context.addCookies([{ name: "fixture_user", value: id, url: "http://127.0.0.1:3093" }]); };
const go = () => page.goto("http://127.0.0.1:3093/library", { waitUntil: "load" });
try {
  await go(); await page.getByRole("heading", { name: "Keep the routines you want to try" }).waitFor();
  assert.ok((await page.getByRole("link", { name: "Save with a free account" }).getAttribute("href"))?.includes("next="));
  await setUser("fixture-new"); await go(); await page.getByRole("heading", { name: "Save your first routine" }).waitFor();
  await page.getByRole("button", { name: "Save to My Library", exact: true }).click(); await page.getByText("Saved to My Library.", { exact: true }).waitFor();
  await page.reload(); await page.getByRole("button", { name: "Remove from My Library", exact: true }).waitFor(); assert.equal(await page.locator(".librow").count(), 1);
  await page.getByRole("button", { name: "Remove Daily Word & Idea from My Library", exact: true }).click(); await page.getByRole("heading", { name: "Save your first routine" }).waitFor();
  await page.reload(); await page.getByRole("button", { name: "Save to My Library", exact: true }).waitFor();
  await page.route("**/api/library/state", route => route.request().method() === "POST" ? route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"db"}' }) : route.continue());
  await page.getByRole("button", { name: "Save to My Library", exact: true }).click(); await page.getByText("Couldn't confirm the update. Latest saved status is shown above.", { exact: true }).waitFor();
  assert.ok(await page.getByRole("button", { name: "Save to My Library", exact: true }).isVisible()); await page.unroute("**/api/library/state");
  await setUser("fixture-legacy"); await go(); await page.getByRole("button", { name: "Mark not set up" }).waitFor();
  await page.screenshot({ path: out + "/saved-desktop-fixture.png", fullPage: true });
  await page.getByRole("button", { name: "Remove from My Library", exact: true }).click(); await page.reload(); await page.getByRole("heading", { name: "Save your first routine" }).waitFor();
  assert.equal(records.get("fixture-legacy:" + slug)?.setupStatus, "set_up"); assert.equal(records.get("fixture-other:" + slug)?.pinned, true);
  await page.getByRole("button", { name: "Save to My Library", exact: true }).click(); await page.reload(); await page.getByRole("button", { name: "Mark not set up" }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 }); await page.screenshot({ path: out + "/saved-mobile-fixture.png", fullPage: true });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await setUser(null); await page.getByRole("button", { name: "Remove from My Library", exact: true }).click(); await page.getByRole("link", { name: "Save with a free account" }).waitFor();
  // Real local Next.js boundary: no accounts, login requests, or database writes.
  await page.goto("http://127.0.0.1:3091/library", { waitUntil: "load" }); await page.getByRole("heading", { name: "Keep the routines you want to try" }).waitFor();
  await page.screenshot({ path: out + "/signed-out-mobile.png", fullPage: true });
  const response = await context.request.get("http://127.0.0.1:3091/api/library/state?slug=" + slug); assert.equal(response.status(), 401);
  const write = await context.request.post("http://127.0.0.1:3091/api/library/state", { data: { slug, pinned: true } }); assert.equal(write.status(), 401);
  await page.goto("http://127.0.0.1:3091/routines/" + slug, { waitUntil: "load" }); await page.getByRole("link", { name: "Save with a free account" }).waitFor();
  assert.ok(await page.getByRole("button", { name: "Copy setup request", exact: true }).isEnabled());
  await page.getByRole("link", { name: "Save with a free account" }).click(); await page.waitForURL("**/login?**"); assert.ok((await page.locator('input[name="next"]').inputValue()).includes("/routines/" + slug));
  assert.deepEqual(errors, []); assert.deepEqual(external, []);
  const result = { status: "passed", fixtureScope: "in-memory records and injected identities only; production session resolution unchanged", checks: ["new-user empty collection", "legacy pins preserved", "save/remove/re-save and reload persistence", "setup status retained after removal", "other user's records unchanged", "503 save failure preserves UI state", "expired session returns sign-in", "desktop/mobile saved collection", "real local signed-out library and GET/POST 401", "anonymous copy still enabled", "login returns to routine"], browserErrors: errors, externalRequests: external };
  fs.writeFileSync(out + "/ui-results.json", JSON.stringify(result, null, 2)); console.log(JSON.stringify(result));
} finally { await browser.close(); await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }

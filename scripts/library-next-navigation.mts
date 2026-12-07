/** Real Next.js Link/router/Back/Forward verification in an isolated source copy.
 * Only that disposable copy replaces auth/db with in-memory fixtures; production has no test identity path. */
import fs from "node:fs";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const root = process.cwd();
const baseline = process.argv.includes("--expect-stale");
const output = path.join(root, "screens/discovery-refresh/library");
fs.mkdirSync(output, { recursive: true });
const fixtureParent = path.join(path.dirname(root), "CopyRoutines-test-fixtures");
fs.mkdirSync(fixtureParent, { recursive: true });
const fixture = fs.mkdtempSync(path.join(fixtureParent, "next-navigation-"));
for (const dir of ["app", "components", "lib", "content", "public"]) fs.cpSync(path.join(root, dir), path.join(fixture, dir), { recursive: true });
for (const file of ["package.json", "package-lock.json", "tsconfig.json", "next.config.ts"]) fs.copyFileSync(path.join(root, file), path.join(fixture, file));
if (baseline) {
  for (const file of ["components/SaveRoutine.tsx", "components/LibraryClient.tsx"]) fs.writeFileSync(path.join(fixture, file), execFileSync("git", ["show", "1b47ff43c824be10bbfaed6e65c1fbbb87cf885b:" + file], { cwd: root }));
}
fs.symlinkSync(path.join(root, "node_modules"), path.join(fixture, "node_modules"), process.platform === "win32" ? "junction" : "dir");
fs.writeFileSync(path.join(fixture, "lib/auth.ts"), `import { cookies } from 'next/headers';
import type { User } from '@prisma/client';
export const SESSION_COOKIE='fixture_user';
export const appUrl=()=> 'http://127.0.0.1:3094';
export const normEmail=(s:string)=>s.trim().toLowerCase();
export async function getCurrentUser():Promise<User|null>{const user=(await cookies()).get('fixture_user')?.value;return user==='fixture-a'?{id:user,email:'fixture-a@example.invalid',marketingOptIn:false,marketingOptInAt:null,createdAt:new Date(0)}:null;}
export async function createLoginToken(_email:string):Promise<string>{throw new Error('Email/account actions are forbidden in this fixture');}
export async function consumeLoginToken(_token:string):Promise<string|null>{throw new Error('Email/account actions are forbidden in this fixture');}
export async function destroySession(_session?:string):Promise<void>{throw new Error('Email/account actions are forbidden in this fixture');}
`);
fs.writeFileSync(path.join(fixture, "lib/db.ts"), `import type { PrismaClient } from "@prisma/client";
type Row={userId:string;slug:string;pinned:boolean;setupStatus:string};
const g=globalThis as typeof globalThis & {navigationFixture?:Map<string,Row>};
const records=g.navigationFixture??=new Map([
 ['fixture-a:daily-word-and-idea',{userId:'fixture-a',slug:'daily-word-and-idea',pinned:true,setupStatus:'set_up'}],
 ['fixture-a:topic-watch',{userId:'fixture-a',slug:'topic-watch',pinned:true,setupStatus:'not_started'}]
]);
export const prisma={routineState:{
 async findMany({where}:{where:{userId:string}}){return [...records.values()].filter(r=>r.userId===where.userId);},
 async findUnique({where}:{where:{userId_slug:{userId:string;slug:string}}}){const {userId,slug}=where.userId_slug;return records.get(userId+':'+slug)??null;},
 async upsert({where,create,update}:{where:{userId_slug:{userId:string;slug:string}};create:Row;update:Partial<Row>}){const {userId,slug}=where.userId_slug;const key=userId+':'+slug;const previous=records.get(key);const next=previous?{...previous,...update}:{...create};records.set(key,next);return next;}
}} as unknown as PrismaClient;
`);
const log = fs.openSync(path.join(output, "next-navigation-server.log"), "w");
const environment = { ...process.env, DATABASE_URL: "postgresql://fixture:fixture@127.0.0.1:1/never", RESEND_API_KEY: "", NEXT_TELEMETRY_DISABLED: "1" };
const buildProcess = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "build", "--webpack"], { cwd: fixture, env: environment, stdio: ["ignore", log, log], windowsHide: true });
const buildCode = await new Promise<number | null>(resolve => buildProcess.once("exit", resolve));
assert.equal(buildCode, 0, "Isolated production fixture build failed; inspect next-navigation-server.log");
const server = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "--hostname", "127.0.0.1", "--port", "3094"], { cwd: fixture, env: environment, stdio: ["ignore", log, log], windowsHide: true });
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
const origin="http://127.0.0.1:3094";
try {
  let ready=false;
  for(let attempt=0;attempt<80;attempt++) { if(server.exitCode!==null)throw new Error('Fixture server exited');try{const response=await fetch(origin+'/library',{signal:AbortSignal.timeout(2000)});if(response.ok){ready=true;break;}}catch{} await new Promise(resolve=>setTimeout(resolve,250)); }
  assert.ok(ready,'Isolated Next fixture starts');
  browser=await chromium.launch({headless:true,channel:'msedge'});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addCookies([{name:'fixture_user',value:'fixture-a',url:origin}]);
  const external:string[]=[];const errors:string[]=[];
  await context.route('**/*',route=>{const request=route.request();if(new URL(request.url()).hostname!=='127.0.0.1'||(request.method()==='POST'&&new URL(request.url()).pathname!=='/api/library/state')){external.push(request.url());return route.abort();}return route.continue();});
  const page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'/library',{waitUntil:'load'});
  const row=()=>page.locator('.librow').filter({hasText:'Daily Word & Idea'});
  await row().waitFor();
  await page.evaluate(()=>{(window as typeof window & {navProof?:string}).navProof='real-next-document';});
  await row().locator('.libtitle').click();await page.waitForURL('**/routines/daily-word-and-idea');
  assert.equal(await page.evaluate(()=>(window as typeof window & {navProof?:string}).navProof),'real-next-document','Next Link navigation must keep the document');
  await page.getByRole('button',{name:'Remove from My Library',exact:true}).click();
  await page.getByText('Removed from My Library. Your setup status is kept.',{exact:true}).waitFor();
  const authoritative=await context.request.get(origin+'/api/library/state?slug=daily-word-and-idea');assert.equal((await authoritative.json()).pinned,false);
  await page.goBack();await page.waitForURL(origin+'/library');
  if(baseline){
    await page.getByRole('heading',{name:'My Library',exact:true}).waitFor();
    const stale=await row().count();assert.equal(stale,1,'Baseline should reproduce the stale cached saved row after Back');
    fs.writeFileSync(path.join(output,'next-navigation-before.json'),JSON.stringify({status:'reproduced',runtime:'production Next.js',authoritativeSaved:false,cachedLibraryStillShowsRoutine:true,realNextLink:true,documentPreserved:true},null,2));console.log('REPRODUCED: server saved=false but cached My Library still shows the routine after Back');
  }else{
    await row().waitFor({state:'hidden'});
    await page.goForward();await page.waitForURL('**/routines/daily-word-and-idea');await page.getByRole('button',{name:'Save to My Library',exact:true}).waitFor();
    await page.getByRole('button',{name:'Save to My Library',exact:true}).click();await page.getByText('Saved to My Library.',{exact:true}).waitFor();
    await page.goBack();await page.waitForURL(origin+'/library');await row().waitFor();
    await page.goForward();await page.waitForURL('**/routines/daily-word-and-idea');await page.getByRole('button',{name:'Remove from My Library',exact:true}).waitFor();
    let committedButLost=false;
    await page.route('**/api/library/state*',async route=>{if(route.request().method()!=='POST')return route.continue();const response=await route.fetch();assert.equal(response.status(),200);committedButLost=true;return route.abort('failed');},{times:1});
    await page.getByRole('button',{name:'Remove from My Library',exact:true}).click();
    await page.getByText("Couldn't confirm the update. Latest saved status is shown above.",{exact:true}).waitFor();
    assert.ok(committedButLost);await page.getByRole('button',{name:'Save to My Library',exact:true}).waitFor();
    await page.goBack();await page.waitForURL(origin+'/library');await row().waitFor({state:'hidden'});
    await page.goForward();await page.waitForURL('**/routines/daily-word-and-idea');await page.getByRole('button',{name:'Save to My Library',exact:true}).click();await page.getByText('Saved to My Library.',{exact:true}).waitFor();
    await page.getByRole('link',{name:'Open My Library',exact:true}).click();await page.waitForURL(origin+'/library');await row().waitFor();
    await page.route('**/api/library/state*',async route=>{if(route.request().method()!=='POST')return route.continue();const response=await route.fetch();assert.equal(response.status(),200);return route.abort('failed');},{times:1});
    await row().getByRole('button',{name:'Remove Daily Word & Idea from My Library',exact:true}).click();await row().waitFor({state:'hidden'});
    const state=await (await context.request.get(origin+'/api/library/state?slug=daily-word-and-idea')).json();assert.equal(state.pinned,false);assert.equal(state.setupStatus,'set_up');
    await page.goto(origin+'/routines/daily-word-and-idea',{waitUntil:'load'});await page.getByRole('button',{name:'Save to My Library',exact:true}).waitFor();
    let droppedAfterCommit=false;
    await page.route('**/api/library/state*',async route=>{
      if(route.request().method()==='POST'){const response=await route.fetch();assert.equal(response.status(),200);droppedAfterCommit=true;return route.abort('failed');}
      if(droppedAfterCommit)return route.fulfill({status:503,contentType:'application/json',body:'{"error":"fixture offline"}'});
      return route.continue();
    });
    await page.getByRole('button',{name:'Save to My Library',exact:true}).click();
    await page.getByText("Couldn't confirm the update or check your saved status. Try again before making another change.",{exact:true}).waitFor();
    assert.ok(await page.getByRole('button',{name:'Try again',exact:true}).isVisible());
    assert.equal((await (await context.request.get(origin+'/api/library/state?slug=daily-word-and-idea')).json()).pinned,true);
    await page.unroute('**/api/library/state*');await page.getByRole('button',{name:'Try again',exact:true}).click();await page.getByRole('button',{name:'Remove from My Library',exact:true}).waitFor();
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    await page.screenshot({path:path.join(output,'real-next-navigation-library.png'),fullPage:true});
    const result={status:'passed',runtime:'production Next.js',realNextLink:true,documentPreserved:true,checks:['remove on detail then Back','Forward retains authoritative unsaved state','save on detail then Back','Next Link to library after save','post-commit lost response reconciles detail from GET','uncertain update invalidates Back cache','post-commit lost response from library reconciles rows','setup history retained','uncertain update plus failed read blocks guessing and supports authoritative retry'],externalRequests:external,browserErrors:errors};
    fs.writeFileSync(path.join(output,'next-navigation-after.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
  }
}finally{
  if(browser)await browser.close();
  if(server.pid){if(process.platform==='win32'){const stop=spawn('taskkill',['/PID',String(server.pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});await new Promise(resolve=>stop.once('exit',resolve));}else server.kill('SIGTERM');}
  fs.closeSync(log);
}

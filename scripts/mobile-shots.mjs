import { chromium } from "playwright";
const [tag, base="https://copyroutines.com"] = process.argv.slice(2);
const pages=[["home","/"],["area","/areas/work-inbox"],["free-routine","/routines/friday-weekly-review"],["paid-routine","/routines/morning-inbox-triage"],["home-area","/areas/home-errands"],["sale-watch","/routines/store-email-sale-watch"],["login","/login"]];
const b=await chromium.launch();
for (const [w,h,dsf,shot] of [[390,844,2,true],[768,1024,1,false]]) {
  const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,isMobile:w<500,hasTouch:w<500});
  const p=await c.newPage();
  for (const [n,u] of pages){ await p.goto(base+u,{waitUntil:"networkidle"});
    const sw=await p.evaluate(()=>document.documentElement.scrollWidth);
    const wide=await p.evaluate((vw)=>[...document.querySelectorAll("body *")].filter(e=>e.getBoundingClientRect().right>vw+1).slice(0,4).map(e=>e.tagName+"."+e.className).join(" "),w);
    console.log(w,n,"scrollWidth",sw,sw<=w?"OK":"OVERFLOW",wide);
    if(shot) await p.screenshot({path:`screens/mobile-${tag}-${n}.png`,fullPage:true}); }
  await c.close(); }
await b.close();

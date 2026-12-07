import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base='http://127.0.0.1:3091',out='screens/discovery-refresh/collections-navigation';fs.mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,channel:'msedge'});
try{const context=await browser.newContext(),page=await context.newPage(),errors:string[]=[],writes:string[]=[];
page.on('pageerror',e=>errors.push(e.message));await context.route('**/*',route=>{if(!['GET','HEAD','OPTIONS'].includes(route.request().method())){writes.push(route.request().url());return route.abort();}return route.continue();});
for(const width of [1440,1100,1025,1024,900,861,860,768,390]){
await page.setViewportSize({width,height:950});await page.goto(base,{waitUntil:'load'});
const desktop=width>1024;
if(desktop){assert.ok(await page.locator('.dnav').isVisible());const logo=await page.locator('header .logo').boundingBox(),nav=await page.locator('.dnav').boundingBox();assert.ok(logo&&nav&&logo.x+logo.width<nav.x);assert.ok(nav.x+nav.width<=width);await page.locator('.dnav').getByRole('link',{name:'Collections',exact:true}).click();}
else{assert.ok(await page.locator('.mnav').isVisible());await page.getByLabel('Menu',{exact:true}).click();assert.ok(await page.locator('.mnav-panel').getByRole('link',{name:'Collections',exact:true}).isVisible());if(width===390)await page.screenshot({path:out+'/mobile-menu.png'});await page.locator('.mnav-panel').getByRole('link',{name:'Collections',exact:true}).click();assert.equal(await page.locator('.mnav').getAttribute('open'),null);}
await page.waitForURL('**/collections');assert.equal(await page.locator('main .gcard').count(),1);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
if([1440,390].includes(width))await page.screenshot({path:out+'/index-'+width+'.png',fullPage:true});
await page.locator('main .gcard').click();await page.waitForURL('**/collections/nothing-to-connect');assert.equal(await page.locator('h1').innerText(),'Try AI with no app connections');assert.match(await page.locator('.rhead').innerText(),/You still need access to an AI chat/);assert.equal(await page.locator('main .gcard').count(),5);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
if([1440,390].includes(width))await page.screenshot({path:out+'/collection-'+width+'.png',fullPage:true});
await page.locator('main .gcard').first().click();await page.waitForURL('**/routines/turn-messy-notes-into-next-steps#opt2-h');assert.match(await page.locator('h1').innerText(),/Turn messy notes/);
await page.goBack();await page.waitForURL('**/collections/nothing-to-connect');await page.locator('.crumb').getByRole('link',{name:'Collections',exact:true}).click();await page.waitForURL('**/collections');
}
assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);console.log(JSON.stringify({status:'passed',widths:[1440,1100,1025,1024,900,861,860,768,390],homeNavigationToIndexToCollectionToRoutine:true,menuCloses:true,noHeaderOverlap:true,noHorizontalOverflow:true,backAndBreadcrumb:true,pageErrors:errors,writeRequests:writes,screenshots:5}));
}finally{await browser.close();}

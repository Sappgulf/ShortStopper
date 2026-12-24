import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
// Discarded browser profile; all six supported origins are fulfilled with local fixture HTML.
const extension = process.argv[2] || fileURLToPath(new URL("../", import.meta.url));
const profile=await mkdtemp(join(tmpdir(),'shortstop-clean-browser-'));
let browser;
try {
  browser=await chromium.launchPersistentContext(profile,{channel:'chromium',headless:true,args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]});
  const worker=browser.serviceWorkers()[0] ?? await browser.waitForEvent('serviceworker',{timeout:12000});
  const extensionOrigin = `chrome-extension://${new URL(worker.url()).host}`;
  const errors=[];
  browser.on('page',p=>p.on('pageerror',e=>errors.push(String(e))));
  await browser.route(/^https:\/\/(www\.)?(youtube\.com|instagram\.com|facebook\.com|tiktok\.com|snapchat\.com|pinterest\.com)\//,route=>route.fulfill({status:200,headers:{'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'self'; style-src 'self'; script-src 'self'"},body:'<!DOCTYPE html><title>Local test fixture</title><main><h1>Normal site content</h1><a href="/watch?v=abcdefghijk">Normal video</a><ytd-reel-shelf-renderer>Local Shorts shelf</ytd-reel-shelf-renderer><a href="/reels/" id="fixture-reels">Local Reels link</a></main>'}));
  const popup=await browser.newPage();
  await popup.goto(extensionOrigin+'/adapters/chrome/popup/popup.html');
  await popup.locator('#enabled:checked').waitFor({state:'attached'});
  await popup.getByText("Blocking on 6 of 6 sites", {exact:true}).waitFor();
  assert.equal(await popup.getByText("Allowlist mode (YouTube only)", {exact:true}).isVisible(), false);
  await popup.getByText("Advanced blocking", {exact:true}).press("Enter");
  assert.equal(await popup.getByText("Allowlist mode (YouTube only)", {exact:true}).isVisible(), true);
  await popup.getByText("Advanced blocking", {exact:true}).press("Enter");
  await popup.locator("#blockPinterestWatch").uncheck();
  await popup.getByText("Blocking on 5 of 6 sites", {exact:true}).waitFor();
  await popup.locator("#blockPinterestWatch").check();
  await popup.getByText("Blocking on 6 of 6 sites", {exact:true}).waitFor();
  if (process.env.SHORTSTOPPER_POPUP_CAPTURE) {
    await popup.setViewportSize({width:360,height:600});
    await popup.locator("body").screenshot({path:process.env.SHORTSTOPPER_POPUP_CAPTURE});
  }

  const options=await browser.newPage();
  await options.goto(extensionOrigin+'/adapters/chrome/options/options.html');
  await options.locator('#enabled:checked').waitFor({state:'attached'});
  assert.deepEqual(await worker.evaluate(()=>chrome.permissions.getAll().then(p=>p.permissions)),['storage']);
  const p=await browser.newPage();
  p.setDefaultTimeout(7000);
  p.on('console',m=>{if(m.type()==='error' && /Denying load|violate.*style-src/i.test(m.text()))errors.push(m.text());});
  const checks=[['youtube.com','/results?search_query=music','/shorts/abcdefghijk','/watch?v=abcdefghijk'],['instagram.com','/examplesuser/','/reels/','/'],['facebook.com','/groups/example','/reel/1234','/'],['snapchat.com','/add/example','/spotlight/abc','/'],['pinterest.com','/pin/1234/','/watch/','/']];
  for(const [host,normal,blocked,target] of checks) {
    const origin='https://www.'+host;
    await p.goto(origin+normal);
    await p.locator('html[data-ns-enabled="true"]').waitFor({state:'attached'});
    await p.getByRole('heading',{name:'Normal site content'}).waitFor();
    assert.equal(p.url(),origin+normal,host+' redirected normal route');
    await p.goto(origin+blocked,{waitUntil:'commit'}).catch(e=>{if(!/ERR_ABORTED/.test(e.message))throw e;});
    await p.waitForURL(origin+target);
    await p.getByRole('heading',{name:'Normal site content'}).waitFor();
    console.log(host,'normal + blocked route passed');
  }
  // TikTok's home page is the feed, so blocked pages are covered in place.
  await p.goto('https://www.tiktok.com/@example');
  await p.locator('html[data-ns-enabled="true"]').waitFor({state:'attached'});
  assert.equal(await p.getByRole('heading',{name:'Normal site content'}).isVisible(),true);
  for(const path of ['/','/foryou','/@example/video/1234']) {
    await p.goto('https://www.tiktok.com'+path);
    await p.locator('#ns-block-overlay').waitFor({state:'visible'});
    assert.equal(await p.getByRole('heading',{name:'Normal site content'}).isVisible(),false);
    assert.equal(p.url(),'https://www.tiktok.com'+path);
  }
  await p.getByRole('button',{name:'Allow once (10 min)'}).click();
  await p.getByRole('heading',{name:'Normal site content'}).waitFor();
  console.log('tiktok.com profile open, feed and videos covered, allow once works');
  // One site's switch must not change another site.
  await worker.evaluate(()=>chrome.storage.sync.set({blockFacebookReels:false}));
  await p.goto('https://www.facebook.com/reel/1234');
  await p.locator('html[data-ns-enabled="false"]').waitFor({state:'attached'});
  assert.equal(p.url(),'https://www.facebook.com/reel/1234');
  await worker.evaluate(()=>chrome.storage.sync.set({blockFacebookReels:true}));
  const kept=await worker.evaluate(()=>chrome.storage.local.get(null));
  assert.deepEqual(Object.keys(kept).sort(),['blockedDate','blockedTotal','stats']);
  for(const day of Object.values(kept.stats.days)) for(const key of Object.keys(day.channels)) assert.match(key,/^site:[a-z]+$/);
  assert.ok(kept.blockedTotal>0);
  console.log('per-site switches are separate, and only per-site counts are kept');
  const yt='https://www.youtube.com';
  await p.goto(yt+'/watch?v=abcdefghijk');
  await p.locator('html[data-ns-enabled="true"]').waitFor({state:'attached'});
  assert.equal(await p.getByText('Local Shorts shelf').isVisible(),false);
  await options.locator('label:has(#enabled)').click();
  await p.locator('html[data-ns-enabled="false"]').waitFor({state:'attached'});
  assert.equal(await p.getByText('Local Shorts shelf').isVisible(),true);
  await p.goto(yt+'/shorts/abcdefghijk');
  await p.locator('html[data-ns-enabled="false"]').waitFor({state:'attached'});
  assert.equal(p.url(),yt+'/shorts/abcdefghijk');
  console.log('master toggle revealed the shelf and allowed the Shorts route');
  await options.locator('label:has(#enabled)').click();
  await worker.evaluate(async()=>{await chrome.storage.sync.set({hideLinks:false,hideSidebarEntry:false});});
  await p.goto('https://www.instagram.com/example');
  await p.locator('html[data-ns-enabled="true"]').waitFor({state:'attached'});
  await p.locator('#fixture-reels').click();
  const overlay=p.locator('#ns-block-overlay');
  await overlay.waitFor({state:'visible'});
  assert.equal(await overlay.evaluate(el=>getComputedStyle(el).position),'fixed');
  await overlay.getByRole('button',{name:'Allow once (10 min)'}).click();
  await p.waitForURL('https://www.instagram.com/reels/');
  await overlay.waitFor({state:'detached'});
  await p.reload();
  await p.getByRole('heading',{name:'Normal site content'}).waitFor();
  assert.equal(p.url(),'https://www.instagram.com/reels/');
  console.log('strict site CSP: fully styled overlay and allow-once control passed');
  const stats=await browser.newPage();
  await stats.goto(extensionOrigin+'/adapters/chrome/stats/stats.html');
  await stats.getByRole('cell',{name:'YouTube Shorts'}).waitFor();
  if (process.env.SHORTSTOPPER_CAPTURE_DIR) {
    const dir=process.env.SHORTSTOPPER_CAPTURE_DIR;
    for(const [name,pg] of [['options',options],['stats',stats]]) {
      await pg.setViewportSize({width:1280,height:800});
      await pg.screenshot({path:join(dir,name+'.png')});
    }
  }
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Fresh browser install, popup, options and all controls verified');
} finally {await browser?.close();await rm(profile,{recursive:true,force:true});}

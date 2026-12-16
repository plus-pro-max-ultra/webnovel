// Navigation white-screen repro: after bootstrap+publish+redeem, click through
// every navigation path MM could hit and assert no page renders blank.
import puppeteer from 'puppeteer-core';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const base='http://127.0.0.1:8788';
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-dev-shm-usage']});
const newTab=async(tag)=>{
  const p=await (await browser.createBrowserContext()).newPage();
  await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  p.on('pageerror',e=>console.log(`PAGEERROR[${tag}]:`,e.message));
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))console.log(`BROWSER[${tag}]:`,m.text());});
  return p;
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let blanks=0;
async function checkNotWhite(p,label){
  await sleep(420);
  const r=await p.evaluate(()=>{
    const t=(document.body?.innerText||'').trim();
    const main=document.querySelector('#main,#reader,#panel,#bootstrap,.login-wrap,main');
    return {url:location.pathname+location.hash,text:t.length,mount:main?main.childElementCount:-1,
            gate:!!document.querySelector('#nl-gate'),title:document.title};
  });
  const blank=!r.gate&&(r.text<10||(r.mount===0));
  console.log(`${blank?'BLANK':'ok   '} - ${label} :: ${r.url} text=${r.text} mount=${r.mount} gate=${r.gate}`);
  if(blank){blanks++;await p.screenshot({path:`/tmp/nav-blank-${label.replace(/[^a-z0-9]+/gi,'_')}.png`});}
  return r;
}

const txt='第一章　起點\n'+'天色漸暗，旅人走進小鎮。'.repeat(400)+'\n\n第二章　轉折\n'+'雨聲敲著屋簷，她終於明白。'.repeat(400)+'\n\n第三章　歸途\n'+'天亮之前，他們踏上歸途。'.repeat(400)+'\n';
writeFileSync('/tmp/test-book.txt',txt);

// --- setup: bootstrap, publish, invite, redeem (same as e2e-browser) ---
const admin=await newTab('admin');
await admin.goto(base+'/admin.html',{waitUntil:'networkidle0'});
await admin.type('#bootstrapForm input[name=secret]','dev-bootstrap-secret');
await admin.type('#bootstrapForm input[name=username]','站長');
await admin.type('#bootstrapForm input[name=pw]','admin secret pass');
await admin.type('#bootstrapForm input[name=pw2]','admin secret pass');
await admin.type('#bootstrapForm input[name=unlock]','admin book unlock');
await admin.click('#bootstrapForm button');
await admin.waitForSelector('#panel:not([hidden])',{timeout:25000});
const input=await admin.$('#bookFile');
await input.uploadFile('/tmp/test-book.txt');
await input.evaluate(e=>e.dispatchEvent(new Event('change',{bubbles:true})));
await admin.waitForFunction(()=>document.querySelector('#publishBtn')&&!document.querySelector('#publishBtn').disabled,{timeout:9000});
await admin.click('#publishBtn');
await admin.waitForFunction(()=>/已發布/.test(document.querySelector('#pubOut').textContent),{timeout:15000});
await admin.click('#inviteForm button[type=submit]');
await admin.waitForFunction(()=>document.querySelector('#inviteLink').value.includes('#NL1.'),{timeout:7000});
const inviteLink=await admin.$eval('#inviteLink',el=>el.value);

const r=await newTab('reader');
await r.goto(inviteLink,{waitUntil:'networkidle0'});
await r.waitForSelector('#redeem:not([hidden])',{timeout:7000});
await r.type('#redeemForm input[name=username]','小讀者');
await r.type('#redeemForm input[name=pw]','reader pass 789');
await r.type('#redeemForm input[name=pw2]','reader pass 789');
await r.type('#redeemForm input[name=unlock]','reader book unlock');
await r.click('#redeemForm button');
await r.waitForSelector('#recovery:not([hidden])',{timeout:25000});
await r.click('#recoveryDone');
await r.waitForFunction(()=>/^\/shan(?:\.html)?$/.test(location.pathname),{timeout:9000});

// --- navigation matrix ---
await checkNotWhite(r,'landing-shan');
// shan -> book -> reader
await r.waitForSelector('a[href*="book.html#id="]',{timeout:9000});
await r.click('a[href*="book.html#id="]');
await checkNotWhite(r,'book-page');
const bookId=await r.evaluate(()=>decodeURIComponent(location.hash.match(/id=([^&]+)/)[1]));
console.log('book id:',bookId);
await r.waitForSelector('a[href*="reader.html#book="]',{timeout:7000});
await r.click('a[href*="reader.html#book="]');
await r.waitForFunction(()=>document.body?.textContent.includes('天色漸暗'),{timeout:9000});
await checkNotWhite(r,'reader-scroll');
// scroll-mode chapter switch via toc next links: use nextfix? scroll mode has chapter nav at chapter end; use toc sheet
await r.evaluate(()=>{document.getElementById('tocbtn').click();});
await sleep(400);
const tocLinks=await r.$$('#toclist .toc');
console.log('toc links:',tocLinks.length);
if(tocLinks[1]){await tocLinks[1].click();await checkNotWhite(r,'reader-toc-ch2');}
// browser back chain: reader -> book -> shan
await r.goBack({waitUntil:'networkidle0'});await checkNotWhite(r,'back-to-book');
await r.goBack({waitUntil:'networkidle0'});await checkNotWhite(r,'back-to-shan');
await r.goForward({waitUntil:'networkidle0'});await checkNotWhite(r,'fwd-to-book');
await r.goForward({waitUntil:'networkidle0'});await checkNotWhite(r,'fwd-to-reader');
// tab bar pages
for(const [href,label] of [['index.html','shelf'],['shan.html','shan'],['sea.html','sea'],['me.html','me']]){
  await r.goto(base+'/'+href,{waitUntil:'networkidle0'});await checkNotWhite(r,'tab-'+label);
}
// about + privacy + terms + back
await r.goto(base+'/about.html',{waitUntil:'networkidle0'});await checkNotWhite(r,'about');
await r.goto(base+'/privacy.html',{waitUntil:'networkidle0'});await checkNotWhite(r,'privacy');
await r.goto(base+'/terms.html',{waitUntil:'networkidle0'});await checkNotWhite(r,'terms');
await r.goBack({waitUntil:'networkidle0'});await checkNotWhite(r,'back-privacy');
await r.goBack({waitUntil:'networkidle0'});await checkNotWhite(r,'back-about');
// settings page
await r.goto(base+'/settings.html',{waitUntil:'networkidle0'});await checkNotWhite(r,'settings');

// --- paged mode: all three turn styles, page turns and chapter crossings ---
await r.goto(base+'/settings.html',{waitUntil:'networkidle0'});
await r.waitForSelector('[data-key="mode"] [data-v="paged"]',{timeout:7000});
await r.click('[data-key="mode"] [data-v="paged"]');
await sleep(300);
for(const turnStyle of ['slide','cover','curl']){
  await r.goto(base+'/settings.html',{waitUntil:'networkidle0'});
  await r.waitForSelector('[data-key="mode"] [data-v="paged"]',{timeout:7000});
  await r.click('[data-key="mode"] [data-v="paged"]');
  await sleep(250);
  await r.click(`[data-key="turn"] [data-v="${turnStyle}"]`);
  await sleep(250);
  await r.goto(base+'/reader.html#book='+encodeURIComponent(bookId)+'&ch=0&p=0',{waitUntil:'networkidle0'});
  await r.waitForFunction(()=>document.querySelector('#pager .pgl'),{timeout:9000});
  await checkNotWhite(r,`paged-${turnStyle}-open`);
  // turn forward several pages
  for(let i=0;i<3;i++){
    await r.evaluate(()=>{const e=document.getElementById('reader');e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:350,clientY:400,pointerId:1}));e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:350,clientY:400,pointerId:1}));});
    await sleep(720);await checkNotWhite(r,`paged-${turnStyle}-fwd${i}`);
  }
  // tap left zone to go back a page
  await r.evaluate(()=>{const e=document.getElementById('reader');e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:40,clientY:400,pointerId:1}));e.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,clientX:40,clientY:400,pointerId:1}));});
  await sleep(720);await checkNotWhite(r,`paged-${turnStyle}-back1`);
  // nextfix chapter crossing: jump to last page of chapter then nextfix
  await r.evaluate(()=>{const n=document.getElementById('nextfix');if(!n.hidden)n.click();});
  await sleep(720);await checkNotWhite(r,`paged-${turnStyle}-nextfix`);
}
// reader -> back button -> book page
await r.evaluate(()=>document.getElementById('backbtn').click());
await checkNotWhite(r,'reader-backbtn-book');

// --- admin page sections ---
await admin.bringToFront();
await checkNotWhite(admin,'admin-panel-recheck');
{
  const links=await admin.$$eval('a[href]',as=>as.map(a=>a.getAttribute('href')).filter(h=>h&&!h.startsWith('http')).slice(0,10));
  console.log('admin links:',links.join(','));
}

console.log(blanks?`BLANKS FOUND: ${blanks}`:'NO BLANK SCREENS');
await browser.close();
process.exit(blanks?1:0);

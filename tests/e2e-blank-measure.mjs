// Measure blank-window durations on page switches under simulated mobile latency.
import puppeteer from 'puppeteer-core';
import {writeFileSync} from 'node:fs';

const base='http://127.0.0.1:8788';
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-dev-shm-usage']});
const newTab=async(tag)=>{
  const p=await (await browser.createBrowserContext()).newPage();
  await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  p.on('pageerror',e=>console.log(`PAGEERROR[${tag}]:`,e.message));
  return p;
};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// ~1.5 MB book => ~12 ciphertext chunks at 128 KiB
const para='夜色籠罩小鎮，旅人提著燈走過長街，雨後的石板路映著碎光。'.repeat(10);
let txt='';for(let ch=1;ch<=8;ch++){txt+=`第${ch}章　旅途\n`;for(let i=0;i<160;i++)txt+=para+'\n';}
writeFileSync('/tmp/test-book-big.txt',txt);
console.log('book bytes:',Buffer.byteLength(txt));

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
await input.uploadFile('/tmp/test-book-big.txt');
await input.evaluate(e=>e.dispatchEvent(new Event('change',{bubbles:true})));
await admin.waitForFunction(()=>document.querySelector('#publishBtn')&&!document.querySelector('#publishBtn').disabled,{timeout:30000});
await admin.click('#publishBtn');
await admin.waitForFunction(()=>/已發布/.test(document.querySelector('#pubOut').textContent),{timeout:30000});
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
await r.waitForSelector('a[href*="book.html#id="]',{timeout:12000});
const bookId=await r.evaluate(async()=>{const a=document.querySelector('a[href*="book.html#id="]');return a?decodeURIComponent(a.href.match(/id=([^&]+)/)[1]):null;});
console.log('book id:',bookId);

// throttle to mobile-ish latency
await r.emulateNetworkConditions({offline:false,latency:300,downloadThroughput:1.6*1024*1024,uploadThroughput:768*1024});

async function blankMs(url,sel){
  const t0=Date.now();
  await r.goto(url,{waitUntil:'domcontentloaded'});
  for(let i=0;i<80;i++){
    let st;
    try{
      st=await r.evaluate(s=>{
        const el=document.querySelector(s);
        const t=(document.body?.innerText||'').trim();
        const gate=!!document.querySelector('#nl-gate');
        return {n:el?el.childElementCount:-1,t:t.length,gate,url:location.pathname};
      },sel);
    }catch(e){await sleep(150);continue;}
    if(st.gate||st.n>0&&st.t>10)return {ms:Date.now()-t0,...st};
    await sleep(120);
  }
  return {ms:Date.now()-t0,timeout:true};
}

console.log('shelf :',JSON.stringify(await blankMs(base+'/index.html','#wrap')));
console.log('book  :',JSON.stringify(await blankMs(base+'/book.html#id='+encodeURIComponent(bookId),'#wrap')));
console.log('reader:',JSON.stringify(await blankMs(base+'/reader.html#book='+encodeURIComponent(bookId)+'&ch=0','#reader')));
console.log('reader again (warm keys):',JSON.stringify(await blankMs(base+'/reader.html#book='+encodeURIComponent(bookId)+'&ch=1','#reader')));
console.log('shan  :',JSON.stringify(await blankMs(base+'/shan.html','#wrap')));
console.log('me    :',JSON.stringify(await blankMs(base+'/me.html','#wrap')));
await browser.close();
console.log('MEASURE DONE');

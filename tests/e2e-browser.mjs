// Browser-level acceptance at iPhone-ish width: bootstrap, key backup,
// publish a real TXT through the import worker, invite handoff, redeem,
// library render, reading, and progress sync. Run with the dev server up.
import puppeteer from 'puppeteer-core';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const base='http://127.0.0.1:8788';
const browser=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',
  args:['--no-sandbox','--disable-dev-shm-usage']});
const shot=async(page,name)=>{await page.screenshot({path:`/tmp/e2e-${name}.png`});};
const newTab=async()=>{
  const p=await (await browser.createBrowserContext()).newPage();
  await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
  p.on('pageerror',e=>console.log('PAGEERROR:',e.stack));
  p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('Failed to load resource'))console.log('BROWSER:',m.text());});
  return p;
};
let failed=0;const t=(n,f)=>tests.push([n,f]);const tests=[];

const txt='第一章　起點\n'+Array.from({length:100},(_,i)=>`${i+1} 天色漸暗，旅人走進小鎮。`).join('\n')+'\n\n第二章　轉折\n'+'雨聲敲著屋簷，她終於明白。'.repeat(200)+'\n';
writeFileSync('/tmp/test-book.txt',txt);

let adminPage, inviteLink;
t('admin bootstrap via UI (390px)',async()=>{
  adminPage=await newTab();
  await adminPage.goto(base+'/admin.html',{waitUntil:'networkidle0'});
  assert.ok(await adminPage.$('#bootstrap:not([hidden])'),'bootstrap section visible');
  await adminPage.type('#bootstrapForm input[name=secret]','dev-bootstrap-secret');
  await adminPage.type('#bootstrapForm input[name=username]','站長');
  await adminPage.type('#bootstrapForm input[name=pw]','admin secret pass');
  await adminPage.type('#bootstrapForm input[name=pw2]','admin secret pass');
  await adminPage.type('#bootstrapForm input[name=unlock]','admin book unlock');
  await adminPage.click('#bootstrapForm button');
  await adminPage.waitForFunction(()=>document.querySelector('#panel:not([hidden])'),{timeout:20000}).catch(()=>{});
  // bootstrap reloads the page after success
  await adminPage.waitForSelector('#panel:not([hidden])',{timeout:6000});
  await shot(adminPage,'01-admin-panel');
});

t('publish TXT through the real import worker',async()=>{
  const input=await adminPage.$('#bookFile');
  await input.uploadFile('/tmp/test-book.txt');
  console.log('fixture selected:',await input.evaluate(e=>e.files.length));
  await input.evaluate(e=>e.dispatchEvent(new Event('change',{bubbles:true})));
  await adminPage.waitForFunction(()=>document.querySelector('#publishBtn')&&!document.querySelector('#publishBtn').disabled,{timeout:6000});
  await shot(adminPage,'02-parsed');
  await adminPage.click('#publishBtn');
  await adminPage.waitForFunction(()=>/已發布/.test(document.querySelector('#pubOut').textContent),{timeout:9000});
  await shot(adminPage,'03-published');
});

t('admin import explains and enforces unlock, parse, and selection prerequisites',async()=>{
  await adminPage.reload({waitUntil:'networkidle0'});
  await adminPage.waitForFunction(()=>document.querySelector('#keyState').textContent.includes('尚未載入'));
  const panel=()=>adminPage.evaluate(()=>({publish:document.querySelector('#publishBtn').disabled,remove:document.querySelector('#removeBook').disabled,status:document.querySelector('#pubOut').textContent}));
  const writes=[]; const watch=req=>{if(new URL(req.url()).pathname==='/api/admin/publish'&&req.method()!=='GET')writes.push(req.method());};
  adminPage.on('request',watch);
  try{
    const input=await adminPage.$('#bookFile');
    await input.uploadFile('/tmp/test-book.txt');
    await input.evaluate(e=>e.dispatchEvent(new Event('change',{bubbles:true})));
    await adminPage.waitForFunction(()=>document.querySelector('#parseOut').textContent.includes('2 章'));
    const locked=await panel();
    assert.equal(locked.publish,true);assert.equal(locked.remove,true);assert.match(locked.status,/本分頁解鎖/);
    await adminPage.$eval('#publishBtn',b=>b.click());await adminPage.$eval('#removeBook',b=>b.click());
    assert.deepEqual(writes,[]);await shot(adminPage,'03a-import-locked');
    await adminPage.type('#keyInput','admin book unlock'); await adminPage.click('#loadKey');
    await adminPage.waitForSelector('#publishBtn:enabled');
    const unlocked=await panel();
    assert.equal(unlocked.remove,true);assert.match(unlocked.status,/已發布的書/);
    const original=await adminPage.$eval('#replaceBook',e=>e.options[1].value);
    await adminPage.select('#replaceBook',original);
    await adminPage.waitForSelector('#removeBook:enabled');
    adminPage.once('dialog',d=>d.dismiss()); await adminPage.click('#publishBtn');
    assert.deepEqual(writes,[]);assert.equal((await panel()).publish,false);
    await adminPage.select('#replaceBook','');
    await adminPage.click('#publishBtn');
    await adminPage.waitForFunction(()=>document.querySelector('#pubOut').textContent.includes('已發布')&&document.querySelector('#replaceBook').options.length===3);
    const added=await adminPage.$eval('#replaceBook',(e,id)=>[...e.options].find(o=>o.value&&o.value!==id).value,original);
    assert.equal((await panel()).publish,true);
    await adminPage.select('#replaceBook',added);
    const before=writes.length;
    adminPage.once('dialog',d=>d.dismiss());await adminPage.click('#removeBook');assert.equal(writes.length,before);
    adminPage.once('dialog',d=>d.accept());await adminPage.click('#removeBook');
    await adminPage.waitForFunction(()=>document.querySelector('#pubOut').textContent.includes('已從共享書庫移除')&&document.querySelector('#replaceBook').options.length===2);
    assert.deepEqual(writes.slice(before),['POST','POST','POST']);
    const ids=await adminPage.$eval('#replaceBook',e=>[...e.options].map(o=>o.value));assert.deepEqual(ids,['',original]);
    assert.equal((await panel()).remove,true);
  }finally{adminPage.off('request',watch);}
});

t('manual admin unlock carries to the reader only in the same tab',async()=>{
  const ready=async p=>{
    assert.equal(await p.evaluate(()=>NovelLibrary.ready),true);
    assert.equal(await p.evaluate(()=>Boolean(NLC.stateKey)&&!document.querySelector('#nl-gate')),true);
  };
  await adminPage.goto(base+'/login.html',{waitUntil:'domcontentloaded'});
  await adminPage.waitForSelector('#loggedIn:not([hidden])');
  await adminPage.click('#loggedIn a');
  await adminPage.waitForFunction(()=>location.pathname.endsWith('/index')||location.pathname.endsWith('/index.html')||location.pathname==='/');
  await adminPage.waitForFunction(()=>Boolean(window.NLC));
  await ready(adminPage);
  for(const path of ['/shan','/sea','/index','/settings','/me','/shan']){
    await adminPage.goto(base+path,{waitUntil:'domcontentloaded'});
    await ready(adminPage);
  }
  const bookHref=await adminPage.$eval('a[href*="book.html#id="]',a=>a.href);
  await adminPage.goto(bookHref,{waitUntil:'domcontentloaded'});
  await ready(adminPage);
  const readerHref=await adminPage.$eval('a[href*="reader.html#book="]',a=>a.href);
  await adminPage.goto(readerHref,{waitUntil:'domcontentloaded'});
  await ready(adminPage);
  await adminPage.reload({waitUntil:'domcontentloaded'});
  await ready(adminPage);
  await adminPage.waitForSelector('#reader .chapter p');
  const fresh=await adminPage.browserContext().newPage();
  try{
    await fresh.goto(base+'/index',{waitUntil:'domcontentloaded'});
    await fresh.waitForSelector('#nl-gate [name=pw]');
  } finally {await fresh.close();}
  await adminPage.goto(base+'/admin.html',{waitUntil:'domcontentloaded'});
  await adminPage.waitForSelector('#needKey:not([hidden])');
  await adminPage.type('#keyInput','admin book unlock');
  await adminPage.click('#loadKey');
  await adminPage.waitForSelector('#replaceBook:enabled');
});

t('create invite link',async()=>{
  await adminPage.click('#inviteForm button[type=submit]');
  await adminPage.waitForFunction(()=>document.querySelector('#inviteLink').value.includes('#NL1.'),{timeout:7000});
  inviteLink=await adminPage.$eval('#inviteLink',el=>el.value);
  assert.ok(inviteLink.includes('login#NL1.'));
  await adminPage.$eval('#inviteLink', el=>el.value='');
  await shot(adminPage,'04-invite');
});

let readerPage;
t('reader redeems invite, sees recovery code',async()=>{
  readerPage=await newTab();
  await readerPage.goto(inviteLink,{waitUntil:'networkidle0'});
  await readerPage.waitForSelector('#redeem:not([hidden])',{timeout:7000});
  await shot(readerPage,'05-redeem');
  await readerPage.type('#redeemForm input[name=username]','小讀者');
  await readerPage.type('#redeemForm input[name=pw]','reader pass 789');
  await readerPage.type('#redeemForm input[name=pw2]','reader pass 789');
  await readerPage.type('#redeemForm input[name=unlock]','reader book unlock');
  await readerPage.click('#redeemForm button');
  await readerPage.waitForSelector('#recovery:not([hidden])',{timeout:25000});
  const code=await readerPage.$eval('#recoveryCode',el=>el.textContent);
  assert.ok(code.length>10);
  await readerPage.$eval('#recoveryCode', el=>el.textContent='（僅測試）');
  await shot(readerPage,'06-recovery');
  await readerPage.click('#recoveryDone');
  await readerPage.waitForFunction(()=>/^\/shan(?:\.html)?$/.test(location.pathname),{timeout:7000});
});

t('library lists the shared book; reader opens and reads it',async()=>{
  await readerPage.waitForFunction(()=>document.body?.textContent.includes('test-book'),{timeout:6000});
  await shot(readerPage,'07-library');
  const link=await readerPage.waitForSelector('a[href*="book.html#id="]',{timeout:7000});
  await link.click();
  await readerPage.waitForFunction(()=>document.body?.textContent.includes('第一章'),{timeout:9000});
  await shot(readerPage,'08-book');
  const readLink=await readerPage.waitForSelector('a[href*="reader.html#book="]',{timeout:7000});
  await readLink.click();
  await readerPage.waitForFunction(()=>document.body?.textContent.includes('天色漸暗'),{timeout:9000});
  await shot(readerPage,'09-reader');
});

t('progress syncs to server as ciphertext only',async()=>{
  await readerPage.evaluate(()=>window.NLC.pushNow());
  const body=await readerPage.evaluate(async()=>await (await fetch('/api/state?kind=rd-local')).json());
  assert.ok(body.data&&!body.empty,'state blob exists');
  assert.ok(!JSON.stringify(body).includes('test-book')&&!JSON.stringify(body).includes('rd.pos'),'no plaintext titles or keys in stored state');
});

t('reader retries a failed cloud book download',async()=>{
  const url=await readerPage.evaluate(()=>{const u=new URL(location.href);u.searchParams.set("test","retry");return u.href;});
  let chunkRequests=0;
  await readerPage.setRequestInterception(true);
  const intercept=req=>{
    if(new URL(req.url()).pathname!=='/api/library/chunk')return req.continue();
    return ++chunkRequests===1 ? req.abort('failed') : req.continue();
  };
  readerPage.on('request',intercept);
  try{
    await readerPage.goto(url,{waitUntil:'domcontentloaded'});
    await readerPage.waitForSelector('#reader .fail .retry',{timeout:7000});
    assert.equal(chunkRequests,1,'first request failed before retry');
    await readerPage.click('#reader .retry');
    await readerPage.waitForSelector('#reader .chapter p',{timeout:7000});
    assert.equal(chunkRequests,2,'retry issued a new request');
  }finally{
    readerPage.off('request',intercept);
    await readerPage.setRequestInterception(false);
  }
});

t('paged reader resumes at the saved paragraph after cloud download',async()=>{
  const resume=78;
  const url=await readerPage.evaluate(async p=>{
    const book=new URLSearchParams(location.hash.slice(1)).get('book');
    NLState.setItem('rd.settings',JSON.stringify({mode:'paged'}));
    NLState.setItem('rd.pos.'+book,JSON.stringify({ch:0,p}));
    await NLC.pushNow();
    return '/reader?test=resume#book='+encodeURIComponent(book);
  },resume);
  await readerPage.goto(base+url,{waitUntil:'domcontentloaded'});
  await readerPage.waitForSelector(`#pager .cols p[data-p="${resume}"]`,{timeout:7000});
  const layout=await readerPage.evaluate(p=>{
    const viewport=document.querySelector('#reader').getBoundingClientRect();
    const column=document.querySelector('#pager .pgl:not(.measure) .cols');
    const rect=[...column.querySelector(`p[data-p="${p}"]`).getClientRects()][0];
    return {offset:new DOMMatrix(getComputedStyle(column).transform).m41,
      visible:rect.left>=viewport.left && rect.right<=viewport.right+1 && rect.top<viewport.bottom && rect.bottom>viewport.top};
  },resume);
  assert.ok(layout.offset<0,'later paragraph must open on a later page');
  assert.ok(layout.visible,'saved paragraph is in the visible column');
  await shot(readerPage,'09-paged-resume');
});


t('saved settings survive page switches and a single-field edit',async()=>{
  const book=await readerPage.evaluate(()=>new URLSearchParams(location.hash.slice(1)).get('book'));
  await readerPage.goto(base+'/settings?settings-test=seed',{waitUntil:'domcontentloaded'});
  await readerPage.waitForSelector('[data-key=theme] [data-v=dark]');
  for(const control of ['[data-key=theme] [data-v=dark]','[data-key=zoom] [data-v="85"]','[data-key=font] [data-v=serif]','#fu'])await readerPage.click(control);
  await readerPage.evaluate(()=>NLC.pushNow());
  const read=()=>readerPage.evaluate(()=>({prefs:JSON.parse(NLState.getItem('rd.settings')),theme:document.documentElement.dataset.theme,zoom:document.documentElement.style.zoom,font:document.documentElement.dataset.font}));
  // Reproduce an early-shell click while the settings fetch is still pending.
  const pending=await readerPage.evaluateOnNewDocument(()=>{
    const fetchNow=window.fetch.bind(window);
    const resume=new Promise(resolve=>{window.__testReleaseState=resolve;});
    window.fetch=async(path,opts)=>{
      if(String(path)==='/api/state?kind=rd-local')await resume;
      return fetchNow(path,opts);
    };
  });
  try{
    await readerPage.goto(base+'/shan?settings-test=pending',{waitUntil:'domcontentloaded'});
    await readerPage.waitForSelector('#gear:disabled',{timeout:5000});
    await readerPage.evaluate(()=>window.__testReleaseState());
    await readerPage.waitForSelector('#gear:enabled',{timeout:7000});
  }finally{await readerPage.removeScriptToEvaluateOnNewDocument(pending.identifier);}

  const before=(await read()).prefs;
  assert.equal(before.theme,'dark');assert.equal(before.zoom,'85');assert.equal(before.font,'serif');assert.equal(before.mode,'paged');
  for(const path of ['/','/shan','/sea','/me','/book#id='+encodeURIComponent(book),'/settings?settings-test=return']){
    await readerPage.goto(base+path,{waitUntil:'domcontentloaded'});
    await readerPage.evaluate(()=>NovelLibrary.ready);
    const {prefs,...visual}=await read();
    assert.deepEqual(prefs,before,path+' storage');
    assert.deepEqual(visual,{theme:'dark',zoom:'85%',font:'serif'},path+' presentation');
  }
  assert.equal(await readerPage.$eval('[data-key=mode] [aria-pressed=true]',b=>b.dataset.v),'paged');
  assert.equal(await readerPage.$eval('.seg.fs .val',v=>Number(v.textContent)),before.fs);
  await readerPage.click('[data-key=gap] [data-v=loose]');
  await readerPage.evaluate(()=>NLC.pushNow());
  await readerPage.goto(base+'/reader?settings-test=edit#book='+encodeURIComponent(book),{waitUntil:'domcontentloaded'});
  await readerPage.waitForFunction(()=>window.__rd?.S && document.querySelector('#reader .chapter'),{timeout:9000});
  const after=await readerPage.evaluate(()=>__rd.S);
  assert.deepEqual(after,{...before,gap:'loose'});
  await shot(readerPage,'11-settings-preserved');
});

t('new device: same account logs in, library key unlocks with password',async()=>{
  const p2=await newTab();
  await p2.goto(base+'/login.html',{waitUntil:'networkidle0'});
  await p2.type('#loginForm input[name=username]','小讀者');
  await p2.type('#loginForm input[name=pw]','reader pass 789');
  await p2.click('#loginForm button');
  await p2.waitForFunction(()=>/^\/shan(?:\.html)?$/.test(location.pathname),{timeout:6000});
  await p2.waitForSelector('#nl-gate');
  await p2.type('#nl-gate input[name=pw]','reader book unlock');
  await p2.click('#nl-gate button');
  await p2.waitForSelector('a[href*="book.html#id="]',{timeout:7000});
  await shot(p2,'10-second-device');
  await p2.close();
});

let namedPage;
t('named account pending, then activates only as reserved name',async()=>{
  await adminPage.type('#inviteForm [name=accountName]','Named Reader');
  await adminPage.click('#inviteForm button[type=submit]');
  await adminPage.waitForFunction(()=>document.querySelector('#inviteLink').value.includes('#NL1.'),{timeout:7000});
  const link=await adminPage.$eval('#inviteLink',e=>e.value);
  await adminPage.$eval('#inviteLink',e=>e.value='');
  await adminPage.$eval('#inviteForm [name=accountName]',e=>e.value='');
  namedPage=await newTab();
  await namedPage.goto(base+'/login',{waitUntil:'networkidle0'});
  await namedPage.click('details summary');
  await namedPage.type('#inviteCodeForm [name=code]',link.split('#')[1]);
  await namedPage.click('#inviteCodeForm button');
  await namedPage.waitForSelector('#redeem:not([hidden])',{timeout:7000});
  const name=await namedPage.$eval('#redeemForm input[name=username]',el=>[el.value,el.readOnly]);
  assert.deepEqual(name,['Named Reader',true]);
  await namedPage.type('#redeemForm input[name=pw]','named reader login');
  await namedPage.type('#redeemForm input[name=pw2]','named reader login');
  await namedPage.type('#redeemForm input[name=unlock]','named reader unlock');
  await namedPage.click('#redeemForm button');
  await namedPage.waitForSelector('#recovery:not([hidden])',{timeout:15000});
  await namedPage.click('#recoveryDone');
  await namedPage.waitForSelector('a[href*="book.html#id="]',{timeout:7000});
});
t('pause, revoke reader, rotate entire catalog, reauthorize retained account with same private state',async()=>{
  await readerPage.evaluate(async()=>{NLState.setItem('rd.rotation-sentinel','private reading marker');await NLC.pushNow();});
  const prior=await readerPage.evaluate(async()=>(await (await fetch('/api/auth/me')).json()).id);
  adminPage.on('dialog',d=>d.accept());
  await adminPage.click('#pauseLibrary');
  await adminPage.waitForFunction(()=>document.querySelector('#rotateOut').textContent.includes('已暫停'));
  assert.equal(await readerPage.evaluate(async()=>(await fetch('/api/library/catalog')).status),503);
  const revoked=await namedPage.evaluate(async()=>(await (await fetch('/api/auth/me')).json()).id);
  await adminPage.click(`[data-a="${revoked}"]`);
  await adminPage.waitForSelector(`[data-a="${revoked}"][data-act="enable"]`);
  await adminPage.type('#rotateForm input[name=unlock]','admin book unlock');
  await adminPage.click('#rotateForm button');
  await adminPage.waitForFunction(()=>document.querySelector('#rotateOut').textContent.includes('金鑰已更換'),{timeout:15000});
  const rollback=await adminPage.evaluate(async()=>fetch('/api/admin/publish',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'rollback',version:1})}).then(r=>r.status));
  assert.equal(rollback,409);
  const gen=await adminPage.evaluate(async()=>(await (await fetch('/api/library/catalog')).json()).generation);
  assert.equal(gen,2);
  await adminPage.click('#pauseLibrary');
  await adminPage.waitForFunction(()=>document.querySelector('#rotateOut').textContent.includes('已恢復'));
  assert.equal(await namedPage.evaluate(async()=>(await fetch('/api/library/catalog')).status),401);
  assert.equal(await readerPage.evaluate(async()=>(await fetch('/api/library/catalog')).status),403);
  await adminPage.select('#account',prior);
  await adminPage.click('#inviteForm button[type=submit]');
  await adminPage.waitForFunction(()=>document.querySelector('#inviteLink').value.includes('#NL1.'),{timeout:7000});
  const link=await adminPage.$eval('#inviteLink',e=>e.value);
  await adminPage.$eval('#inviteLink',e=>e.value='');
  await readerPage.goto(link,{waitUntil:'networkidle0'});
  await readerPage.waitForSelector('#regrant:not([hidden])',{timeout:7000});
  await readerPage.type('#regrantForm input[name=pw]','reader book unlock');
  await readerPage.click('#regrantForm button');
  await readerPage.waitForSelector('#recovery:not([hidden])',{timeout:15000});
  await readerPage.click('#recoveryDone');
  await readerPage.waitForSelector('a[href*="book.html#id="]',{timeout:7000});
  assert.equal(await readerPage.evaluate(()=>NLC.user.id),prior);
  assert.equal(await readerPage.evaluate(()=>NLC.generation),2);
  assert.equal(await readerPage.evaluate(()=>NLState.getItem('rd.rotation-sentinel')),'private reading marker');
  await readerPage.click('a[href*="book.html#id="]');
  await readerPage.waitForFunction(()=>document.body?.textContent.includes('第一章'),{timeout:10000});
  await shot(readerPage,'11-rotated-book');
  await adminPage.evaluate(()=>window.scrollTo(0,document.querySelector('#rotateForm').getBoundingClientRect().top+window.scrollY-140));
  await shot(adminPage,'12-rotation-complete');
});

for(const [name,fn] of tests){
  try{await fn();console.log('ok -',name);}
  catch(e){failed++;console.log('FAIL -',name,'::',e.message); if(adminPage)console.log(await adminPage.evaluate(()=>['parseOut','pubOut','bootErr'].map(id=>document.getElementById(id)?.textContent)).catch(()=>[]));break;}
}
await browser.close();
console.log(failed?`${failed} FAILED`:`ALL ${tests.length} PASSED`);
process.exit(failed?1:0);

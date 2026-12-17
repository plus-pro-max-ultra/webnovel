// Cloud library bridge: replaces the guest-only local library with the shared
// encrypted library. Loaded after local-library.js on every gated page; it
// chains NovelLibrary.ready so existing pages render only after the session,
// key unlock, catalog, and private state are in place. Full books download on
// demand through NovelLibrary.loadBook so page switches never wait on content.
import {openKeyBundle,openRecoveryBundle,decryptMeta,decryptChunk,encryptState,decryptState,decode,encode,CHUNK_SIZE} from './e2ee.mjs';
window.NL_SERVER=true;
const PUBLIC=new Set(['login.html','admin.html','about.html','privacy.html','terms.html','404.html','']);
const page=()=>{const part=location.pathname.split('/').pop()||'index';return part.includes('.')?part:part+'.html';};
const api=async(path,opt={})=>{
  const r=await fetch(path,{credentials:'same-origin',...opt});
  const ct=r.headers.get('content-type')||'';
  const body=ct.includes('json')?await r.json():await r.arrayBuffer();
  if(!r.ok)throw Object.assign(new Error(body.error||'連線失敗。'),{status:r.status,body});
  return body;
};
const kget=async id=>JSON.parse(sessionStorage.getItem('nl.keys:'+id)||'null');
const kput=async v=>{try{sessionStorage.setItem('nl.keys:'+v.id,JSON.stringify(v));}catch{/* Retry unlock next page. */}};
const kdel=id=>Promise.resolve(sessionStorage.removeItem('nl.keys:'+id));
const NLC=window.NLC={user:null,libKey:null,stateKey:null,generation:0,version:0,metas:new Map(),async pushNow(){await pushState();},async logout(){await api('/api/auth/logout',{method:'POST'}).catch(()=>{});try{await kdel(NLC.user?.username);}catch{}location.href='login.html';}};

function gate(html){
  const el=document.createElement('div');
  el.id='nl-gate';
  el.style.cssText='position:fixed;inset:0;background:var(--bg,#f6f4ef);z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px';
  el.innerHTML=html;
  (document.body||document.documentElement).appendChild(el);
  return el;
}
function promptUnlock(needsRecovery,warning){
  return new Promise(resolve=>{
    const el=gate(`<form method="post" style="max-width:320px;width:100%;display:grid;gap:12px">
      <h1 style="font-size:1.2rem;margin:0">解鎖書庫</h1>
      <p style="margin:0;color:#666">輸入你的解鎖密碼${needsRecovery?'，或改用復原碼':''}。新裝置第一次登入需要這一步。</p>
      <input name="pw" type="password" autocomplete="current-password" placeholder="解鎖密碼" style="padding:10px;font-size:1rem">
      ${needsRecovery?'<input name="rc" placeholder="復原碼（選用）" style="padding:10px;font-size:1rem">':''}
      <button type="submit" style="padding:10px;font-size:1rem">解鎖</button>
      <p data-err style="margin:0;color:#b00;min-height:1.2em"></p></form>`);
    el.querySelector('[data-err]').textContent=warning;
    el.querySelector('form').onsubmit=e=>{
      e.preventDefault();
      const f=new FormData(e.target);
      resolve({el,password:f.get('pw')||'',recovery:f.get('rc')||''});
    };
  });
}
async function unlock(){
  const me=NLC.user;
  const saved=await kget(me.username).catch(()=>null);
  if(saved&&saved.gen===NLC.currentGen){NLC.libKey=decode(saved.lib,32);NLC.stateKey=decode(saved.state,32);NLC.generation=saved.gen;return;}
  const salt=(await api('/api/auth/key')).salt;
  let warning='';
  for(;;){
    const {el,password,recovery}=await promptUnlock(true,warning);
    try{
      const cat=await api('/api/library/catalog').catch(e=>e.status===403?null:Promise.reject(e));
      if(!cat){throw Error('此帳號尚未取得目前書庫的授權。');}
      if(cat.empty){el.remove();NLC.emptyLibrary=true;return;}
      let out;
      if(recovery)out=await openRecoveryBundle(recovery.trim(),cat.recoverySalt,cat.recoveryWrapped);
      else out=await openKeyBundle(password,salt,cat.wrapped);
      NLC.libKey=out.libraryKey;NLC.stateKey=out.stateKey;NLC.generation=out.generation;
      await kput({id:me.username,lib:encode(out.libraryKey),state:encode(out.stateKey),gen:out.generation});
      el.remove();return;
    }catch{el.remove();warning='解鎖失敗，請確認密碼或復原碼。';}
  }
}
async function fetchBook(id){
  const meta=NLC.metas.get(id);
  const total=meta.chunks;
  const parts=await Promise.all(Array.from({length:total},async(_,s)=>{
    const r=await fetch(`/api/library/chunk?book=${encodeURIComponent(id)}&seq=${s}`,{credentials:'same-origin'});
    if(!r.ok)throw new Error('下載失敗。');
    return decryptChunk(NLC.libKey,`${meta.cipherVersion}:${id}:${s}`,{iv:r.headers.get('x-nl-iv'),data:new Uint8Array(await r.arrayBuffer())});
  }));
  const all=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let off=0;for(const p of parts){all.set(p,off);off+=p.length;}
  const book=JSON.parse(new TextDecoder().decode(all));
  book._cloudVersion=NLC.version;
  // Keep decrypted book content in memory only.
  const i=window.BOOKS.findIndex(b=>b.id===id);
  if(i>=0)window.BOOKS.splice(i,1,book);else window.BOOKS.push(book);
  return book;
}
const bookFetches=new Map();
function loadBook(id){
  const have=window.BOOKS.find(b=>b.id===id);
  if(have&&!have._cloudStub)return Promise.resolve(have);
  if(!bookFetches.has(id))bookFetches.set(id,fetchBook(id).finally(()=>bookFetches.delete(id)));
  return bookFetches.get(id);
}
// A page starts empty, then opens only the signed-in account's encrypted state.
// Never migrate unscoped legacy `rd.*` data into a reader's account.
const privateData=new Map(), dirty=new Map();
let pending=false, changed=0, revision=0, timer;
function schedule(k){dirty.set(k,++changed);clearTimeout(timer);timer=setTimeout(pushState,350);}
window.NLState=new Proxy({
  get length(){return privateData.size;},
  key:i=>Array.from(privateData.keys())[i]??null,
  getItem:k=>privateData.get(k)??null,
  setItem(k,v){if(k.startsWith('rd.')&&privateData.get(k)!==String(v)){privateData.set(k,String(v));schedule(k);}},
  removeItem(k){if(privateData.delete(k))schedule(k);},
},{ownKeys:()=>Array.from(privateData.keys()),getOwnPropertyDescriptor:()=>({enumerable:true,configurable:true})});
function snapshotNotice(show){
  let node=document.querySelector('#nl-sync-warning');
  if(!show){node?.remove();return;}
  if(!node){node=document.createElement('p');node.id='nl-sync-warning';node.setAttribute('role','status');node.style.cssText='zoom:var(--nl-prompt-zoom,100%);position:fixed;bottom:96px;left:10%;right:10%;padding:8px;background:#fff3c8;color:#382600;text-align:center;z-index:9990';node.textContent='閱讀資料尚未同步。請保留此頁開啟，恢復連線後會重試。';document.body.append(node);}
}
async function pushState(){
  if(!dirty.size||pending||!NLC.stateKey)return;
  pending=true;
  try{
    for(let tries=0;tries<3;tries++){
      const saving=new Map(dirty);
      const sealed=await encryptState(NLC.stateKey,'rd-local',{v:1,data:Object.fromEntries(privateData)});
      try{
        const out=await api('/api/state',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({kind:'rd-local',revision,account:NLC.user.id,...sealed}),keepalive:sealed.data.length<56000});
        revision=out.revision;
        for(const [k,mark] of saving)if(dirty.get(k)===mark)dirty.delete(k);
        snapshotNotice(false);return;
      }catch(e){if(e.status!==409)throw e;await pullState();}
    }
    snapshotNotice(true);
  }catch{snapshotNotice(true);}finally{pending=false;}
}
async function pullState(){
  const remote=await api('/api/state?kind=rd-local');
  if(remote.empty){revision=0;return;}
  const snap=await decryptState(NLC.stateKey,'rd-local',remote);
  if(snap?.v!==1||!snap.data||Array.isArray(snap.data))throw Error('閱讀資料不符。');
  for(const k of privateData.keys())if(!dirty.has(k))privateData.delete(k);
  for(const [k,v] of Object.entries(snap.data))if(k.startsWith('rd.')&&typeof v==='string'&&!dirty.has(k))privateData.set(k,v);
  revision=remote.revision;
}
setInterval(pushState,30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')pushState();});

async function sync(){
  if(PUBLIC.has(page()))return true;
  const catEarly=api('/api/library/catalog');
  let me;
  try{me=await api('/api/auth/me');}catch{me={loggedIn:false};}
  if(!me.loggedIn){window.NLZoom?.clear();catEarly.catch(()=>{});location.replace('login.html?next='+encodeURIComponent(page()+location.search+location.hash));return false;}
  NLC.user=me;
  document.documentElement.dataset.nlUser=me.username;
  if(me.admin)document.documentElement.dataset.nlAdmin='1';
  const cat=await catEarly;
  if(cat.empty)return true;
  NLC.currentGen=cat.generation;
  await unlock();
  NLC.version=cat.version;
  for(const b of cat.books){
    const meta=await decryptMeta(NLC.libKey,`${b.cipherVersion}:${b.id}`,{iv:b.metaIv,data:decode(b.metaCt)});
    NLC.metas.set(b.id,{...meta,chunks:b.chunks,cipherVersion:b.cipherVersion});
    const stub={id:b.id,title:meta.title,titleSimp:meta.titleSimp,author:meta.author,authorSimp:meta.authorSimp,
      summary:meta.summary||'未提供',cat:meta.cat||'書庫',status:meta.status||'未提供',
      fingerprint:b.id,images:meta.cover?[meta.cover]:[],coverIndex:meta.cover?0:-1,
      chapters:(meta.chapters||[]).map(c=>({title:c.title,titleSimp:c.titleSimp||c.title,paras:[]})),_cloudStub:true};
    const i=window.BOOKS.findIndex(x=>x.id===b.id);
    if(i>=0)window.BOOKS.splice(i,1,stub);else window.BOOKS.push(stub);
  }
  await pullState();
  return true;
}
window.BOOKS=[];
NovelLibrary.loadBook=loadBook;
NovelLibrary.ready=sync().catch(e=>{
  const el=gate('<div><p></p><a href="login.html">返回帳號頁</a></div>');
  el.querySelector('p').textContent=e.status===403?'此帳號尚未取得新版書庫授權。請向站方索取重新開通連結。':e.status===503?'書庫正在維護，請稍後再試。':'無法載入書庫。請稍後再試。';
  return false;
});

import {generateLibraryKey,sealKeyBundle,deriveAccountSecrets,buildInvite,encryptMeta,encryptChunk,newSalt,newRecoveryCode,openKeyBundle,openRecoveryBundle,decryptMeta,decryptChunk,decode,encode,newId,CHUNK_SIZE} from './e2ee.mjs';
const $=s=>document.querySelector(s);
const api=async(path,opt={})=>{
  const r=await fetch(path,{credentials:'same-origin',...opt});
  const ct=r.headers.get('content-type')||'';
  const body=ct.includes('json')?await r.json():await r.arrayBuffer();
  if(!r.ok)throw Object.assign(new Error(body.error||'操作失敗。'),{status:r.status});
  return body;
};
const post=(path,obj)=>api(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(obj)});
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const status=(id,m)=>{$(id).textContent=m;};

// The admin panel keeps its own manually unlocked key in this page's memory.
let libKey=null, keyGeneration=null, adminRecovery=null;
let parsed=null, parseSeq=0, bookBusy=false, bookListReady=false, bookListFailed=false;
function syncImportControls(hint=false){
  const ready=!!libKey&&bookListReady&&!bookBusy;
  const selected=!!$('#replaceBook').value;
  $('#publishBtn').disabled=!ready||!parsed;
  $('#removeBook').disabled=!ready||!selected;
  $('#replaceBook').disabled=!ready;
  $('#bookFile').disabled=bookBusy;
  if(!hint||bookBusy)return;
  const messages=[];
  if(!libKey){messages.push('請先在本分頁解鎖書庫，才能發布或移除書籍。');}
  else if(!bookListReady){messages.push(bookListFailed?bookListError():'正在載入書籍清單。');}
  else{
    if(!parsed)messages.push('要發布，請先選擇並解析 TXT 或 EPUB 檔案。');
    if(!selected)messages.push('要移除，請從「書籍」選擇一本已發布的書。');
  }
  status('#pubOut',messages.join(''));
}
function keyState(){status('#keyState',libKey?'書庫金鑰已載入（僅本分頁）。':'尚未載入書庫金鑰。');$('#needKey').hidden=!!libKey;syncImportControls(true);}
function bookListError(){return '無法載入書籍清單。請重新整理此分頁、解鎖後再試。';}

$('#loadKey').onclick=async()=>{
  try{
    const grant=await api('/api/auth/key');
    const form=$('#keyInput').value;
    const out=$('#recoverKey').checked?await openRecoveryBundle(form,grant.recovery_salt,{iv:grant.recovery_iv,ct:grant.recovery_wrapped_key}):await openKeyBundle(form,grant.salt,{iv:grant.wrap_iv,ct:grant.wrapped_key});
    if(!grant.readerAccount||out.generation!==grant.generation)throw Error('書庫授權不符。');
    libKey=out.libraryKey;keyGeneration=out.generation;
    // A successful manual unlock also unlocks the reader in this tab. Admin
    // actions never read this cache and still require their own in-page key.
    try{sessionStorage.setItem('nl.keys:'+grant.readerAccount,JSON.stringify({lib:encode(out.libraryKey),state:encode(out.stateKey),gen:out.generation}));}catch{/* Storage unavailable: reader may ask again. */}
    $('#keyInput').value='';$('#keyBackup').hidden=false;keyState();
  }catch{status('#keyState','解鎖失敗。請確認解鎖密碼。');return;}
  try{await refreshBooks();syncImportControls(true);}catch{status('#pubOut',bookListError());}
};
$('#downloadKey').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({v:1,note:'小說站書庫金鑰及本次產生的復原碼。請離線保存。',key:encode(libKey),generation:keyGeneration,recovery:adminRecovery})],{type:'application/json'}));
  a.download='novel-library-key.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
};

// One-time bootstrap: admin account + first generation + admin's own grant.
$('#bootstrapForm').onsubmit=async e=>{
  e.preventDefault();status('#bootErr','');
  const f=new FormData(e.target);
  const pw=String(f.get('pw')), pw2=String(f.get('pw2')), unlockSecret=String(f.get('unlock'));
  if(unlockSecret.length<12||pw===unlockSecret){status('#bootErr','請設定至少 12 字且不同於登入密碼的解鎖密碼。');return;}
  if(pw.length<12){status('#bootErr','密碼至少 12 個字元。');return;}
  if(pw!==pw2){status('#bootErr','兩次輸入的密碼不一致。');return;}
  try{
    const salt=newSalt();
    libKey=generateLibraryKey();keyGeneration=1;adminRecovery=newRecoveryCode();
    const sealed=await sealKeyBundle(pw,adminRecovery,libKey,keyGeneration,{salt,unlockSecret});
    await post('/api/admin/bootstrap',{...sealed,secret:String(f.get('secret')),username:String(f.get('username')).trim()});
    $('#keyInput').value='';$('#keyBackup').hidden=false;keyState();
    $('#bootstrap').hidden=true;$('#panel').hidden=false;
    status('#pubOut','管理帳號已建立。請下載金鑰備份並離線保存。');
    await Promise.all([refreshInvites(),refreshAccounts(),refreshPubs(),refreshBooks().catch(()=>status('#pubOut',bookListError()))]);
  }catch(e2){status('#bootErr',e2.message);}
};

// Publish: parse with the existing import worker, encrypt, upload, commit.
$('#replaceBook').onchange=()=>syncImportControls(true);
$('#bookFile').onchange=async e=>{
  const seq=++parseSeq;
  parsed=null;syncImportControls();status('#parseOut','解析中…');
  const file=e.target.files[0];if(!file){status('#parseOut','');syncImportControls(true);return;}
  try{
    const book=await new Promise((res,rej)=>{
      const w=new Worker('import-worker.js');
      const t=setTimeout(()=>{w.terminate();rej(new Error('解析逾時。'));},90000);
      w.onmessage=({data})=>{clearTimeout(t);w.terminate();data.error?rej(new Error(data.error)):res(data.book);};
      w.onerror=()=>{clearTimeout(t);w.terminate();rej(new Error('讀取程式無法啟動。'));};
      w.postMessage(file);
    });
    if(seq!==parseSeq)return;
    parsed=book;
    const chars=parsed.chapters.reduce((n,c)=>n+c.paras.reduce((m,s)=>m+s.length,0),0);
    status('#parseOut',`《${parsed.title}》 ${parsed.author} · ${parsed.chapters.length} 章 · 約 ${chars} 字`);
    syncImportControls(true);
  }catch(e2){if(seq===parseSeq){status('#parseOut',e2.message);syncImportControls(true);}}
};
$('#publishBtn').onclick=async()=>{
  if($('#publishBtn').disabled)return;
  const target=$('#replaceBook').value;
  if(target&&!confirm('取代這本書？若章節順序變動，原閱讀位置可能不對。'))return;
  bookBusy=true;syncImportControls();status('#pubOut','正在加密並發布…');
  try{
    const {version,generation}=await post('/api/admin/publish',{action:'begin',generation:keyGeneration});
    if(target)await post('/api/admin/publish',{action:'remove',version,bookId:target});
    const bookId=target||newId();
    const bytes=new TextEncoder().encode(JSON.stringify({...parsed,id:bookId,cat:'共享書庫',status:'已提供'}));
    const chunks=Math.ceil(bytes.length/CHUNK_SIZE);
    const cover=parsed.coverIndex>=0?parsed.images[parsed.coverIndex]:null;
    const meta={title:parsed.title,titleSimp:parsed.titleSimp,author:parsed.author,authorSimp:parsed.authorSimp,
      summary:parsed.summary,cat:'共享書庫',status:'已提供',
      cover:cover&&cover.length<200000?cover:null,
      chapters:parsed.chapters.map(c=>({title:c.title,titleSimp:c.titleSimp}))};
    const sm=await encryptMeta(libKey,`${version}:${bookId}`,meta);
    await api(`/api/admin/publish?kind=entry&version=${version}`,{method:'PUT',headers:{'content-type':'application/json'},
      body:JSON.stringify({bookId,metaIv:sm.iv,metaCt:encode(sm.data),chunkCount:chunks})});
    for(let s=0;s<chunks;s++){
      const sealed=await encryptChunk(libKey,`${version}:${bookId}:${s}`,bytes.subarray(s*CHUNK_SIZE,(s+1)*CHUNK_SIZE));
      await api(`/api/admin/publish?kind=chunk&version=${version}&book=${bookId}&seq=${s}&iv=${sealed.iv}`,{method:'PUT',headers:{'content-type':'application/octet-stream'},body:sealed.data});
      status('#pubOut',`上傳中 ${s+1}/${chunks}`);
    }
    await post('/api/admin/publish',{action:'commit',version});
    keyGeneration=generation;
    const message=`《${parsed.title}》已發布（版本 ${version}）。`;
    parsed=null;++parseSeq;$('#bookFile').value='';status('#parseOut','');
    await refreshAfterBookAction(message);
  }catch(e2){status('#pubOut','發布失敗：'+e2.message);}
  finally{bookBusy=false;syncImportControls();}
};

async function refreshBooks(){
  if(!libKey)return;
  bookListReady=false;bookListFailed=false;syncImportControls();
  try{
    const cat=await api('/api/library/catalog');
    const options=[new Option('新增書籍','')];
    if(!cat.empty)for(const b of cat.books){
      const info=await decryptMeta(libKey,`${b.cipherVersion}:${b.id}`,{iv:b.metaIv,data:decode(b.metaCt)});
      options.push(new Option(info.title,b.id));
    }
    $('#replaceBook').replaceChildren(...options);
    bookListReady=true;
  }catch(e){bookListFailed=true;throw e;}
  finally{syncImportControls();}
}
async function refreshAfterBookAction(message){
  status('#pubOut',message);
  const [books,pubs]=await Promise.allSettled([refreshBooks(),refreshPubs()]);
  if(books.status==='rejected')status('#pubOut',message+bookListError());
  else if(pubs.status==='rejected')status('#pubOut',message+'無法更新版本列表，請重新整理查看。');
}
$('#removeBook').onclick=async()=>{
  if($('#removeBook').disabled)return;
  const bookId=$('#replaceBook').value;
  if(!confirm('從共享書庫移除這本書？無法收回讀者先前解密的副本。'))return;
  bookBusy=true;syncImportControls();status('#pubOut','正在移除所選書籍…');
  try{
    const {version}=await post('/api/admin/publish',{action:'begin',generation:keyGeneration});
    await post('/api/admin/publish',{action:'remove',version,bookId});
    await post('/api/admin/publish',{action:'commit',version});
    await refreshAfterBookAction('已從共享書庫移除。');
  }catch(e){status('#pubOut','移除失敗：'+e.message);}
  finally{bookBusy=false;syncImportControls();}
};

// Invites.
async function refreshInvites(){
  const {invites}=await api('/api/admin/invite');
  $('#inviteList').innerHTML=invites.map(i=>`<tr><td>${esc(i.id.slice(0,8))}</td><td>第 ${i.generation} 代</td><td>${esc(i.bound||'新帳號')}</td><td>${i.used_count}/${i.max_uses}</td><td>${esc(i.expires_at.slice(0,16).replace('T',' '))}</td><td>${i.revoked_at?'已撤銷':''}</td><td>${i.revoked_at?'':`<button data-rv="${i.id}">撤銷</button>`}</td></tr>`).join('')||'<tr><td colspan=7>尚無邀請</td></tr>';
  for(const b of document.querySelectorAll('[data-rv]'))b.onclick=async()=>{await api('/api/admin/invite',{method:'DELETE',headers:{'content-type':'application/json'},body:JSON.stringify({inviteId:b.dataset.rv})});refreshInvites();};
}
$('#inviteForm').onsubmit=async e=>{
  e.preventDefault();status('#inviteOut','');
  $('#inviteLink').value='';$('#inviteCode').value='';$('#inviteCode').hidden=true;
  if(!libKey){status('#inviteOut','請先載入書庫金鑰。');return;}
  const f=new FormData(e.target);
  try{
    const gen=(await api('/api/library/catalog').catch(()=>null));
    const generation=gen&&gen.generation?gen.generation:Number(f.get('generation'))||1;
    const inv=await buildInvite(libKey,generation);
    await post('/api/admin/invite',{...inv.serverPart,
      expiresAt:new Date(Date.now()+Number(f.get('hours'))*3600e3).toISOString(),
      maxUses:Number(f.get('uses'))||1,accountId:f.get('account')||undefined,accountName:String(f.get('accountName')||'').trim()||undefined});
    const link=`${location.origin}/login#${inv.handoff}`;
    $('#inviteLink').value=link;
    status('#inviteOut','邀請已建立。連結只顯示在這裡，請用可信管道直接傳給本人：');
    await Promise.all([refreshInvites(),refreshAccounts()]);
  }catch(e2){status('#inviteOut',e2.message);}
};
$('#copyInvite').onclick=()=>{$('#inviteLink').select();document.execCommand('copy');};
$('#showInviteCode').onclick=()=>{
  const code=$('#inviteLink').value.split('#')[1];
  if(!code)return;
  const field=$('#inviteCode');field.value=code;field.hidden=false;field.select();
};

// Accounts.
async function refreshAccounts(){
  const {accounts}=await api('/api/admin/accounts');
  window.__accounts=accounts;
  $('#accountList').innerHTML=accounts.map(a=>`<tr><td>${esc(a.username)}</td><td>${a.is_admin?'管理員':''}</td><td>${a.disabled_at?'已停用':a.pending?'等待開通':'使用中'}</td><td>${esc(a.grants||'—')}</td><td>${a.is_admin?'':`<button data-a="${a.id}" data-act="${a.disabled_at?'enable':'disable'}">${a.disabled_at?'恢復':'停用'}</button>`}</td></tr>`).join('');
  const sel=$('#account');sel.innerHTML='<option value="">（新帳號邀請）</option>'+accounts.filter(a=>!a.is_admin&&!a.disabled_at).map(a=>`<option value="${a.id}">${a.pending?'重發開通連結：':'重發授權：'}${esc(a.username)}</option>`).join('');
  for(const b of document.querySelectorAll('[data-a]'))b.onclick=async()=>{
    if(b.dataset.act==='disable'&&!confirm('停用後此帳號立即無法登入或下載；已下載到他裝置的內容無法收回。確定停用？'))return;
    await post('/api/admin/accounts',{accountId:b.dataset.a,action:b.dataset.act});refreshAccounts();
  };
}

// Owner-only key change. Upload a complete new generation before an atomic switch.
// Readers keep their accounts and state keys; they are invited back individually.
$('#rotateForm').onsubmit=async e=>{
  e.preventDefault();
  const fields=new FormData(e.target), unlock=String(fields.get('unlock'));
  if(!confirm('確定更換書庫金鑰？完成後須逐一重新授權讀者；其帳號及閱讀資料會保留。'))return;
  const button=e.target.querySelector('button[type=submit]');button.disabled=true;
  let staged=null;
  try{
    const catalog=await api('/api/library/catalog');
    if(catalog.empty)throw Error('尚無已發布書庫，不必換鑰。');
    const grant=await api('/api/auth/key');
    const current=await openKeyBundle(unlock,grant.salt,{iv:grant.wrap_iv,ct:grant.wrapped_key});
    if(current.generation!==catalog.generation)throw Error('書庫已更新，請重新登入。');
    const {next,pending}=await api('/api/admin/rotate');
    if(pending)throw Error('已有待處理換鑰，請先取消舊草稿。');
    const nextKey=generateLibraryKey(), recovery=newRecoveryCode();
    const sealed=await sealKeyBundle(unlock,recovery,nextKey,next,{salt:grant.salt,stateKey:current.stateKey});
    const {generation}=await post('/api/admin/rotate',{action:'create',generation:next,wrapped:sealed.wrapped,recoverySalt:sealed.recoverySalt,recoveryWrapped:sealed.recoveryWrapped});
    staged=generation;
    const {version}=await post('/api/admin/publish',{action:'begin',generation});
    for(const [i,b] of catalog.books.entries()){
      const bookId=b.id;
      const meta=await decryptMeta(current.libraryKey,`${b.cipherVersion}:${bookId}`,{iv:b.metaIv,data:decode(b.metaCt)});
      const sm=await encryptMeta(nextKey,`${version}:${bookId}`,meta);
      await api(`/api/admin/publish?kind=entry&version=${version}`,{method:'PUT',headers:{'content-type':'application/json'},
        body:JSON.stringify({bookId,metaIv:sm.iv,metaCt:encode(sm.data),chunkCount:b.chunks})});
      for(let seq=0;seq<b.chunks;seq++){
        const r=await fetch(`/api/library/chunk?book=${encodeURIComponent(bookId)}&seq=${seq}`,{cache:'no-store'});
        if(!r.ok)throw Error('讀取舊版本失敗，正式書庫未切換。');
        const data=await decryptChunk(current.libraryKey,`${b.cipherVersion}:${bookId}:${seq}`,{iv:r.headers.get('x-nl-iv'),data:new Uint8Array(await r.arrayBuffer())});
        const wrapped=await encryptChunk(nextKey,`${version}:${bookId}:${seq}`,data);
        await api(`/api/admin/publish?kind=chunk&version=${version}&book=${bookId}&seq=${seq}&iv=${wrapped.iv}`,{method:'PUT',headers:{'content-type':'application/octet-stream'},body:wrapped.data});
        status('#rotateOut',`正在加密第 ${i+1}/${catalog.books.length} 本書，分塊 ${seq+1}/${b.chunks}。`);
      }
    }
    await post('/api/admin/publish',{action:'commit',version});
    libKey=nextKey;keyGeneration=generation;adminRecovery=recovery;staged=null;
    $('#keyBackup').hidden=false;keyState();
    status('#rotateOut','金鑰已更換。請下載新版金鑰備份，並為保留的讀者重發授權。舊邀請已撤銷。');
    await Promise.all([refreshBooks(),refreshPubs(),refreshInvites(),refreshAccounts()]);
  }catch(error){
    // If the network dropped after commit, check whether this generation is still staging.
    if(staged){
      const state=await api('/api/admin/rotate').catch(()=>null);
      if(state?.pending===staged){await post('/api/admin/rotate',{action:'abort',generation:staged}).catch(()=>{});}
    }
    status('#rotateOut',error.message+' 若連線中斷，請先重新載入，確認使用中的金鑰代再重試。');
  }finally{e.target.reset();button.disabled=false;}
};
$('#abortRotation').onclick=async()=>{
  try{
    const {pending}=await api('/api/admin/rotate');
    if(!pending){status('#rotateOut','沒有換鑰草稿。');return;}
    if(!confirm('刪除未發布的換鑰草稿？使用中的書庫不會變更。'))return;
    await post('/api/admin/rotate',{action:'abort',generation:pending});
    status('#rotateOut','已取消換鑰草稿。');
  }catch(e){status('#rotateOut',e.message);}
};
$('#pauseLibrary').onclick=async()=>{
  const current=await api('/api/admin/rotate');
  const paused=!current.paused;
  if(!confirm(paused?'暫停一般讀者下載？已下載的副本無法收回。':'恢復一般讀者的書庫存取？'))return;
  await post('/api/admin/rotate',{action:paused?'pause':'resume'});
  status('#rotateOut',paused?'已暫停一般讀者存取。':'已恢復一般讀者存取。');
};

// Publications / rollback.
async function refreshPubs(){
  const {publications}=await api('/api/admin/publish');
  const active=publications.find(p=>p.live)?.generation;
  $('#pubList').innerHTML=publications.map(p=>`<tr><td>v${p.version}</td><td>第 ${p.generation} 代</td><td>${p.books} 本</td><td>${Math.round(p.bytes/1024)} KB</td><td>${p.live?'使用中':''}</td><td>${p.live||!p.committed?'':p.generation!==active?'舊金鑰代':`<button data-rb="${p.version}">回退到此版</button>`}</td></tr>`).join('')||'<tr><td colspan=6>尚無版本</td></tr>';
  for(const b of document.querySelectorAll('[data-rb]'))b.onclick=async()=>{
    if(!confirm(`回退到 v${b.dataset.rb}？目前使用中版本會保留，可再回退。`))return;
    await post('/api/admin/publish',{action:'rollback',version:Number(b.dataset.rb)});refreshPubs();
  };
}

(async()=>{
  const me=await api('/api/auth/me').catch(()=>({loggedIn:false}));
  if(!me.loggedIn||!me.admin){
    // No admin session: show bootstrap only when no admin exists yet.
    $('#bootstrap').hidden=false;$('#panel').hidden=true;
    return;
  }
  $('#bootstrap').hidden=true;$('#panel').hidden=false;
  keyState();refreshInvites();refreshAccounts();refreshPubs();
})();

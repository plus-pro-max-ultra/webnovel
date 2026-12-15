import {splitInvite,unwrapInvite,sealKeyBundle,deriveAccountSecrets,openKeyBundle,openRecoveryBundle,newRecoveryCode,decode,encode} from './e2ee.mjs';
const $=s=>document.querySelector(s);
const api=async(path,opt={})=>{
  const r=await fetch(path,{credentials:'same-origin',...opt});
  const body=await r.json().catch(()=>({}));
  if(!r.ok)throw Object.assign(new Error(body.error||'連線失敗。'),{status:r.status});
  return body;
};
const show=id=>{for(const el of document.querySelectorAll('main>section'))el.hidden=el.id!==id;};
const err=(id,m)=>{$(id).textContent=m||'';};
function storeKeys(username,out){
  try{sessionStorage.setItem('nl.keys:'+username,JSON.stringify({lib:encode(out.libraryKey),state:encode(out.stateKey),gen:out.generation}));}
  catch{/* Ciphertext can still be reopened after login. Do not lose the displayed recovery code. */}
}
const next=()=>{const loc=new URLSearchParams(location.search).get('next')||'';return /^(?:index|shan|sea|book|reader|settings|me|admin)\.html(?:[?#]|$)/.test(loc)?loc:'shan.html';};
async function loginFlow(username,password,redirect=true){
  const salt=(await api('/api/auth/salt?username='+encodeURIComponent(username))).salt;
  const sec=await deriveAccountSecrets(password,decode(salt,16));
  const r=await api('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username,verifier:encode(sec.verifier)})});
  if(redirect)location.href=r.admin&&next()==='shan.html'?'admin.html':next();
  return r;
}
$('#loginForm').onsubmit=async e=>{
  e.preventDefault();err('#loginErr');
  const f=new FormData(e.target);
  try{await loginFlow(String(f.get('username')).trim(),String(f.get('pw')));}
  catch(e2){err('#loginErr',e2.message);}
};
$('#inviteCodeForm').onsubmit=e=>{
  e.preventDefault();
  const code=String(new FormData(e.target).get('code')||'').trim();
  try{splitInvite(code);location.replace('/login#'+code);location.reload();}
  catch{err('#loginErr','邀請碼格式不符。');}
};
let pending=null; const hasInvite=Boolean(location.hash); // invite context held only in this tab's memory
(async()=>{
  const hash=location.hash.slice(1);
  if(!hash){show('login');return;}
  history.replaceState(null,'',location.pathname+location.search); // fragment never leaves the tab
  try{
    const part=splitInvite(hash);
    const info=await api('/api/redeem/info',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({claim:part.claim})});
    const {libraryKey,generation}=await unwrapInvite(part,{envelope:info.envelope,envelopeIv:info.envelopeIv,generation:info.generation});
    pending={claim:part.claim,libraryKey,generation,mode:info.mode};
    if(info.mode==='regrant'){
      const me=await api('/api/auth/me').catch(()=>({loggedIn:false}));
      if(!me.loggedIn){show('regrantLogin');return;}
      pending.username=me.username;show('regrant');return;
    }
    if(info.mode==='activate'){
      const field=$('#redeemForm [name=username]');field.value=info.username;field.readOnly=true;
    }
    show('redeem');
  }catch(e){err('#loginErr','邀請無效或已失效。');show('login');}
})();
function recoveryScreen(code,done){
  $('#recoveryCode').textContent=code;
  show('recovery');
  $('#recoveryDone').onclick=()=>location.href=done||'shan.html';
}
$('#redeemForm').onsubmit=async e=>{
  e.preventDefault();err('#redeemErr');
  const f=new FormData(e.target), pw=String(f.get('pw')), pw2=String(f.get('pw2')), username=String(f.get('username')).trim(), unlockSecret=String(f.get('unlock'));
  if(unlockSecret.length<12||pw===unlockSecret){err('#redeemErr','請設定至少 12 字且不同於登入密碼的解鎖密碼。');return;}
  if(pw.length<12){err('#redeemErr','密碼至少 12 個字元。');return;}
  if(pw!==pw2){err('#redeemErr','兩次輸入的密碼不一致。');return;}
  try{
    const recovery=newRecoveryCode();
    const sealed=await sealKeyBundle(pw,recovery,pending.libraryKey,pending.generation,{unlockSecret});
    await api('/api/redeem',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
      claim:pending.claim,username,salt:sealed.salt,verifier:sealed.verifier,wrapped:sealed.wrapped,
      recoverySalt:sealed.recoverySalt,recoveryWrapped:sealed.recoveryWrapped})});
    await storeKeys(username.toLowerCase(),{libraryKey:pending.libraryKey,generation:pending.generation,stateKey:(await openKeyBundle(unlockSecret,sealed.salt,sealed.wrapped)).stateKey});
    recoveryScreen(recovery);
  }catch(e2){err('#redeemErr',e2.message);}
};
$('#regrantForm').onsubmit=async e=>{
  e.preventDefault();err('#regrantErr');
  const f=new FormData(e.target), unlock=String(f.get('pw'));
  try{
    const me=await api('/api/auth/me');
    const old=await api('/api/auth/key');
    const prior=await openKeyBundle(unlock,old.salt,{iv:old.wrap_iv,ct:old.wrapped_key});
    const recovery=newRecoveryCode();
    const sealed=await sealKeyBundle(unlock,recovery,pending.libraryKey,pending.generation,{salt:old.salt,stateKey:prior.stateKey});
    await api('/api/redeem/reissue',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({
      claim:pending.claim,wrapped:sealed.wrapped,recoverySalt:sealed.recoverySalt,recoveryWrapped:sealed.recoveryWrapped})});
    storeKeys(me.username,{libraryKey:pending.libraryKey,generation:pending.generation,stateKey:prior.stateKey});
    recoveryScreen(recovery);
  }catch{err('#regrantErr','重新授權失敗。請確認原本的解鎖密碼。');}
};
$('#regrantLoginForm').onsubmit=async e=>{
  e.preventDefault();err('#regrantLoginErr');
  const f=new FormData(e.target);
  try{await loginFlow(String(f.get('username')).trim(),String(f.get('pw')),false);show('regrant');}
  catch(e2){err('#regrantLoginErr',e2.message);}
};
(async()=>{
  const me=await api('/api/auth/me').catch(()=>({loggedIn:false}));
  if(me.loggedIn&&!hasInvite){
    $('#who').textContent=me.username+(me.admin?'（管理員）':'');
    show('loggedIn');
    $('#logout').onclick=async()=>{await api('/api/auth/logout',{method:'POST'});for(const k of Object.keys(sessionStorage))if(k.startsWith('nl.keys:'))sessionStorage.removeItem(k);location.href='login';};
  }
})();

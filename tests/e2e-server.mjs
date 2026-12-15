// End-to-end test against `wrangler pages dev` with local D1.
// Covers the full v1.7 flow: bootstrap, key handoff, publish, reading,
// private state, disable/re-enable, re-grant, rollback, and negative paths.
import assert from 'node:assert/strict';
import {generateLibraryKey,encryptChunk,decryptChunk,encryptMeta,decryptMeta,sealKeyBundle,openKeyBundle,buildInvite,splitInvite,unwrapInvite,encryptState,decryptState,newRecoveryCode,deriveAccountSecrets,encode,decode,newSalt} from '../src/e2ee.mjs';

const base=process.env.BASE||'http://127.0.0.1:8788';
const jars={};
async function call(who,method,path,body,raw){
  const res=await fetch(base+path,{method,
    headers:{origin:new URL(base).origin,...(body!==undefined&&!raw?{'content-type':'application/json'}:{}),...(jars[who]?{cookie:jars[who]}:{})},
    body:raw?body:body!==undefined?JSON.stringify(body):undefined});
  const set=res.headers.get('set-cookie');
  if(set){const m=/nv_session=([A-Za-z0-9_-]+)/.exec(set);if(m&&m[1]!=='gone')jars[who]=`nv_session=${m[1]}`;else if(m)delete jars[who];}
  const ct=res.headers.get('content-type')||'';
  return {status:res.status,body:ct.includes('json')?await res.json():new Uint8Array(await res.arrayBuffer()),headers:res.headers};
}
const t=(name,fn)=>tests.push([name,fn]);
const tests=[];

let libKey=generateLibraryKey();
t('bootstrap admin (once only), login, me',async()=>{
  const salt=newSalt();
  const sealed=await sealKeyBundle('admin pass 123',newRecoveryCode(),libKey,1,{salt});
  let r=await call('admin','POST','/api/admin/bootstrap',{secret:'dev-bootstrap-secret',username:'Admin One',...sealed});
  assert.equal(r.status,200,JSON.stringify(r.body));
  r=await call('x','POST','/api/admin/bootstrap',{secret:'dev-bootstrap-secret',username:'second',salt:newSalt(),verifier:'x'});
  assert.equal(r.status,409);
  r=await call('y','POST','/api/admin/bootstrap',{secret:'wrong',username:'third',salt:newSalt(),verifier:'x'});
  assert.equal(r.status,403);
  r=await call('admin','GET','/api/auth/me');
  assert.equal(r.body.username,'admin one');assert.equal(r.body.admin,true);assert.ok(r.body.id);
});


t('bootstrap atomically installs the first admin grant',async()=>{
  const {body}=await call('admin','GET','/api/auth/key');
  assert.equal(body.generation,1);
  const out=await openKeyBundle('admin pass 123',body.salt,{iv:body.wrap_iv,ct:body.wrapped_key});
  assert.deepEqual(out.libraryKey,libKey);
});
let invite,claimSecret;
t('admin builds invite; server never sees claim or unwrap secret',async()=>{
  invite=await buildInvite(libKey,1);
  const r=await call('admin','POST','/api/admin/invite',{...invite.serverPart,expiresAt:new Date(Date.now()+3600e3).toISOString(),maxUses:1});
  assert.equal(r.status,200,JSON.stringify(r.body));
  claimSecret=splitInvite(invite.handoff);
});

t('publish draft -> commit -> activate; chunk round trip byte-exact',async()=>{
  let r=await call('admin','POST','/api/admin/publish',{action:'begin',generation:1});
  assert.equal(r.body.version,1);
  const meta={title:'測試之書',author:'作者',chapters:[{t:'第一章'}]};
  const sealedMeta=await encryptMeta(libKey,'1:bk1',meta);
  r=await call('admin','PUT','/api/admin/publish?kind=entry&version=1',{bookId:'bk1',metaIv:sealedMeta.iv,metaCt:encode(sealedMeta.data),chunkCount:2});
  assert.equal(r.status,200);
  const c1=new TextEncoder().encode('第一章　開始'.repeat(1000));
  const c2=new TextEncoder().encode('第一章　結束');
  const s1=await encryptChunk(libKey,'1:bk1:0',c1), s2=await encryptChunk(libKey,'1:bk1:1',c2);
  r=await call('admin','PUT',`/api/admin/publish?kind=chunk&version=1&book=bk1&seq=0&iv=${s1.iv}`,s1.data,true);
  assert.equal(r.status,200);
  // commit must fail while a chunk is missing
  r=await call('admin','POST','/api/admin/publish',{action:'commit',version:1});
  assert.equal(r.status,409);
  r=await call('admin','PUT',`/api/admin/publish?kind=chunk&version=1&book=bk1&seq=1&iv=${s2.iv}`,s2.data,true);
  r=await call('admin','POST','/api/admin/publish',{action:'commit',version:1});
  assert.deepEqual(r.body,{ok:true,live:1});
  globalThis.__plain={c1,c2,meta};
});

t('reader redeem: invite opens only with fragment secrets; one use only',async()=>{
  let r=await call('r','POST','/api/redeem/info',{claim:claimSecret.claim});
  assert.equal(r.status,200);
  const {libraryKey}=await unwrapInvite(claimSecret,{envelope:r.body.envelope,envelopeIv:r.body.envelopeIv,generation:r.body.generation});
  assert.deepEqual(libraryKey,libKey);
  const sealed=await sealKeyBundle('reader pw 456',newRecoveryCode(),libKey,1);
  r=await call('reader','POST','/api/redeem',{claim:claimSecret.claim,username:'Reader One',salt:sealed.salt,verifier:sealed.verifier,wrapped:sealed.wrapped,recoverySalt:sealed.recoverySalt,recoveryWrapped:sealed.recoveryWrapped});
  assert.equal(r.status,200,JSON.stringify(r.body));
  r=await call('r2','POST','/api/redeem',{claim:claimSecret.claim,username:'Reader Two',salt:sealed.salt,verifier:sealed.verifier,wrapped:sealed.wrapped,recoverySalt:sealed.recoverySalt,recoveryWrapped:sealed.recoveryWrapped});
  assert.equal(r.status,410); // consumed
  const denied=await call('admin','GET','/api/admin/accounts');
  assert.ok(!denied.body.accounts.some(a=>a.username==='Reader Two'));
  r=await call('r3','POST','/api/redeem/info',{claim:encode(crypto.getRandomValues(new Uint8Array(32)))});
  assert.equal(r.status,404);
});

t('reader reads catalog and chunks; meta+content decrypt byte-exact',async()=>{
  const r=await call('reader','GET','/api/library/catalog');
  assert.equal(r.status,200,JSON.stringify(r.body));
  assert.equal(r.body.books.length,1);
  const meta=await decryptMeta(libKey,'1:'+r.body.books[0].id,{iv:r.body.books[0].metaIv,data:decode(r.body.books[0].metaCt)});
  assert.deepEqual(meta,globalThis.__plain.meta);
  const c=await call('reader','GET','/api/library/chunk?book=bk1&seq=0');
  assert.equal(c.status,200);
  const plain=await decryptChunk(libKey,'1:bk1:0',{iv:c.headers.get('x-nl-iv'),data:c.body});
  assert.deepEqual(plain,globalThis.__plain.c1);
});

t('anonymous and non-admin are refused; reader cannot publish',async()=>{
  let r=await call('anon','GET','/api/library/catalog');
  assert.equal(r.status,401);
  r=await call('reader','POST','/api/admin/publish',{action:'begin'});
  assert.equal(r.status,403);
  r=await call('reader','GET','/api/admin/accounts');
  assert.equal(r.status,403);
});

t('fresh login returns key grant; wrong password refused',async()=>{
  const salt=(await call('u','GET','/api/auth/salt?username=reader one')).body.salt;
  const sec=await deriveAccountSecrets('reader pw 456',decode(salt,16));
  let r=await call('reader2','POST','/api/auth/login',{username:'reader one',verifier:encode(sec.verifier)});
  assert.equal(r.status,200,JSON.stringify(r.body));
  assert.ok(r.body.grant&&r.body.grant.wrapped_key);
  const opened=await openKeyBundle('reader pw 456',salt,{iv:r.body.grant.wrapped_iv,ct:r.body.grant.wrapped_key});
  assert.deepEqual(opened.libraryKey,libKey);
  const bad=await deriveAccountSecrets('wrong pw',decode(salt,16));
  r=await call('w','POST','/api/auth/login',{username:'reader one',verifier:encode(bad.verifier)});
  assert.equal(r.status,401);
});

t('private state round trip; invisible to other accounts',async()=>{
  const salt=(await call('u','GET','/api/auth/salt?username=reader one')).body.salt;
  const sec=await deriveAccountSecrets('reader pw 456',decode(salt,16));
  const h=(await call('reader','GET','/api/auth/key')).body;
  const {stateKey}=await openKeyBundle('reader pw 456',h.salt,{iv:h.wrap_iv,ct:h.wrapped_key});
  const blob=await encryptState(stateKey,'progress',{bk1:{chapter:0,offset:42}});
  let r=await call('reader','PUT','/api/state',{kind:'progress',revision:0,account:(await call('reader','GET','/api/auth/me')).body.id,...blob});
  assert.equal(r.status,200);
  const stale=await call('reader','PUT','/api/state',{kind:'progress',revision:0,account:(await call('reader','GET','/api/auth/me')).body.id,...blob});
  assert.equal(stale.status,409);
  r=await call('reader','GET','/api/state?kind=progress');
  assert.deepEqual(await decryptState(stateKey,'progress',r.body),{bk1:{chapter:0,offset:42}});
  r=await call('admin','GET','/api/state?kind=progress');
  assert.equal(r.body.empty,true); // admin's own account has no such state; no cross-account read exists
});

let readerId;
t('disable cuts access immediately; enable restores login',async()=>{
  let r=await call('admin','GET','/api/admin/accounts');
  readerId=r.body.accounts.find(a=>a.username==='Reader One').id;
  r=await call('admin','POST','/api/admin/accounts',{accountId:readerId,action:'disable'});
  assert.equal(r.status,200);
  r=await call('reader','GET','/api/library/catalog');
  assert.equal(r.status,401);
  r=await call('admin','POST','/api/admin/accounts',{accountId:readerId,action:'enable'});
  r=await call('admin','GET','/api/admin/accounts');
  assert.equal(r.body.accounts.find(a=>a.id===readerId).disabled_at,null);
});

t('re-grant invite lets the same account recover on a new device',async()=>{
  const re=await buildInvite(libKey,1);
  let r=await call('admin','POST','/api/admin/invite',{...re.serverPart,expiresAt:new Date(Date.now()+3600e3).toISOString(),maxUses:1,accountId:readerId});
  assert.equal(r.status,200);
  // must log in again (sessions were revoked at disable)
  const salt=(await call('u','GET','/api/auth/salt?username=reader one')).body.salt;
  const sec=await deriveAccountSecrets('reader pw 456',decode(salt,16));
  r=await call('reader','POST','/api/auth/login',{username:'reader one',verifier:encode(sec.verifier)});
  assert.equal(r.status,200);
  const part=splitInvite(re.handoff);
  const info=(await call('reader','POST','/api/redeem/info',{claim:part.claim})).body;
  assert.equal(info.mode,'regrant');
  const {libraryKey}=await unwrapInvite(part,{envelope:info.envelope,envelopeIv:info.envelopeIv,generation:info.generation});
  const sealed=await sealKeyBundle('reader pw 456',newRecoveryCode(),libraryKey,1,{salt});
  r=await call('reader','POST','/api/redeem/reissue',{claim:part.claim,wrapped:sealed.wrapped,recoverySalt:sealed.recoverySalt,recoveryWrapped:sealed.recoveryWrapped});
  assert.equal(r.status,200,JSON.stringify(r.body));
  // another account cannot use this bound invite
  const adminSalt=(await call('u','GET','/api/auth/salt?username=admin one')).body.salt;
  const asec=await deriveAccountSecrets('admin pass 123',decode(adminSalt,16));
  await call('admin2','POST','/api/auth/login',{username:'admin one',verifier:encode(asec.verifier)});
  r=await call('admin2','POST','/api/redeem/reissue',{claim:part.claim,wrapped:sealed.wrapped,recoverySalt:sealed.recoverySalt,recoveryWrapped:sealed.recoveryWrapped});
  assert.equal(r.status,404);
});

t('publish v2 then rollback to v1',async()=>{
  let r=await call('admin','POST','/api/admin/publish',{action:'begin'});
  assert.equal(r.body.version,2);
  const meta={title:'另一本書'};
  const sm=await encryptMeta(libKey,'2:bk2',meta);
  await call('admin','PUT','/api/admin/publish?kind=entry&version=2',{bookId:'bk2',metaIv:sm.iv,metaCt:encode(sm.data),chunkCount:1});
  const sc=await encryptChunk(libKey,'2:bk2:0',new TextEncoder().encode('內容'));
  await call('admin','PUT',`/api/admin/publish?kind=chunk&version=2&book=bk2&seq=0&iv=${sc.iv}`,sc.data,true);
  r=await call('admin','POST','/api/admin/publish',{action:'commit',version:2});
  assert.deepEqual(r.body,{ok:true,live:2});
  r=await call('reader','GET','/api/library/catalog');
  assert.equal(r.body.version,2);assert.deepEqual(r.body.books.map(b=>[b.id,b.cipherVersion]),[['bk1',1],['bk2',2]]);
  r=await call('admin','POST','/api/admin/publish',{action:'rollback',version:1});
  assert.deepEqual(r.body,{ok:true,live:1});
  r=await call('reader','GET','/api/library/catalog');
  assert.equal(r.body.version,1);assert.equal(r.body.books[0].id,'bk1');
});

t('a failed rotation cannot switch the live catalog; abort leaves the prior catalog readable',async()=>{
  const next=(await call('admin','GET','/api/admin/rotate')).body.next;
  const grant=(await call('admin','GET','/api/auth/key')).body;
  const previous=await openKeyBundle('admin pass 123',grant.salt,{iv:grant.wrap_iv,ct:grant.wrapped_key});
  const wrap=await sealKeyBundle('admin pass 123',newRecoveryCode(),generateLibraryKey(),next,{salt:grant.salt,stateKey:previous.stateKey});
  let r=await call('admin','POST','/api/admin/rotate',{action:'create',generation:next,...wrap});
  assert.equal(r.status,200);
  r=await call('admin','POST','/api/admin/publish',{action:'begin',generation:next});
  assert.equal(r.status,200);
  const v=r.body.version;
  r=await call('admin','POST','/api/admin/publish',{action:'commit',version:v});
  assert.equal(r.status,409);
  r=await call('admin','GET','/api/library/catalog');
  assert.equal(r.body.generation,1);
  r=await call('admin','POST','/api/admin/rotate',{action:'abort',generation:next});
  assert.equal(r.status,200);
  assert.equal((await call('admin','GET','/api/admin/rotate')).body.pending,null);
  assert.equal((await call('reader','GET','/api/library/catalog')).body.generation,1);
});

t('logout kills session; tampered chunk fails AAD check',async()=>{
  await call('reader','POST','/api/auth/logout');
  const r=await call('reader','GET','/api/library/catalog');
  assert.equal(r.status,401);
  const tampered={iv:(await encryptChunk(libKey,'1:bk1:0',new TextEncoder().encode('x'))).iv,data:new TextEncoder().encode('forged-bytes')};
  await assert.rejects(decryptChunk(libKey,'1:bk1:0',tampered));
});

let failed=0;
for(const [name,fn] of tests){
  try{await fn();console.log('ok -',name);}
  catch(e){failed++;console.log('FAIL -',name,'::',e.message);}
}
console.log(failed?`${failed} FAILED`:`ALL ${tests.length} PASSED`);
process.exit(failed?1:0);

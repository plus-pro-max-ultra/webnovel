import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateLibraryKey,encryptChunk,decryptChunk,encryptMeta,decryptMeta,sealKeyBundle,openKeyBundle,openRecoveryBundle,encryptState,decryptState,buildInvite,splitInvite,unwrapInvite,newRecoveryCode,digest,CHUNK_SIZE} from '../src/e2ee.mjs';

test('chunk round trip and tamper/context binding',async()=>{
  const key=generateLibraryKey(), plain=new Uint8Array(CHUNK_SIZE);
  for(let i=0;i<plain.length;i+=65536)crypto.getRandomValues(plain.subarray(i,i+65536));
  const sealed=await encryptChunk(key,'1:b1:0',plain);
  assert.deepEqual(await decryptChunk(key,'1:b1:0',sealed),plain);
  await assert.rejects(decryptChunk(key,'1:b1:1',sealed));           // wrong position
  await assert.rejects(decryptChunk(key,'1:b2:0',sealed));           // wrong book
  await assert.rejects(decryptChunk(key,'2:b1:0',sealed));           // wrong version
  await assert.rejects(decryptChunk(generateLibraryKey(),'1:b1:0',sealed)); // wrong key
});
test('meta round trip',async()=>{
  const key=generateLibraryKey(), meta={title:'書名',chapters:[{t:'第一章',chunks:2}]};
  const sealed=await encryptMeta(key,'1:b1',meta);
  assert.deepEqual(await decryptMeta(key,'1:b1',sealed),meta);
  await assert.rejects(decryptMeta(key,'1:b2',sealed));
});
test('password bundle: open with password or recovery, wrong secrets fail',async()=>{
  const lib=generateLibraryKey();
  const recovery=newRecoveryCode();
  const sealed=await sealKeyBundle('正確密碼 horse',recovery,lib,1);
  const a=await openKeyBundle('正確密碼 horse',sealed.salt,sealed.wrapped);
  assert.deepEqual(a.libraryKey,lib);assert.equal(a.generation,1);assert.equal(a.stateKey.length,32);
  const b=await openRecoveryBundle(recovery,sealed.recoverySalt,sealed.recoveryWrapped);
  assert.deepEqual(b.libraryKey,lib);assert.deepEqual(b.stateKey,a.stateKey);
  await assert.rejects(openKeyBundle('wrong',sealed.salt,sealed.wrapped));
  await assert.rejects(openRecoveryBundle('wrong',sealed.recoverySalt,sealed.recoveryWrapped));
  // verifier is stable for the same password+salt and independent of the wrap/state keys
  const c=await openKeyBundle('正確密碼 horse',sealed.salt,sealed.wrapped);
  assert.equal(c.verifier,a.verifier);
});
test('private state unreadable by library key',async()=>{
  const lib=generateLibraryKey(), sealed=await sealKeyBundle('pw',newRecoveryCode(),lib,1);
  const a=await openKeyBundle('pw',sealed.salt,sealed.wrapped);
  const state=await encryptState(a.stateKey,'progress',{b1:{chapter:3,offset:120}});
  assert.deepEqual(await decryptState(a.stateKey,'progress',state),{b1:{chapter:3,offset:120}});
  await assert.rejects(decryptState(lib,'progress',state));
  await assert.rejects(decryptState(a.stateKey,'settings',state));
});
test('invite handoff: fragment secrets never in server part, unwrap only with both',async()=>{
  const lib=generateLibraryKey();
  const inv=await buildInvite(lib,2);
  const {claim,secret}=splitInvite(inv.handoff);
  assert.ok(!JSON.stringify(inv.serverPart).includes(secret));
  assert.ok(!JSON.stringify(inv.serverPart).includes(Buffer.from(lib).toString('base64url')));
  assert.equal(inv.serverPart.claimHash,await digest(claim));
  const out=await unwrapInvite({claim,secret},{envelope:inv.serverPart.envelope,envelopeIv:inv.serverPart.envelopeIv,generation:2});
  assert.deepEqual(out.libraryKey,lib);
  const other=await buildInvite(lib,2), {secret:wrong}=splitInvite(other.handoff);
  await assert.rejects(unwrapInvite({claim,secret:wrong},{envelope:inv.serverPart.envelope,envelopeIv:inv.serverPart.envelopeIv,generation:2}));
  await assert.rejects(unwrapInvite({claim,secret},{envelope:inv.serverPart.envelope,envelopeIv:inv.serverPart.envelopeIv,generation:3}));
});

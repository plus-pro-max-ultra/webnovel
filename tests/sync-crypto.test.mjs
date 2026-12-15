import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setup,unlock,recover,encryptValue,decryptValue,randomId} from '../sync-prep/crypto.mjs';
test('local crypto smoke test: recovery and password unlock the same library, metadata encrypted, incorrect context rejects',async()=>{
 const password=randomId(), uid='test-user', id=randomId(), rev=randomId();
 const setupResult=await setup(password,uid);
 const payload={title:'庫內書名',chapter:'第一章',body:'這是讀者資料。'.repeat(30000)};
 const encrypted=await encryptValue(setupResult.key,uid,id,rev,payload);
 const cloudJson=JSON.stringify([encrypted,setupResult.wrapper]);
 for(const secret of [payload.title,payload.chapter,password,setupResult.recoveryCode])assert.ok(!cloudJson.includes(secret));
 assert.ok(encrypted.length>1);
 assert.deepEqual(await decryptValue(await unlock(password,uid,setupResult.wrapper),uid,id,rev,encrypted),payload);
 assert.deepEqual(await decryptValue(await recover(setupResult.recoveryCode,uid),uid,id,rev,encrypted),payload);
 await assert.rejects(unlock(randomId(),uid,setupResult.wrapper));
 await assert.rejects(decryptValue(setupResult.key,uid,id,randomId(),encrypted));
 await assert.rejects(decryptValue(setupResult.key,uid,id,rev,[...encrypted].reverse()));
 await assert.rejects(decryptValue(setupResult.key,uid,id,rev,encrypted.slice(1)));
});

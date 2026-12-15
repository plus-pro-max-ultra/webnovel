import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildInvite,createLibraryKey,splitInvite,unwrapInvite} from './invites.mjs';
test('separate one-use enrollment credential and device-only unwrap secret',async()=>{
 const bookKey=createLibraryKey();
 const first=await buildInvite(bookKey,1), second=await buildInvite(bookKey,1);
 const a=splitInvite(first.handoff), b=splitInvite(second.handoff);
 assert.notEqual(a.serverRequest.claim,b.serverRequest.claim);assert.notEqual(a.secret,b.secret);
 assert.deepEqual(Object.keys(a.serverRequest),['claim']);
 assert.ok(!JSON.stringify(first.issueRequest).includes(a.secret));
 assert.ok(!JSON.stringify(first.issueRequest).includes(Buffer.from(bookKey).toString('base64url')));
 assert.deepEqual(await unwrapInvite({claim:a.serverRequest.claim,secret:a.secret},first.issueRequest),bookKey);
 assert.deepEqual(await unwrapInvite({claim:b.serverRequest.claim,secret:b.secret},second.issueRequest),bookKey);
 await assert.rejects(unwrapInvite({claim:a.serverRequest.claim,secret:b.secret},first.issueRequest));
 await assert.rejects(unwrapInvite({claim:b.serverRequest.claim,secret:a.secret},first.issueRequest));
 await assert.rejects(unwrapInvite({claim:a.serverRequest.claim,secret:a.secret},{...first.issueRequest,version:2}));
});

import {json,bad,allow,clientIp,sha256,nowIso,body,wrap} from '../../_lib/core.js';
export const onRequestPost=wrap(async({env,request})=>{
  if(!await allow(env,'redeem-info',clientIp(request),30))return json({error:'rate limited'},{status:429});
  const {claim}=await body(request,1024);
  if(!/^[A-Za-z0-9_-]{43}$/.test(claim))return bad('邀請無效或已失效。',404);
  const row=await env.DB.prepare(
    `SELECT envelope,envelope_iv,generation,expires_at,max_uses,used_count,revoked_at,account_id
     FROM invites WHERE claim_hash=?`).bind(await sha256(claim)).first();
  if(!row||row.revoked_at||row.expires_at<=nowIso()||row.used_count>=row.max_uses)return bad('邀請無效或已失效。',404);
  return json({envelope:row.envelope,envelopeIv:row.envelope_iv,generation:row.generation,mode:row.account_id?'regrant':'new'});
});

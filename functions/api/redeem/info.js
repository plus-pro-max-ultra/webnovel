import {json,bad,allow,clientIp,sha256,nowIso,body,wrap} from '../../_lib/core.js';
export const onRequestPost=wrap(async({env,request})=>{
  if(!await allow(env,'redeem-info',clientIp(request),30))return json({error:'rate limited'},{status:429});
  const {claim}=await body(request,1024);
  if(!/^[A-Za-z0-9_-]{43}$/.test(claim))return bad('邀請無效或已失效。',404);
  const row=await env.DB.prepare(
    `SELECT i.*,a.username,a.pending,a.disabled_at FROM invites i
      LEFT JOIN accounts a ON a.id=i.account_id JOIN key_generations g ON g.generation=i.generation AND g.active=1
      WHERE i.claim_hash=?`).bind(await sha256(claim)).first();
  if(!row||row.disabled_at||(row.activation&&!row.pending)||row.revoked_at||row.expires_at<=nowIso()||row.used_count>=row.max_uses)return bad('邀請無效或已失效。',404);
  return json({envelope:row.envelope,envelopeIv:row.envelope_iv,generation:row.generation,mode:row.activation?'activate':row.account_id?'regrant':'new',...(row.activation?{username:row.username}:{})});
});

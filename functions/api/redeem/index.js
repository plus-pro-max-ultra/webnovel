import {json,bad,allow,clientIp,sha256,nowIso,verifierHash,createSession,sessionCookie,body,wrap} from '../../_lib/core.js';
// New account from an invite. One D1 batch: validity guard + account + key
// grant + use consumption all commit or none do, so a race cannot overspend.
export const onRequestPost=wrap(async({env,request})=>{
  if(!await allow(env,'redeem',clientIp(request),20,3600))return bad('嘗試次數過多，請稍後再試。',429);
  const {claim,username,salt,verifier,wrapped,recoverySalt,recoveryWrapped}=await body(request,8192);
  const key=String(username||'').trim().toLowerCase(), display=String(username||'').trim();
  if(!/^[A-Za-z0-9_-]{43}$/.test(String(claim||'')))return bad('邀請無效或已失效。');
  if(key.length<2||key.length>40||/[\x00-\x1f]/.test(key))return bad('帳號名稱須為 2-40 個可見字元。');
  for(const [n,v] of Object.entries({salt,verifier,recoverySalt}))if(typeof v!=='string'||!v)return bad(`缺少 ${n}`);
  if(!wrapped||typeof wrapped.iv!=='string'||typeof wrapped.ct!=='string')return bad('缺少啟用資料。');
  if(!recoveryWrapped||typeof recoveryWrapped.iv!=='string'||typeof recoveryWrapped.ct!=='string')return bad('缺少復原資料。');
  const claimHash=await sha256(claim), now=nowIso(), accountId=crypto.randomUUID();
  const passHash=await verifierHash(env.SERVER_PEPPER,verifier);
  const invite=await env.DB.prepare('SELECT id,generation FROM invites WHERE claim_hash=?').bind(claimHash).first();
  if(!invite)return bad('邀請無效或已失效。',404);
  const use=env.DB.prepare(
    `UPDATE invites SET used_count=used_count+1
     WHERE id=? AND revoked_at IS NULL AND expires_at>? AND used_count<max_uses AND account_id IS NULL`).bind(invite.id,now);
  const mk=env.DB.prepare(
    'INSERT INTO accounts(id,username,username_key,pass_salt,pass_hash) SELECT ?,?,?,?,? WHERE changes() = 1')
    .bind(accountId,display,key,salt,passHash);
  const grant=env.DB.prepare(
    'INSERT INTO account_keys(account_id,generation,wrapped_key,wrap_iv,recovery_wrapped_key,recovery_iv,recovery_salt) SELECT ?,?,?,?,?,?,? WHERE changes() = 1')
    .bind(accountId,invite.generation,wrapped.ct,wrapped.iv,recoveryWrapped.ct,recoveryWrapped.iv,recoverySalt);
  const [u]=await env.DB.batch([use,mk,grant]);
  if(!u.meta.changes)return bad('邀請無效或已失效。',410);
  const {token}=await createSession(env,accountId);
  return json({ok:true,generation:invite.generation},{headers:{'set-cookie':sessionCookie(token,14*86400)}});
});

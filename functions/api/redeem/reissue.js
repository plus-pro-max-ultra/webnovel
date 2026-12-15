import {json,bad,allow,clientIp,sha256,nowIso,getSession,body,wrap} from '../../_lib/core.js';
// Re-grant: a logged-in account redeems an invite bound to it (lost device,
// or key rotation handout). No new account is created.
export const onRequestPost=wrap(async({env,request})=>{
  const s=await getSession(env,request);
  if(!s)return bad('請先登入。',401);
  if(!await allow(env,'reissue',s.id,10,3600))return bad('嘗試次數過多，請稍後再試。',429);
  const {claim,wrapped,recoverySalt,recoveryWrapped}=await body(request,8192);
  if(!/^[A-Za-z0-9_-]{43}$/.test(String(claim||'')))return bad('授權無效或已失效。');
  if(!wrapped||!recoveryWrapped||typeof wrapped.ct!=='string'||typeof recoveryWrapped.ct!=='string')return bad('缺少啟用資料。');
  const now=nowIso();
  const invite=await env.DB.prepare('SELECT id,generation,account_id FROM invites WHERE claim_hash=? AND activation=0').bind(await sha256(claim)).first();
  if(!invite||invite.account_id!==s.id)return bad('授權無效或已失效。',404);
  const use=env.DB.prepare(
    `UPDATE invites SET used_count=used_count+1
     WHERE id=? AND revoked_at IS NULL AND expires_at>? AND used_count<max_uses`).bind(invite.id,now);
  const grant=env.DB.prepare(
    `INSERT INTO account_keys(account_id,generation,wrapped_key,wrap_iv,recovery_wrapped_key,recovery_iv,recovery_salt) SELECT ?,?,?,?,?,?,? WHERE changes() = 1
     ON CONFLICT(account_id,generation) DO UPDATE SET wrapped_key=excluded.wrapped_key,wrap_iv=excluded.wrap_iv,
     recovery_wrapped_key=excluded.recovery_wrapped_key,recovery_iv=excluded.recovery_iv,recovery_salt=excluded.recovery_salt`)
    .bind(s.id,invite.generation,wrapped.ct,wrapped.iv,recoveryWrapped.ct,recoveryWrapped.iv,recoverySalt);
  const [u]=await env.DB.batch([use,grant]);
  if(!u.meta.changes)return bad('授權無效或已失效。',410);
  return json({ok:true,generation:invite.generation});
});

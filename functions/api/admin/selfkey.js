import {json,bad,getSession,body,wrap} from '../../_lib/core.js';
// The admin wraps the locally held library key with their own account secrets
// and stores the grant, so admin devices can read the library too.
export const onRequestPost=wrap(async({env,request})=>{
  const s=await getSession(env,request);if(!s||!s.admin)return bad('需要管理權限。',403);
  const {generation,wrapped,recoverySalt,recoveryWrapped}=await body(request,8192);
  if(!Number.isInteger(generation)||!wrapped||!recoveryWrapped)return bad('缺少啟用資料。');
  const gen=await env.DB.prepare('SELECT generation FROM key_generations WHERE generation=?').bind(generation).first();
  if(!gen)return bad('金鑰代不存在。');
  await env.DB.prepare(
    `INSERT INTO account_keys(account_id,generation,wrapped_key,wrap_iv,recovery_wrapped_key,recovery_iv,recovery_salt) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(account_id,generation) DO UPDATE SET wrapped_key=excluded.wrapped_key,wrap_iv=excluded.wrap_iv,
     recovery_wrapped_key=excluded.recovery_wrapped_key,recovery_iv=excluded.recovery_iv,recovery_salt=excluded.recovery_salt`)
    .bind(s.id,generation,wrapped.ct,wrapped.iv,recoveryWrapped.ct,recoveryWrapped.iv,recoverySalt).run();
  return json({ok:true});
});

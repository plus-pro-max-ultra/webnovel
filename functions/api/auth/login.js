import {json,bad,allow,clientIp,verifierHash,constEqual,createSession,sessionCookie,body,wrap} from '../../_lib/core.js';
export const onRequestPost=wrap(async({env,request})=>{
  const ip=clientIp(request);
  if(!await allow(env,'login',ip,10))return bad('嘗試次數過多，請稍後再試。',429);
  const {username,verifier}=await body(request,4096);
  const key=String(username||'').trim().toLowerCase();
  if(!key||typeof verifier!=='string')return bad('帳號或密碼錯誤。');
  if(!await allow(env,'login-user',key,10))return bad('嘗試次數過多，請稍後再試。',429);
  const row=await env.DB.prepare('SELECT id,pass_hash,is_admin FROM accounts WHERE username_key=? AND disabled_at IS NULL AND pending=0').bind(key).first();
  const expected=row?row.pass_hash:'_'.repeat(43);
  const ok=constEqual(await verifierHash(env.SERVER_PEPPER,verifier),expected);
  if(!row||!ok)return bad('帳號或密碼錯誤。',401);
  const {token}=await createSession(env,row.id);
  const grant=await env.DB.prepare(
    `SELECT k.wrapped_key,k.wrap_iv AS wrapped_iv,k.recovery_wrapped_key,k.recovery_iv,k.recovery_salt,k.generation FROM account_keys k
     JOIN publications p ON p.generation=k.generation AND p.live=1
     WHERE k.account_id=?`).bind(row.id).first();
  return json({ok:true,admin:!!row.is_admin,grant:grant||null},{
    headers:{'set-cookie':sessionCookie(token,14*86400)}});
});

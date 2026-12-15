import {json,bad,allow,clientIp,verifierHash,constEqual,createSession,sessionCookie,body,wrap} from '../../_lib/core.js';
// One-time admin account creation, gated by the project secret. Disabled
// forever once any admin exists; the secret never identifies a session.
export const onRequestPost=wrap(async({env,request})=>{
  if(!await allow(env,'bootstrap',clientIp(request),10,3600))return bad('嘗試次數過多，請稍後再試。',429);
  const {secret,username,salt,verifier,wrapped,recoverySalt,recoveryWrapped}=await body(request,8192);
  if(!env.ADMIN_BOOTSTRAP_SECRET||!constEqual(String(secret||''),env.ADMIN_BOOTSTRAP_SECRET))return bad('無效的管理設定。',403);
  const existing=await env.DB.prepare('SELECT id FROM accounts WHERE is_admin=1').first();
  if(existing)return bad('管理帳號已建立。',409);
  const key=String(username||'').trim().toLowerCase(), display=String(username||'').trim();
  if(key.length<2||key.length>40||/[\x00-\x1f]/.test(key))return bad('帳號名稱須為 2-40 個可見字元。');
  if(typeof salt!=='string'||typeof verifier!=='string'||!salt||!verifier)return bad('缺少設定資料。');
  if(!wrapped?.iv||!wrapped?.ct||!recoverySalt||!recoveryWrapped?.iv||!recoveryWrapped?.ct)return bad('缺少首代金鑰資料。');
  const id=crypto.randomUUID(), hash=await verifierHash(env.SERVER_PEPPER,verifier);
  try{
    await env.DB.batch([
      env.DB.prepare('INSERT INTO accounts(id,username,username_key,pass_salt,pass_hash,is_admin) VALUES (?,?,?,?,?,1)').bind(id,display,key,salt,hash),
      env.DB.prepare('INSERT INTO key_generations(generation,active) VALUES (1,1)'),
      env.DB.prepare(`INSERT INTO account_keys(account_id,generation,wrapped_key,wrap_iv,recovery_wrapped_key,recovery_iv,recovery_salt)
        VALUES (?,1,?,?,?,?,?)`).bind(id,wrapped.ct,wrapped.iv,recoveryWrapped.ct,recoveryWrapped.iv,recoverySalt),
    ]);
  }catch{return bad('初次設定無法完成；若已建立管理帳號，請直接登入。',409);}
  const {token}=await createSession(env,id);
  return json({ok:true},{headers:{'set-cookie':sessionCookie(token,14*86400)}});
});

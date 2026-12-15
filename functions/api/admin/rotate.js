import {json,bad,getSession,body,wrap} from '../../_lib/core.js';
export const onRequestGet=wrap(async({env,request})=>{
  const s=await getSession(env,request);if(!s?.admin)return bad('需要管理權限。',403);
  const {next}=await env.DB.prepare('SELECT COALESCE(MAX(generation),0)+1 AS next FROM key_generations').first();
  const pending=await env.DB.prepare('SELECT generation FROM key_generations WHERE staging=1').first();
  const mode=await env.DB.prepare('SELECT paused FROM library_control WHERE id=1').first();
  return json({next,pending:pending?.generation??null,paused:!!mode?.paused});
});
export const onRequestPost=wrap(async({env,request})=>{
  const s=await getSession(env,request);if(!s?.admin)return bad('需要管理權限。',403);
  const {action,generation,wrapped,recoverySalt,recoveryWrapped}=await body(request,8192);
  if(action==='pause'||action==='resume'){
    await env.DB.prepare('UPDATE library_control SET paused=? WHERE id=1').bind(action==='pause'?1:0).run();
    return json({ok:true});
  }
  if(!Number.isSafeInteger(generation)||generation<2)return bad('金鑰代不符。');
  if(action==='create'){
    if(!wrapped?.iv||!wrapped?.ct||!recoverySalt||!recoveryWrapped?.iv||!recoveryWrapped?.ct)return bad('缺少待發布金鑰資料。');
    try{
      await env.DB.batch([
        env.DB.prepare('INSERT INTO key_generations(generation,staging) VALUES (?,1)').bind(generation),
        env.DB.prepare(`INSERT INTO account_keys(account_id,generation,wrapped_key,wrap_iv,recovery_wrapped_key,recovery_iv,recovery_salt)
          VALUES (?,?,?,?,?,?,?)`).bind(s.id,generation,wrapped.ct,wrapped.iv,recoveryWrapped.ct,recoveryWrapped.iv,recoverySalt),
      ]);
    }catch{return bad('已有待處理的換鑰，或金鑰代已存在。',409);}
    return json({ok:true,generation});
  }
  if(action==='abort'){
    await env.DB.batch([
      env.DB.prepare(`DELETE FROM publications WHERE generation=? AND committed=0 AND EXISTS(SELECT 1 FROM key_generations WHERE staging=1 AND generation=?)`).bind(generation,generation),
      env.DB.prepare(`DELETE FROM account_keys WHERE generation=? AND EXISTS(SELECT 1 FROM key_generations WHERE staging=1 AND generation=?)`).bind(generation,generation),
      env.DB.prepare('DELETE FROM key_generations WHERE generation=? AND staging=1').bind(generation),
    ]);
    return json({ok:true});
  }
  return bad('未知操作。');
});

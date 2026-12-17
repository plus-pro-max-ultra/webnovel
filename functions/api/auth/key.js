import {json,bad,getSession} from '../../_lib/core.js';
export const onRequestGet=async({env,request})=>{
  const s=await getSession(env,request);
  if(!s)return bad('請先登入。',401);
  const row=await env.DB.prepare(`SELECT k.generation,k.wrapped_key,k.wrap_iv,k.recovery_wrapped_key,k.recovery_iv,k.recovery_salt,a.pass_salt AS salt
     FROM account_keys k JOIN accounts a ON a.id=k.account_id WHERE k.account_id=? AND k.generation IN (SELECT generation FROM key_generations WHERE staging=0) ORDER BY k.generation DESC LIMIT 1`).bind(s.id).first();
  // Identify the account that owns this grant for a same-tab reader handoff.
  return row?json(s.admin?{...row,readerAccount:s.username}:row):bad('找不到書庫授權。',404);
};

import {json,bad,getSession,body,wrap,nowIso} from '../../_lib/core.js';
export const onRequestGet=wrap(async({env,request})=>{
  const s=await getSession(env,request);if(!s||!s.admin)return bad('需要管理權限。',403);
  const {results}=await env.DB.prepare(
    `SELECT a.id,a.username,a.created_at,a.disabled_at,a.pending,a.is_admin,
       (SELECT group_concat(k.generation) FROM account_keys k WHERE k.account_id=a.id) AS grants
     FROM accounts a ORDER BY a.created_at`).all();
  return json({accounts:results});
});
// Disable cuts server access immediately and revokes sessions. It cannot
// reclaim already-decrypted content (documented in the plan).
export const onRequestPost=wrap(async({env,request})=>{
  const s=await getSession(env,request);if(!s||!s.admin)return bad('需要管理權限。',403);
  const {accountId,action}=await body(request,2048);
  if(accountId===s.id)return bad('不能停用自己的管理帳號。');
  const acc=await env.DB.prepare('SELECT id,is_admin FROM accounts WHERE id=?').bind(accountId).first();
  if(!acc)return bad('帳號不存在。',404);
  if(acc.is_admin)return bad('不能停用管理帳號。');
  const now=nowIso();
  if(action==='disable'){
    await env.DB.batch([
      env.DB.prepare('UPDATE accounts SET disabled_at=? WHERE id=?').bind(now,accountId),
      env.DB.prepare('UPDATE sessions SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL').bind(now,accountId),
    ]);
  }else if(action==='enable'){
    await env.DB.prepare('UPDATE accounts SET disabled_at=NULL WHERE id=?').bind(accountId).run();
  }else return bad('未知操作。');
  return json({ok:true});
});

import {json,bad,getSession,body,wrap,nowIso} from '../../_lib/core.js';
const admin=async(env,request)=>{const s=await getSession(env,request);return s&&s.admin?s:null;};
// GET: list invites. POST: create (normal or account-bound re-grant).
// DELETE: revoke. The claim and unwrap secret never reach the server.
export const onRequestGet=wrap(async({env,request})=>{
  if(!await admin(env,request))return bad('需要管理權限。',403);
  const {results}=await env.DB.prepare(
    `SELECT i.id,i.generation,i.expires_at,i.max_uses,i.used_count,i.revoked_at,i.created_at,a.username_key AS bound
     FROM invites i LEFT JOIN accounts a ON a.id=i.account_id ORDER BY i.created_at DESC LIMIT 100`).all();
  return json({invites:results});
});
export const onRequestPost=wrap(async({env,request})=>{
  const s=await admin(env,request);if(!s)return bad('需要管理權限。',403);
  const {claimHash,envelope,envelopeIv,generation,expiresAt,maxUses,accountId}=await body(request,8192);
  if(!/^[A-Za-z0-9_-]{43}$/.test(String(claimHash||'')))return bad('缺少兌換雜湊。');
  if(typeof envelope!=='string'||typeof envelopeIv!=='string'||!Number.isInteger(generation))return bad('缺少封套資料。');
  const gen=await env.DB.prepare('SELECT generation FROM key_generations WHERE generation=?').bind(generation).first();
  if(!gen)return bad('金鑰代不存在。');
  const uses=Math.min(Math.max(Number(maxUses)||1,1),100);
  const exp=new Date(expiresAt);
  if(!(exp>new Date()))return bad('效期須在未來。');
  if(accountId){
    const acc=await env.DB.prepare('SELECT id FROM accounts WHERE id=? AND disabled_at IS NULL').bind(accountId).first();
    if(!acc)return bad('帳號不存在或已停用。');
  }
  const id=crypto.randomUUID();
  await env.DB.prepare(
    'INSERT INTO invites(id,claim_hash,envelope,envelope_iv,generation,expires_at,max_uses,account_id) VALUES (?,?,?,?,?,?,?,?)')
    .bind(id,claimHash,envelope,envelopeIv,generation,exp.toISOString(),uses,accountId||null).run();
  return json({ok:true,id});
});
export const onRequestDelete=wrap(async({env,request})=>{
  const s=await admin(env,request);if(!s)return bad('需要管理權限。',403);
  const {inviteId}=await body(request,1024);
  await env.DB.prepare('UPDATE invites SET revoked_at=? WHERE id=? AND revoked_at IS NULL').bind(nowIso(),inviteId).run();
  return json({ok:true});
});

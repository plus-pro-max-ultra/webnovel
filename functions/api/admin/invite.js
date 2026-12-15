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
  const {claimHash,envelope,envelopeIv,generation,expiresAt,maxUses,accountId,accountName}=await body(request,8192);
  if(!/^[A-Za-z0-9_-]{43}$/.test(String(claimHash||'')))return bad('缺少兌換雜湊。');
  if(typeof envelope!=='string'||typeof envelopeIv!=='string'||!Number.isInteger(generation))return bad('缺少封套資料。');
  const gen=await env.DB.prepare('SELECT generation FROM key_generations WHERE generation=? AND active=1').bind(generation).first();
  if(!gen)return bad('金鑰代不存在。');
  const uses=Number(maxUses)||1;
  if(!Number.isInteger(uses)||uses<1||uses>100)return bad('可用次數不符。');
  const exp=new Date(expiresAt);
  if(!(exp>new Date()))return bad('效期須在未來。');
  if(accountId&&accountName)return bad('開通對象只能選一個。');
  let bound=accountId||null, activation=0;
  const ops=[];
  if(accountName){
    if(typeof accountName!=='string')return bad('帳號名稱不符。');
    const display=accountName.trim(), key=display.toLowerCase();
    if(key.length<2||key.length>40||/[\x00-\x1f]/.test(key))return bad('帳號名稱須為 2-40 個可見字元。');
    bound=crypto.randomUUID();activation=1;
    ops.push(env.DB.prepare(`INSERT INTO accounts(id,username,username_key,pass_salt,pass_hash,pending) VALUES (?,?,?,'','',1)`).bind(bound,display,key));
  }else if(accountId){
    const acc=await env.DB.prepare('SELECT id,pending FROM accounts WHERE id=? AND disabled_at IS NULL AND is_admin=0').bind(accountId).first();
    if(!acc)return bad('帳號不存在或已停用。');
    activation=acc.pending;
    ops.push(env.DB.prepare('UPDATE invites SET revoked_at=? WHERE account_id=? AND revoked_at IS NULL').bind(nowIso(),bound));
  }
  const id=crypto.randomUUID();
  ops.push(env.DB.prepare(`INSERT INTO invites(id,claim_hash,envelope,envelope_iv,generation,expires_at,max_uses,account_id,activation)
    VALUES (?,?,?,?,?,?,?,?,?)`).bind(id,claimHash,envelope,envelopeIv,generation,exp.toISOString(),bound?1:uses,bound,activation));
  try{await env.DB.batch(ops);}catch{return bad('無法建立邀請。帳號名稱可能已存在。',409);}
  return json({ok:true,id});
});
export const onRequestDelete=wrap(async({env,request})=>{
  const s=await admin(env,request);if(!s)return bad('需要管理權限。',403);
  const {inviteId}=await body(request,1024);
  await env.DB.prepare('UPDATE invites SET revoked_at=? WHERE id=? AND revoked_at IS NULL').bind(nowIso(),inviteId).run();
  return json({ok:true});
});

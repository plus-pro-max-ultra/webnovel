import {json,bad,getSession,body,wrap,nowIso} from '../../_lib/core.js';
const kindOK=k=>typeof k==='string'&&/^[a-z0-9-]{1,32}$/.test(k);
export const onRequestGet=wrap(async({env,request})=>{
  const s=await getSession(env,request);
  if(!s)return bad('請先登入。',401);
  const kind=new URL(request.url).searchParams.get('kind');
  if(!kindOK(kind))return bad('類別不符。');
  const row=await env.DB.prepare('SELECT iv,data,revision FROM private_state WHERE account_id=? AND kind=?').bind(s.id,kind).first();
  return json(row||{empty:true,revision:0});
});
export const onRequestPut=wrap(async({env,request})=>{
  const s=await getSession(env,request);
  if(!s)return bad('請先登入。',401);
  const {kind,iv,data,account,revision}=await body(request,600_000);
  if(!kindOK(kind)||!/^[A-Za-z0-9_-]{16}$/.test(iv)||typeof data!=='string'||!/^[A-Za-z0-9_-]+$/.test(data)||!Number.isSafeInteger(revision)||revision<0)return bad('資料不完整。');
  if(account!==s.id)return bad('目前帳號已變更。',409);
  const row=revision===0?await env.DB.prepare(`INSERT INTO private_state(account_id,kind,iv,data,updated_at,revision)
    VALUES (?,?,?,?,?,1) ON CONFLICT DO NOTHING RETURNING revision`).bind(s.id,kind,iv,data,nowIso()).first():
    await env.DB.prepare(`UPDATE private_state SET iv=?,data=?,updated_at=?,revision=revision+1
    WHERE account_id=? AND kind=? AND revision=? RETURNING revision`).bind(iv,data,nowIso(),s.id,kind,revision).first();
  return row?json({ok:true,revision:row.revision}):bad('另一台裝置已儲存新版。',409);
});

import {json,bad,getSession,grantFor} from '../../_lib/core.js';
export const onRequestGet=async({env,request})=>{
  const s=await getSession(env,request);
  if(!s)return bad('請先登入。',401);
  if(!s.admin&&(await env.DB.prepare('SELECT paused FROM library_control WHERE id=1').first())?.paused)return bad('書庫正在維護，已暫停讀取。',503);
  const g=await grantFor(env,s.id);
  if(!g)return json({empty:true});
  if(g.noGrant)return bad('此帳號尚未取得目前書庫的授權。',403);
  const {results}=await env.DB.prepare(
    'SELECT book_id,meta_ct,meta_iv,cipher_version,chunk_count FROM catalog_entries WHERE version=? ORDER BY book_id').bind(g.pub.version).all();
  return json({version:g.pub.version,generation:g.pub.generation,
    wrapped:{ct:g.grant.wrapped_key,iv:g.grant.wrap_iv},
    recoveryWrapped:g.grant.recovery_wrapped_key?{ct:g.grant.recovery_wrapped_key,iv:g.grant.recovery_iv}:null,recoverySalt:g.grant.recovery_salt||null,
    books:results.map(r=>({id:r.book_id,metaCt:r.meta_ct,metaIv:r.meta_iv,chunks:r.chunk_count,cipherVersion:r.cipher_version}))});
};

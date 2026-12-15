import {bad,getSession,grantFor} from '../../_lib/core.js';
export const onRequestGet=async({env,request})=>{
  const s=await getSession(env,request);
  if(!s)return bad('請先登入。',401);
  if(!s.admin&&(await env.DB.prepare('SELECT paused FROM library_control WHERE id=1').first())?.paused)return bad('書庫正在維護，已暫停讀取。',503);
  const g=await grantFor(env,s.id);
  if(!g||g.noGrant)return bad('此帳號尚未取得目前書庫的授權。',403);
  const u=new URL(request.url);
  const bookId=u.searchParams.get('book')||'', seq=Number(u.searchParams.get('seq'));
  if(!/^[A-Za-z0-9_-]{1,64}$/.test(bookId)||!Number.isInteger(seq)||seq<0)return bad('分塊資料不完整。');
  const row=await env.DB.prepare(`SELECT c.iv,c.data FROM catalog_entries e JOIN chunks c ON c.version=e.cipher_version AND c.book_id=e.book_id
      JOIN publications p ON p.version=e.version AND p.live=1
      WHERE e.version=? AND e.book_id=? AND c.seq=?`)
    .bind(g.pub.version,bookId,seq).first();
  if(!row)return bad('分塊不存在。',404);
  const bytes=new Uint8Array(row.data); // D1 may return BLOB as byte array, ArrayBuffer, or Uint8Array
  return new Response(bytes,{headers:{'content-type':'application/octet-stream','x-nl-iv':row.iv,'cache-control':'no-store'}});
};

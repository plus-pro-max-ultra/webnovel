import {json,bad,getSession,body,wrap,allow,clientIp} from '../../_lib/core.js';
const admin=async(env,request)=>{const s=await getSession(env,request);return s&&s.admin?s:null;};
// Publish lifecycle: begin (draft under active generation) -> entries+chunks
// -> commit (atomic live switch after completeness check) / abort / rollback.
export const onRequestGet=wrap(async({env,request})=>{
  if(!await admin(env,request))return bad('需要管理權限。',403);
  const {results}=await env.DB.prepare(
    `SELECT p.version,p.generation,p.live,p.published_at,p.committed,
       (SELECT count(*) FROM catalog_entries e WHERE e.version=p.version) AS books,
       (SELECT COALESCE(SUM(length(c.data)),0) FROM catalog_entries e JOIN chunks c ON c.version=e.cipher_version AND c.book_id=e.book_id WHERE e.version=p.version) AS bytes
     FROM publications p ORDER BY p.version DESC LIMIT 20`).all();
  return json({publications:results});
});
export const onRequestPost=wrap(async({env,request})=>{
  const actor=await admin(env,request);
  if(!actor)return bad('需要管理權限。',403);
  const {action,version,generation,bookId}=await body(request,2048);
  if(action==='begin'){
    // First boot has no active generation yet: an explicit generation is
    // accepted so the first draft can be built, committed, then activated.
    let g=Number.isInteger(generation)?generation:null;
    if(g===null){
      const act=await env.DB.prepare('SELECT generation FROM key_generations WHERE active=1').first();
      if(act)g=act.generation;
    }
    const gen=g===null?null:await env.DB.prepare('SELECT g.generation FROM key_generations g JOIN account_keys k ON k.generation=g.generation WHERE g.generation=? AND k.account_id=? AND (g.active=1 OR g.staging=1)').bind(g,actor.id).first();
    if(!gen)return bad('尚無書庫金鑰代，請先建立。',409);
    const next=(await env.DB.prepare('SELECT COALESCE(MAX(version),0)+1 AS v FROM publications').first()).v;
    const current=await env.DB.prepare('SELECT version,generation FROM publications WHERE live=1').first();
    const base=current?.version??null;
    const ops=[env.DB.prepare('INSERT INTO publications(version,generation,base_version) VALUES (?,?,?)').bind(next,gen.generation,base)];
    if(current?.generation===gen.generation){
      ops.push(env.DB.prepare(`INSERT INTO catalog_entries(version,book_id,meta_ct,meta_iv,cipher_version,chunk_count)
        SELECT ?,book_id,meta_ct,meta_iv,cipher_version,chunk_count FROM catalog_entries WHERE version=?`).bind(next,base));
    }
    await env.DB.batch(ops);
    return json({ok:true,version:next,generation:gen.generation});
  }
  if(!Number.isInteger(version))return bad('缺少版本。');
  const pub=await env.DB.prepare('SELECT version,live,generation,committed FROM publications WHERE version=?').bind(version).first();
  if(!pub)return bad('版本不存在。',404);
  if(action==='commit'){
    if(pub.committed)return bad('版本已發布。',409);
    try{
      await env.DB.batch([
        env.DB.prepare('UPDATE publications SET committed=1 WHERE version=? AND committed=0').bind(version),
        env.DB.prepare('UPDATE publications SET live=0 WHERE live=1'),
        env.DB.prepare('UPDATE publications SET live=1 WHERE version=?').bind(version),
        env.DB.prepare('UPDATE key_generations SET active=0 WHERE active=1 AND generation!=?').bind(pub.generation),
        env.DB.prepare('UPDATE key_generations SET active=1,staging=0 WHERE generation=?').bind(pub.generation),
        env.DB.prepare('UPDATE invites SET revoked_at=? WHERE generation!=? AND revoked_at IS NULL').bind(new Date().toISOString(),pub.generation),
      ]);
    }catch{return bad('草稿不完整或書庫已有新版，請重新建立草稿。',409);}
    return json({ok:true,live:version});
  }
  if(action==='remove'){
    if(pub.committed||typeof bookId!=='string')return bad('需要草稿及書籍。',409);
    await env.DB.prepare('DELETE FROM catalog_entries WHERE version=? AND book_id=? AND EXISTS(SELECT 1 FROM publications WHERE version=? AND committed=0)').bind(version,bookId,version).run();
    return json({ok:true});
  }
  if(action==='abort'){
    if(pub.committed||pub.live)return bad('不能刪除已發布版本。',409);
    await env.DB.prepare('DELETE FROM publications WHERE version=? AND committed=0').bind(version).run();
    return json({ok:true});
  }
  if(action==='rollback'){
    const current=await env.DB.prepare('SELECT generation FROM publications WHERE live=1').first();
    if(!pub.committed||current?.generation!==pub.generation)return bad('只能回退至同一金鑰代的已發布版本。',409);
    await env.DB.batch([
      env.DB.prepare('UPDATE publications SET live=0 WHERE live=1 AND generation=?').bind(pub.generation),
      env.DB.prepare('UPDATE publications SET live=1 WHERE version=? AND generation=(SELECT generation FROM key_generations WHERE active=1)').bind(version),
    ]);
    return json({ok:true,live:version});
  }
  return bad('未知操作。');
});
// PUT: one catalog entry or one encrypted chunk into a draft version.
export const onRequestPut=wrap(async({env,request})=>{
  if(!await admin(env,request))return bad('需要管理權限。',403);
  if(!await allow(env,'publish',clientIp(request),3000,60))return bad('上傳過快。',429);
  const u=new URL(request.url);
  const version=Number(u.searchParams.get('version'));
  const pub=await env.DB.prepare('SELECT version FROM publications WHERE version=? AND committed=0').bind(version).first();
  if(!pub)return bad('草稿版本不存在或已上線。',404);
  if(u.searchParams.get('kind')==='entry'){
    const {bookId,metaIv,metaCt,chunkCount}=await body(request,2_000_000);
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(String(bookId||''))||typeof metaIv!=='string'||typeof metaCt!=='string'||!Number.isInteger(chunkCount)||chunkCount<1)
      return bad('書目資料不完整。');
    await env.DB.prepare(
      `INSERT INTO catalog_entries(version,book_id,meta_ct,meta_iv,cipher_version,chunk_count) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM publications WHERE version=? AND committed=0)
       ON CONFLICT(version,book_id) DO UPDATE SET meta_ct=excluded.meta_ct,meta_iv=excluded.meta_iv,cipher_version=excluded.cipher_version,chunk_count=excluded.chunk_count`)
      .bind(version,bookId,metaCt,metaIv,version,chunkCount,version).run();
    return json({ok:true});
  }
  if(u.searchParams.get('kind')==='chunk'){
    const bookId=u.searchParams.get('book')||'', seq=Number(u.searchParams.get('seq')), iv=u.searchParams.get('iv')||'';
    if(!/^[A-Za-z0-9_-]{1,64}$/.test(bookId)||!Number.isInteger(seq)||seq<0||!iv)return bad('分塊資料不完整。');
    const data=await request.arrayBuffer();
    if(!data.byteLength||data.byteLength>128*1024+16)return bad('分塊大小不符。');
    await env.DB.prepare(
      `INSERT INTO chunks(version,book_id,seq,iv,data) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM publications WHERE version=? AND committed=0)
       ON CONFLICT(version,book_id,seq) DO UPDATE SET iv=excluded.iv,data=excluded.data`)
      .bind(version,bookId,seq,iv,new Uint8Array(data),version).run();
    return json({ok:true,bytes:data.byteLength});
  }
  return bad('未知上傳類型。');
});

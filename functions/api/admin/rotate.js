import {json,bad,getSession,body,wrap} from '../../_lib/core.js';
// Key rotation lifecycle: create a new inactive generation, hand out re-grant
// invites (via /api/admin/invite with accountId), then activate. Existing
// books are re-encrypted client-side and re-published under the new
// generation; old unclaimed invites are revoked by the admin.
export const onRequestPost=wrap(async({env,request})=>{
  const s=await getSession(env,request);if(!s||!s.admin)return bad('需要管理權限。',403);
  const {action,generation}=await body(request,2048);
  if(action==='create'){
    const next=(await env.DB.prepare('SELECT COALESCE(MAX(generation),0)+1 AS g FROM key_generations').first()).g;
    await env.DB.prepare('INSERT INTO key_generations(generation,active) VALUES (?,0)').bind(next).run();
    return json({ok:true,generation:next});
  }
  if(action==='activate'&&Number.isInteger(generation)){
    const gen=await env.DB.prepare('SELECT generation FROM key_generations WHERE generation=?').bind(generation).first();
    if(!gen)return bad('金鑰代不存在。',404);
    const live=await env.DB.prepare('SELECT version FROM publications WHERE generation=? AND live=1').bind(generation).first();
    if(!live)return bad('此金鑰代尚無已發布書庫，不能啟用。',409);
    await env.DB.batch([
      env.DB.prepare('UPDATE key_generations SET active=0'),
      env.DB.prepare('UPDATE key_generations SET active=1 WHERE generation=?').bind(generation),
    ]);
    return json({ok:true});
  }
  return bad('未知操作。');
});

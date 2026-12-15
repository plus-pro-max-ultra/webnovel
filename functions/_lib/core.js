const enc=new TextEncoder();
export const json=(obj,init={})=>new Response(JSON.stringify(obj),{...init,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...(init.headers||{})}});
export const bad=(msg,status=400)=>json({error:msg},{status});
export const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export async function sha256(input){
  const bytes=typeof input==='string'?enc.encode(input):input;
  return b64(await crypto.subtle.digest('SHA-256',bytes));
}
export const randomToken=(n=32)=>b64(crypto.getRandomValues(new Uint8Array(n)));
export const nowIso=()=>new Date().toISOString();

// A client-derived login credential is sent only over HTTPS. It is equivalent
// to a password for this service; do not log it. It cannot open the book bundle.
export async function verifierHash(pepper,verifier){
  const key=await crypto.subtle.importKey('raw',enc.encode(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  return b64(await crypto.subtle.sign('HMAC',key,enc.encode(`NL-V1:${verifier}`)));
}
export function constEqual(a,b){
  if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
  let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);
  return d===0;
}

const COOKIE='nv_session', SESSION_DAYS=14;
export function sessionCookie(token,maxAge){
  return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
export async function createSession(env,accountId){
  const token=randomToken();
  const expires=new Date(Date.now()+SESSION_DAYS*86400e3).toISOString();
  await env.DB.prepare('INSERT INTO sessions(token_hash,account_id,expires_at) VALUES (?,?,?)')
    .bind(await sha256(token),accountId,expires).run();
  return {token,expires};
}
export async function getSession(env,request){
  const m=/(?:^|;\s*)nv_session=([A-Za-z0-9_-]+)/.exec(request.headers.get('cookie')||'');
  if(!m)return null;
  const row=await env.DB.prepare(
    `SELECT s.token_hash,s.expires_at,a.id,a.username_key,a.is_admin,a.disabled_at,a.pending
     FROM sessions s JOIN accounts a ON a.id=s.account_id
     WHERE s.token_hash=? AND s.revoked_at IS NULL`).bind(await sha256(m[1])).first();
  if(!row||row.disabled_at||row.pending||row.expires_at<=nowIso())return null;
  return {id:row.id,admin:!!row.is_admin,username:row.username_key,tokenHash:row.token_hash};
}
export async function revokeSession(env,tokenHash){
  await env.DB.prepare('UPDATE sessions SET revoked_at=? WHERE token_hash=?').bind(nowIso(),tokenHash).run();
}

// Fixed-window rate limit. Returns true when the request may proceed.
export async function allow(env,name,key,max,windowSec=600){
  const bucket=`${name}:${key}:${Math.floor(Date.now()/(windowSec*1000))}`;
  const row=await env.DB.prepare(
    `INSERT INTO rate_limits(bucket,count) VALUES (?,1)
     ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count`).bind(bucket).first();
  return row.count<=max;
}
export const clientIp=request=>request.headers.get('cf-connecting-ip')||'local';

export async function body(request,limit=1024*1024){
  if(Number(request.headers.get('content-length'))>limit)throw Object.assign(new Error('資料過大。'),{status:413});
  const reader=request.body?.getReader(), decoder=new TextDecoder();
  if(!reader)throw Object.assign(new Error('缺少資料。'),{status:400});
  let size=0,text='';
  try{
    for(;;){const {value,done}=await reader.read();if(done)break;
      size+=value.length;
      if(size>limit){await reader.cancel();throw Object.assign(new Error('資料過大。'),{status:413});}
      text+=decoder.decode(value,{stream:true});
    }
  }finally{reader.releaseLock();}
  text+=decoder.decode();
  try{return JSON.parse(text);}catch{throw Object.assign(new Error('bad json'),{status:400});}
}
export function wrap(fn){
  return async context=>{
    try{return await fn(context);}
    catch(e){return e.status?bad(e.message,e.status):bad('操作失敗，請重試。',500);}
  };
}
// Live publication + the caller's key grant for its generation, or null.
export async function grantFor(env,accountId){
  const pub=await env.DB.prepare('SELECT version,generation FROM publications WHERE live=1').first();
  if(!pub)return null;
  const grant=await env.DB.prepare('SELECT wrapped_key,wrap_iv,recovery_wrapped_key,recovery_iv,recovery_salt FROM account_keys WHERE account_id=? AND generation=?')
    .bind(accountId,pub.generation).first();
  if(!grant)return {pub,noGrant:true};
  return {pub,grant};
}

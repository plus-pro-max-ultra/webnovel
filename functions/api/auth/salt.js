import {json,sha256,allow,clientIp} from '../../_lib/core.js';
export const onRequestGet=async({env,request})=>{
  if(!await allow(env,'salt',clientIp(request),60))return json({error:'rate limited'},{status:429});
  const u=new URL(request.url).searchParams.get('username')||'';
  const key=u.trim().toLowerCase();
  const row=key?await env.DB.prepare('SELECT pass_salt FROM accounts WHERE username_key=? AND disabled_at IS NULL AND pending=0').bind(key).first():null;
  // Unknown usernames get a deterministic decoy salt so enumeration is not trivially possible.
  const salt=row?row.pass_salt:await sha256(`NL-DECOY:${env.SERVER_PEPPER||''}:${key}`);
  const safe=salt.slice(0,21)+'AQgw'[Math.floor('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(salt[21])/16)];
  return json({salt:safe});
};

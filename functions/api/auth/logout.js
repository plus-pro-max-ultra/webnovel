import {json,getSession,revokeSession,sessionCookie} from '../../_lib/core.js';
export const onRequestPost=async({env,request})=>{
  const s=await getSession(env,request);
  if(s)await revokeSession(env,s.tokenHash);
  return json({ok:true},{headers:{'set-cookie':sessionCookie('gone',0)}});
};

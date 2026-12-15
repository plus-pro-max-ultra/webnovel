import {json,getSession} from '../../_lib/core.js';
export const onRequestGet=async({env,request})=>{
  const s=await getSession(env,request);
  return json(s?{loggedIn:true,id:s.id,username:s.username,admin:s.admin}:{loggedIn:false});
};

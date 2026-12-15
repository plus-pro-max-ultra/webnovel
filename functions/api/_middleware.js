import {bad} from '../_lib/core.js';
export const onRequest=async context=>{
  const {request,env}=context;
  if(!env.DB||!env.SERVER_PEPPER)return bad('服務尚未設定。',503);
  if(!['GET','HEAD'].includes(request.method)&&request.headers.get('Origin')!==new URL(request.url).origin)
    return bad('來源不符。',403);
  try{
    const response=await context.next();
    const headers=new Headers(response.headers);
    headers.set('cache-control','no-store');
    headers.set('x-content-type-options','nosniff');
    headers.set('referrer-policy','no-referrer');
    return new Response(response.body,{status:response.status,headers});
  }catch{return bad('操作失敗，請重試。',500);}
};

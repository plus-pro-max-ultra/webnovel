const VERSION=1, ITERATIONS=600000;
export const CHUNK_SIZE=320*1024;
const enc=new TextEncoder();
function random(n){return crypto.getRandomValues(new Uint8Array(n));}
function b64(bytes){let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function un64(s,max){
  if(typeof s!=='string'||s.length>Math.ceil(max*4/3)||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid encoded value');
  const raw=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  if(raw.length>max||b64(raw)!==s)throw Error('Invalid encoded value');
  return raw;
}
function args(uid,...items){if(typeof uid!=='string'||!uid||uid.length>128)throw Error('Invalid account');return enc.encode(JSON.stringify(['novel-library',VERSION,uid,...items]));}
async function passwordKey(pass,salt){
  if(typeof pass!=='string'||pass.length<14||pass.length>512)throw Error('Passphrase must be 14 to 512 characters');
  const seed=await crypto.subtle.importKey('raw',enc.encode(pass),{name:'PBKDF2'},false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},seed,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function accountKey(master,uid){
  if(master.length!==32)throw Error('Invalid master key');
  const root=await crypto.subtle.importKey('raw',master,{name:'HKDF'},false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:args(uid,'account'),info:enc.encode('aes-gcm/v1')},root,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function seal(key,clear,aad){
  const iv=random(12), ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,clear);
  return {v:VERSION,iv:b64(iv),ct:b64(new Uint8Array(ct))};
}
async function open(key,env,aad,max){
  if(!env||env.v!==VERSION)throw Error('Invalid envelope');
  const iv=un64(env.iv,12),ct=un64(env.ct,max+16);
  if(iv.length!==12||ct.length<16)throw Error('Invalid envelope');
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},key,ct));
}
export async function setup(passphrase,uid){
  const master=random(32), salt=random(16);
  try{
    const key=await accountKey(master,uid);
    const wrapper={...await seal(await passwordKey(passphrase,salt),master,args(uid,'wrap')),salt:b64(salt)};
    return {key,wrapper,recoveryCode:'N1-'+b64(master)};
  }finally{master.fill(0);}
}
export async function unlock(passphrase,uid,wrapper){
  const salt=un64(wrapper.salt,16);if(salt.length!==16)throw Error('Invalid salt');
  const master=await open(await passwordKey(passphrase,salt),wrapper,args(uid,'wrap'),32);
  try{return await accountKey(master,uid);}finally{master.fill(0);}
}
export async function recover(code,uid){
  if(typeof code!=='string'||!code.startsWith('N1-'))throw Error('Invalid recovery code');
  const master=un64(code.slice(3),32);
  try{return await accountKey(master,uid);}finally{master.fill(0);}
}
export const randomId=()=>b64(random(18));
function chunkAAD(uid,object,rev,index,total){
  if(![object,rev].every(x=>typeof x==='string'&&/^[A-Za-z0-9_-]{24}$/.test(x))||!Number.isInteger(index)||!Number.isInteger(total)||total<1||total>500||index<0||index>=total)throw Error('Invalid chunk context');
  return args(uid,'chunk',object,rev,index,total);
}
export async function encryptValue(key,uid,object,rev,value){
  const clear=enc.encode(JSON.stringify(value)),total=Math.max(1,Math.ceil(clear.length/CHUNK_SIZE));
  if(total>500)throw Error('Object exceeds chunk limit');
  const parts=[];
  for(let i=0;i<total;i++)parts.push(await seal(key,clear.subarray(i*CHUNK_SIZE,(i+1)*CHUNK_SIZE),chunkAAD(uid,object,rev,i,total)));
  clear.fill(0);
  return parts;
}
export async function decryptValue(key,uid,object,rev,parts){
  if(!Array.isArray(parts)||!parts.length||parts.length>500)throw Error('Invalid chunk count');
  const decoder=new TextDecoder('utf-8',{fatal:true});let text='';
  for(let i=0;i<parts.length;i++){
    const chunk=await open(key,parts[i],chunkAAD(uid,object,rev,i,parts.length),CHUNK_SIZE);
    try{text+=decoder.decode(chunk,{stream:i!==parts.length-1});}finally{chunk.fill(0);}
  }
  return JSON.parse(text);
}

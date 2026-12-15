// Shared end-to-end encryption core for the single shared library.
// Runs in the browser (admin + reader) and in Node tests. The server never
// sees a raw library key, unlock secret, password, or book plaintext.
const utf8=new TextEncoder(), utf16=new TextDecoder();
const KEY=32, IV=12, PBKDF2_ITER=600_000; // OWASP PBKDF2-HMAC-SHA-256 minimum
export const CHUNK_SIZE=128*1024; // smaller wire chunks limit Free Worker CPU and keep D1 rows below 2 MB

const random=n=>crypto.getRandomValues(new Uint8Array(n));
export const encode=b=>btoa(Array.from({length:Math.ceil(b.length/8192)},(_,i)=>String.fromCharCode(...b.subarray(i*8192,(i+1)*8192))).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export function decode(s,n){
  if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid encoding');
  const b=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  if(n!==undefined&&b.length!==n)throw Error('Invalid encoding');
  return b;
}
const as=(b,usage)=>crypto.subtle.importKey('raw',b,'AES-GCM',false,[usage]);
export const json=b=>utf8.encode(JSON.stringify(b));
export const unjson=b=>JSON.parse(utf16.decode(b));
function aad(parts){
  for(const p of parts)if(typeof p!=='string'||!p||p.includes('|'))throw Error('Bad context');
  return utf8.encode(parts.join('|'));
}

// Library key and chunked book ciphertext (AAD binds version/book/chunk so a
// chunk cannot be replayed into another position, book, or publication).
export const generateLibraryKey=()=>random(KEY);
export async function encryptChunk(libKey,ctx,plain){
  const iv=random(IV);
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(['NL-C1',ctx])},await as(libKey,'encrypt'),plain);
  return {iv:encode(iv),data:new Uint8Array(data)};
}
export async function decryptChunk(libKey,ctx,{iv,data}){
  const out=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(iv,IV),additionalData:aad(['NL-C1',ctx])},await as(libKey,'decrypt'),data);
  return new Uint8Array(out);
}
export const encryptMeta=(libKey,ctx,obj)=>encryptChunk(libKey,'M'+ctx,json(obj));
export const decryptMeta=async(libKey,ctx,sealed)=>unjson(await decryptChunk(libKey,'M'+ctx,sealed));

// One slow PBKDF2 on the client, HKDF-split into independent purposes: the
// login verifier, the wrap key for the key bundle, and the private-state key.
// The server stores only an HMAC of the verifier and performs one fast SHA-256.
async function masterFrom(secret,salt){
  const base=await crypto.subtle.importKey('raw',typeof secret==='string'?utf8.encode(secret):secret,'PBKDF2',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:PBKDF2_ITER},base,256));
}
async function hkdf(master,info){
  const key=await crypto.subtle.importKey('raw',master,'HKDF',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt:new Uint8Array(0),info:utf8.encode(info)},key,256));
}
export async function deriveAccountSecrets(secret,salt){
  const master=await masterFrom(secret,salt);
  return {
    verifier:await hkdf(master,'novel/login-verifier/v1'),
    wrap:await hkdf(master,'novel/key-wrap/v1'),
    state:await hkdf(master,'novel/private-state/v1'),
  };
}
export const newSalt=()=>encode(random(16));

// The key bundle handed to the server on redeem/login: library key plus
// private-state key, wrapped by the password-derived wrap key, and a second
// copy wrapped by a recovery secret the user keeps offline.
async function wrapBundle(wrapKey,bundle){
  const iv=random(IV);
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(['NL-B1'])},await as(wrapKey,'encrypt'),json(bundle));
  return {iv:encode(iv),ct:encode(new Uint8Array(ct))};
}
async function unwrapBundle(wrapKey,sealed){
  const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(sealed.iv,IV),additionalData:aad(['NL-B1'])},await as(wrapKey,'decrypt'),decode(sealed.ct));
  return unjson(pt);
}
export async function sealKeyBundle(password,recoverySecret,libraryKey,generation,{salt=newSalt(),stateKey,unlockSecret=password}={}){
  const rSalt=newSalt();
  const p=await deriveAccountSecrets(password,decode(salt,16));
  const r=await deriveAccountSecrets(recoverySecret,decode(rSalt,16));
  const wrap=unlockSecret===password?p.wrap:(await deriveAccountSecrets(unlockSecret,decode(salt,16))).wrap;
  if(!stateKey)stateKey=random(KEY);
  const bundle={lib:encode(libraryKey),gen:generation,state:encode(stateKey||p.state)};
  // Recovery unwraps the library key and a recovery-held copy of the state key.
  const recoveryBundle={lib:encode(libraryKey),gen:generation,state:encode(stateKey||p.state)};
  return {
    salt,
    verifier:encode(p.verifier),
    wrapped:await wrapBundle(wrap,bundle),
    recoverySalt:rSalt,
    recoveryWrapped:await wrapBundle(r.wrap,recoveryBundle),
  };
}
export async function openKeyBundle(password,salt,sealed){
  const p=await deriveAccountSecrets(password,decode(salt,16));
  const bundle=await unwrapBundle(p.wrap,sealed);
  return {libraryKey:decode(bundle.lib,KEY),generation:bundle.gen,stateKey:decode(bundle.state,KEY),verifier:encode(p.verifier)};
}
export async function openRecoveryBundle(recoverySecret,recoverySalt,sealed){
  const r=await deriveAccountSecrets(recoverySecret,decode(recoverySalt,16));
  const bundle=await unwrapBundle(r.wrap,sealed);
  return {libraryKey:decode(bundle.lib,KEY),generation:bundle.gen,stateKey:decode(bundle.state,KEY)};
}

// Private reading state (progress, settings, bookmarks): encrypted with the
// account's own state key. Neither the library key nor the server can read it.
export async function encryptState(stateKey,kind,obj){
  const sealed=await encryptChunk(stateKey,'S'+kind,json(obj));
  return {iv:sealed.iv,data:encode(sealed.data)};
}
export const decryptState=async(stateKey,kind,sealed)=>unjson(await decryptChunk(stateKey,'S'+kind,{iv:sealed.iv,data:decode(sealed.data)}));

// Invite: two independent secrets travel in the URL fragment only. The claim
// is the server's redemption credential (stored as a hash); the wrap secret
// unseals the library-key envelope on the invitee's device.
export async function buildInvite(libraryKey,generation){
  const claim=encode(random(KEY)), secret=random(KEY), nonce=random(IV);
  try{
    const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:aad(['NL-I1',String(generation),claim])},await as(secret,'encrypt'),libraryKey);
    return {
      serverPart:{claimHash:await digest(claim),envelope:encode(new Uint8Array(sealed)),envelopeIv:encode(nonce),generation},
      handoff:`NL1.${claim}.${encode(secret)}`,
    };
  }finally{secret.fill(0);}
}
export function splitInvite(handoff){
  if(typeof handoff!=='string')throw Error('Invalid invitation');
  const [v,claim,secret]=handoff.split('.');
  if(v!=='NL1')throw Error('Invalid invitation');
  decode(claim,KEY);decode(secret,KEY);
  return {claim,secret};
}
export async function unwrapInvite({claim,secret},received){
  const out=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(received.envelopeIv,IV),additionalData:aad(['NL-I1',String(received.generation),claim])},await as(decode(secret,KEY),'decrypt'),decode(received.envelope));
  return {libraryKey:new Uint8Array(out),generation:received.generation};
}
export async function digest(s){
  return encode(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof s==='string'?utf8.encode(s):s)));
}
export const newId=()=>encode(random(16));
export const newRecoveryCode=()=>encode(random(24));

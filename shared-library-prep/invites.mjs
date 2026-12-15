const utf8=new TextEncoder(), size=32;
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const encode=b=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function decode(s,n){
  if(typeof s!=='string'||s.length!==Math.ceil(n*8/6)||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid token');
  const b=Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  if(b.length!==n||encode(b)!==s)throw Error('Invalid token');return b;
}
const as=async b=>crypto.subtle.importKey('raw',b,'AES-GCM',false,['encrypt','decrypt']);
function context(claim,version){
  if(!Number.isSafeInteger(version)||version<1)throw Error('Invalid key generation');
  decode(claim,size).fill(0);
  return utf8.encode(JSON.stringify(['novel/shared-library/invite/v1',version,claim]));
}
export function createLibraryKey(){return random(size);}
export async function buildInvite(libraryKey,version){
  const claim=encode(random(size)), secret=random(size), nonce=random(12);
  if(!(libraryKey instanceof Uint8Array)||libraryKey.length!==size)throw Error('Invalid library key');
  try{
    const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:context(claim,version)},await as(secret),libraryKey);
    return {
      // A server request may carry this object only. Storage should persist a digest of the claim.
      issueRequest:{claim,version,iv:encode(nonce),sealed:encode(new Uint8Array(sealed))},
      // This transferable packet must stay off the server. The link puts it only in #fragment.
      handoff:`NL1.${claim}.${encode(secret)}`
    };
  }finally{secret.fill(0);}
}
export function splitInvite(handoff){
  if(typeof handoff!=='string'||handoff.length!==91)throw Error('Invalid invitation');
  const [v,claim,secret]=handoff.split('.');
  if(v!=='NL1')throw Error('Invalid invitation');
  decode(claim,size).fill(0);decode(secret,size).fill(0);
  return {serverRequest:{claim},secret};
}
export async function unwrapInvite({claim,secret},received){
  const aid=context(claim,received.version);
  const token=decode(secret,size);
  try{
    return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(received.iv,12),additionalData:aid},await as(token),decode(received.sealed,48)));
  }finally{token.fill(0);}
}

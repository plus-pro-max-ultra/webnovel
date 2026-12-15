(function(){
'use strict';
window.BOOKS ||= [];
let db;
function store(){
  return db ||= new Promise((resolve,reject)=>{
    const request=indexedDB.open('novel-local-library',1);
    request.onupgradeneeded=()=>{
      const books=request.result.createObjectStore('books',{keyPath:'id'});
      books.createIndex('fingerprint','fingerprint',{unique:true});
    };
    request.onsuccess=()=>{const d=request.result;d.onversionchange=()=>{d.close();db=null;};resolve(d);};
    request.onblocked=()=>reject(new Error('請關閉其他小說站分頁後重試。'));
    request.onerror=()=>reject(request.error);
  }).catch(e=>{db=null;throw e;});
}
async function execute(mode, action){
  const d=await store();
  return new Promise((resolve,reject)=>{
    const tx=d.transaction('books',mode);
    let request;
    tx.oncomplete=()=>resolve(request?.result);
    tx.onabort=()=>reject(tx.error||new Error('儲存未完成。'));
    try {request=action(tx.objectStore('books'));}catch(e){tx.abort();reject(e);}
  });
}
function parse(file){
  return new Promise((resolve,reject)=>{
    const worker=new Worker('import-worker.js');
    const timer=setTimeout(()=>{worker.terminate();reject(new Error('解析逾時，請試較小的檔案。'));},90000);
    const clean=()=>{clearTimeout(timer);worker.terminate();};
    worker.onmessage=({data})=>{clean();if(data.error)reject(new Error(data.error));else resolve(data.book);};
    worker.onerror=()=>{clean();reject(new Error('讀取程式無法啟動。請重新開啟本頁後再試。'));};
    worker.postMessage(file);
  });
}
const list=()=>execute('readonly',s=>s.getAll());
const ready=list().then(books=>{window.BOOKS ||= [];if(!window.NL_SERVER)window.BOOKS.push(...books);return true;}).catch(()=>false);
async function addFile(file){
  const book=await parse(file);
  const prior=await execute('readonly',s=>s.index('fingerprint').get(book.fingerprint));
  if(prior){if(!window.BOOKS.some(b=>b.id===prior.id))window.BOOKS.push(prior);return {book:prior,duplicate:true};}
  try {await execute('readwrite',s=>s.add(book));}
  catch(e){throw new Error(e.name==='ConstraintError'?'已由另一個分頁匯入。請重新整理。':'無法儲存書籍。請確認瀏覽器允許本機儲存且有足夠空間。');}
  window.BOOKS.push(book);return {book,duplicate:false};
}
async function remove(id){
  await execute('readwrite',s=>s.delete(id));
  const index=window.BOOKS.findIndex(b=>b.id===id);if(index>=0)window.BOOKS.splice(index,1);
}
const raster=/^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
function rasterURL(book,index){const v=book?.images?.[index];return typeof v==='string'&&raster.test(v)?v:'';}
function validateBackupBooks(value){
  function invalid(){throw new Error('書庫備份格式不符。');}
  let size=0;const ids=new Set(), hashes=new Set();
  if(!Array.isArray(value)||value.length>10000)invalid();
  function str(v,max){if(typeof v!=='string'||v.length>max)invalid();size+=v.length;if(size>90*1024*1024)invalid();return v;}
  const pars=a=>{if(!Array.isArray(a)||a.length>250000||!a.length)invalid();return a.map(p=>str(p,8*1024*1024));};
  return value.map(b=>{
    if(!b||typeof b.id!=='string'||!/^local-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(b.id)||typeof b.fingerprint!=='string'||!/^[a-f0-9]{64}$/.test(b.fingerprint)||ids.has(b.id)||hashes.has(b.fingerprint))invalid();
    ids.add(b.id);hashes.add(b.fingerprint);
    if(!Array.isArray(b.chapters)||!b.chapters.length||b.chapters.length>5000)invalid();
    const images=b.images||[];
    if(!Array.isArray(images)||images.length>500)invalid();
    for(const url of images){if(!raster.test(str(url,4*1024*1024+32)))invalid();}
    const chapters=b.chapters.map(c=>{
      if(!c||!c.original)invalid();
      const paras=pars(c.paras),parasSimp=pars(c.parasSimp),original=pars(c.original.paras);
      if(paras.length!==parasSimp.length||paras.length!==original.length)invalid();
      const pics=c.illustrations||[];
      if(!Array.isArray(pics)||pics.length>500)invalid();
      const illustrations=pics.map(x=>{if(!x||!Number.isInteger(x.index)||!images[x.index]||!Number.isInteger(x.before)||x.before<0||x.before>paras.length)invalid();return {index:x.index,before:x.before,alt:str(x.alt,240)};});
      return {illustrations,title:str(c.title,1000),titleSimp:str(c.titleSimp,1000),paras,parasSimp,original:{title:str(c.original.title,8000),paras:original}};
    });
    return {id:b.id,fingerprint:b.fingerprint,title:str(b.title,500),author:str(b.author,500),titleSimp:str(b.titleSimp,500),authorSimp:str(b.authorSimp,500),originalTitle:str(b.originalTitle,240),images,coverIndex:Number.isInteger(b.coverIndex)&&images[b.coverIndex]?b.coverIndex:-1,summary:str(b.summary,10000),chapters,cat:'本機匯入',status:'未提供',titleFromFilename:b.titleFromFilename===true,skippedImages:Number.isSafeInteger(b.skippedImages)?b.skippedImages:0};
  });
}
async function replaceBooks(books){
  await execute('readwrite',s=>{s.clear();for(const b of books)s.add(b);});
  window.BOOKS.splice(0,window.BOOKS.length,...window.BOOKS.filter(b=>!b.fingerprint),...books);
}
window.NovelLibrary={ready,list,addFile,remove,replaceBooks,validateBackupBooks,rasterURL};
})();

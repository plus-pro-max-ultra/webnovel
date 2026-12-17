import {cp, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
const dest=path.resolve(process.argv[2] || 'dist');
if(dest===process.cwd() || !dest.endsWith(`${path.sep}dist`))throw Error('Use a new dist directory.');
await mkdir(dest,{recursive:false});
const assets='index.html 404.html reader.html book.html shan.html sea.html about.html settings.html me.html privacy.html terms.html login.html admin.html site.css main.css style.css main.js site.js app.js local-library.js cloud-library.js login.js admin.js import-worker.js s2t.js taxonomy.js taxonomy-sea.js noise-d.png noise-l.png manifest.webmanifest icon.png icon-large.png'.split(' ');
const hash=createHash('sha256');
const earlyZoom=await readFile(new URL('./early-zoom.js',import.meta.url),'utf8');
const zoomPages=new Set(['index.html','reader.html','book.html','shan.html','sea.html','settings.html','me.html']);
const clearZoom="try{sessionStorage.removeItem('nl.paint.zoom')}catch(_){}";
for (const f of assets){
 let bytes=await readFile(f);
 if(f.endsWith('.html'))bytes=Buffer.from(bytes.toString('utf8').replace('</head>','<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon.png"></head>').replace(/<script src="data\.js"><\/script>/g,''));
 if(zoomPages.has(f)||f==='login.html')bytes=Buffer.from(bytes.toString('utf8').replace('<head>','<head><script>'+(f==='login.html'?clearZoom:earlyZoom)+'</script>'));
 hash.update(f).update(bytes);await writeFile(path.join(dest,f),bytes);
}
await cp('_headers',path.join(dest,'_headers'));
await cp('third-party-notices',path.join(dest,'third-party-notices'),{recursive:true});
async function hashDir(dir){
 for(const e of (await readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  const item=path.join(dir,e.name);
  if(e.isDirectory())await hashDir(item);
  else hash.update(item).update(await readFile(item));
 }
}
await hashDir('functions');
await hashDir('third-party-notices');
for(const f of ['_headers','sync-cloudflare/schema-v17.sql','package-lock.json'])hash.update(f).update(await readFile(f));
await writeFile(path.join(dest,'build-id.txt'),hash.digest('hex')+'\n');
console.log(`Release staged: ${dest} (${assets.length} assets; no service worker)`);

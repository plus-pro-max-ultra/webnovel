import { unzipSync } from 'fflate';
import { DOMParser } from '@xmldom/xmldom';
import { Converter } from 'opencc-js';

export const FILE_LIMIT = 32 * 1024 * 1024;
const EXPANDED_LIMIT = 64 * 1024 * 1024;
const TEXT_LIMIT = 8 * 1024 * 1024;
const fail = message => { throw new Error(message); };
const clean = s => (s || '').replace(/[\t\r\n ]+/g, ' ').trim();
const all = (node, name) => Array.from(node.getElementsByTagNameNS('*', name));
const text = (node, name) => clean(all(node, name)[0]?.textContent);
const first = (node, name) => all(node, name)[0];
const xml = (bytes, pathname) => {
  if (!bytes) fail('EPUB 缺少必要檔案。');
  const source = decode(bytes).replace(/<!DOCTYPE\s+html\s*>/i, '');
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) fail('EPUB 的 XML 使用不支援的宣告。');
  try {
    return new DOMParser({onError: (level, message) => { if (level !== 'warning') throw Error(message); }}).parseFromString(source, 'application/xml');
  } catch { fail('EPUB 的 XML 格式無法讀取。'); }
};
function decode(bytes) {
  let enc = 'utf-8';
  if (bytes[0] === 0xff && bytes[1] === 0xfe) enc = 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) enc = 'utf-16be';
  try {
    const s = new TextDecoder(enc,{fatal:true}).decode(bytes);
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s)) fail('Invalid text');
    return s;
  } catch { fail('無法讀取文字編碼。請將檔案另存為 UTF-8 後重試。'); }
}
function internal(base, relative) {
  if (!relative || relative.startsWith('/') || /[:\\?#]/.test(relative)) fail('EPUB 的檔案路徑不受支援。');
  const parts = base.split('/'); parts.pop();
  for (let part of relative.split('/')) {
    try { part = decodeURIComponent(part); } catch { fail('EPUB 的路徑編碼損壞。'); }
    if (/[/:\\\u0000]/.test(part)) fail('EPUB 的檔案路徑不受支援。');
    if (part === '..') { if (!parts.length) fail('EPUB 的檔案路徑不受支援。'); parts.pop(); }
    else if (part && part !== '.') parts.push(part);
  }
  return parts.join('/');
}
function inlineRaster(data) {
  if (!data || data.byteLength > 3*1024*1024) return '';
  let type = '';
  if (data.length>=24 && data[0]===0x89 && [0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>data[i+1]===v)) {
    const head=new DataView(data.buffer,data.byteOffset,data.byteLength);
    const w=head.getUint32(16),h=head.getUint32(20);
    if(!w||!h||w*h>24000000)return '';
    type='png';
  } else if (data.length>=4 && data[0]===0xff && data[1]===0xd8 && data[2]===0xff) type='jpeg';
  if(!type)return '';
  let raw='';for(let i=0;i<data.length;i+=8192)raw+=String.fromCharCode(...data.subarray(i,i+8192));
  return `data:image/${type};base64,${btoa(raw)}`;
}
function epub(bytes) {
  const names = new Set(); let expanded = 0; let entries;
  try { entries = unzipSync(bytes, {filter(entry) {
    expanded += Math.max(entry.size, entry.originalSize);
    if (expanded > EXPANDED_LIMIT || names.size >= 3500 || names.has(entry.name)) fail('Invalid ZIP inventory');
    names.add(entry.name);
    return true;
  }}); } catch { fail('EPUB 壓縮檔損壞，或超過解壓縮大小上限。'); }
  if (!entries.mimetype || decode(entries.mimetype).trim() !== 'application/epub+zip') fail('這個檔案不是有效的 EPUB。');
  const container = xml(entries['META-INF/container.xml']);
  const opfPath = internal('', first(container,'rootfile')?.getAttribute('full-path'));
  const opf = xml(entries[opfPath]);
  if (opf.documentElement?.localName !== 'package') fail('EPUB 缺少書目資料。');
  const metadata = first(opf,'metadata') || opf;
  const manifest = first(opf,'manifest'), spine = first(opf,'spine');
  if (!manifest || !spine) fail('EPUB 缺少檔案索引或閱讀順序。');
  const byId = new Map(all(manifest,'item').map(n => [n.getAttribute('id'), n]));
  const used = new Set(); const chapters = [];
  let skippedImages = 0, mediaSize = 0;
  const images=[], pathIndex=new Map();
  function addImage(filePath) {
    if(pathIndex.has(filePath))return pathIndex.get(filePath);
    const image=inlineRaster(entries[filePath]);
    if(!image||mediaSize+image.length>12*1024*1024||images.length>=500)return -1;
    const id=images.length;images.push(image);pathIndex.set(filePath,id);mediaSize+=image.length;return id;
  }
  const coverNode=all(manifest,'item').find(n=>(n.getAttribute('properties')||'').split(/\s+/).includes('cover-image'))
    || byId.get(all(metadata,'meta').find(n=>n.getAttribute('name')==='cover')?.getAttribute('content'));
  let coverIndex=-1;
  if(coverNode){try {coverIndex=addImage(internal(opfPath,coverNode.getAttribute('href')));}catch{}if(coverIndex<0)skippedImages++;}
  for (const ref of all(spine,'itemref')) {
    if (ref.getAttribute('linear') === 'no') continue;
    const id = ref.getAttribute('idref'), item = byId.get(id);
    if (!item || used.has(id) || !/^(application\/xhtml\+xml|text\/html)$/.test(item.getAttribute('media-type'))) fail('EPUB 的章節索引缺漏、重複或使用不支援的格式。');
    used.add(id);
    const pathname = internal(opfPath, item.getAttribute('href'));
    const doc = xml(entries[pathname], pathname), body = first(doc,'body');
    if (!body) fail('EPUB 有章節缺少正文。');
    const heading = first(body,'h1') || first(body,'h2') || first(body,'h3');
    const paras = [], illustrations=[]; let buffer = '';
    const flush = () => { const s = clean(buffer); if (s) paras.push(s); buffer = ''; };
    const walk = (node, depth=0) => {
      if (depth>128) fail('EPUB 章節結構過深。');
      if (node.nodeType === 3 || node.nodeType === 4) { buffer += node.nodeValue; return; }
      if (node.nodeType !== 1 || node === heading) return;
      const tag = node.localName.toLowerCase();
      if (['img','image','svg'].includes(tag)) {
        let index=-1;
        if(tag==='img')try{index=addImage(internal(pathname,node.getAttribute('src')));}catch{}
        if(index<0)skippedImages++;
        else{flush(); if(illustrations.length<500)illustrations.push({index,before:paras.length,alt:clean(node.getAttribute('alt')).slice(0,240)});else skippedImages++;}
        return;
      }
      if (['script','style','iframe','noscript','video','audio','object','link'].includes(tag)) return;
      const block = /^(?:p|br|div|li|pre|section|blockquote|h[1-6])$/.test(tag);
      if (block) flush();
      for(let child=node.firstChild;child;child=child.nextSibling) walk(child,depth+1);
      if (block) flush();
    };
    walk(body); flush();
    if (!paras.length&&illustrations.length) paras.push('');
    if (paras.length) chapters.push({title:clean(heading?.textContent) || text(doc,'title'),paras,illustrations});
  }
  return { title:text(metadata,'title'), author:text(metadata,'creator'), summary:text(metadata,'description'), chapters, skippedImages, images, coverIndex };
}
function plain(bytes) {
  const chapters = []; let current;
  for (const line of decode(bytes).split(/\r\n|\r|\n/)) {
    const label = line.trim(); if (!label) continue;
    if (/^第[零〇一二三四五六七八九十百千萬万兩两\d]+[章回節节卷](?:[\s：:、.\-]|$)/u.test(label)) {
      if (current && !current.paras.length) fail('TXT 有標出章名、但沒有正文的章節。');
      current = { title:label, paras:[] }; chapters.push(current);
    } else {
      if (!current) { current = { title:'', paras:[] }; chapters.push(current); }
      current.paras.push(line);
    }
  }
  if (current && !current.paras.length) fail('TXT 的最後一章沒有正文。');
  return { chapters };
}
let toTrad, toSimp;
function variants(s) {
  toTrad ||= Converter({from:'cn', to:'t'});
  toSimp ||= Converter({from:'t', to:'cn'});
  return [toTrad(s), toSimp(s)];
}
export async function parseFile(file) {
  const type = file.name.split('.').at(-1).toLowerCase();
  if (type !== 'txt' && type !== 'epub') fail('請選擇 TXT 或 EPUB 檔。');
  if (!file.size || file.size > FILE_LIMIT) fail('檔案是空的，或超過 32 MiB。');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const data = type === 'epub' ? epub(bytes) : plain(bytes);
  if (!data.chapters.length) fail('未讀到任何正文。');
  const chars = data.chapters.reduce((total,c) => total+c.paras.reduce((n,s)=>n+s.length,0),0);
  if (chars > TEXT_LIMIT || data.chapters.length > 5000) fail('文字或章節數量超過本版匯入上限。');
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const fingerprint = Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('');
  const displayTitle = data.title || file.name.replace(/\.[^.]+$/,'') || '未提供';
  const [title,titleSimp] = variants(displayTitle.slice(0,240)), [author,authorSimp] = variants((data.author || '未提供').slice(0,240));
  return { id:'local-'+crypto.randomUUID(), fingerprint, title, titleSimp, author, authorSimp, originalTitle:displayTitle.slice(0,240),
    skippedImages:data.skippedImages||0, titleFromFilename:!data.title, images:data.images||[],coverIndex:data.coverIndex??-1,
    cat:'本機匯入', status:'未提供', summary:variants((data.summary||'未提供').slice(0,4000))[0],
    chapters: data.chapters.map((c,i)=> {
      const inferred=c.title || (i===0&&data.chapters.length>1?'前言':`第 ${i+1} 節`);
      const [title,titleSimp] = variants(inferred.slice(0,500));
      const pairs = c.paras.map(variants);
      return { title,titleSimp, paras:pairs.map(p=>p[0]), parasSimp:pairs.map(p=>p[1]), illustrations:c.illustrations||[], original:{title:c.title,paras:c.paras} };
    })
  };
}

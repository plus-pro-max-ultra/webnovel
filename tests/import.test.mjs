import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync,strToU8} from 'fflate';
import {parseFile} from '../src/import.mjs';
function file(name,text){return new File([text],name);}
function epub(opfExtra='',xhtml='<html><head><title>雨天</title></head><body><h1>第一章 雨天</h1><p>今天要理发。</p><p>角括號 &lt;正文&gt;。</p><img src="remote.jpg"/></body></html>'){
  return file('EPUB測試.epub',zipSync(Object.fromEntries(Object.entries({mimetype:'application/epub+zip','META-INF/container.xml':'<container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>',
    'OPS/book.opf':`<package><metadata><title>測試書目</title></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/>${opfExtra}</spine></package>`,
    'OPS/a.xhtml':xhtml}).map(([k,v])=>[k,strToU8(v)]))));
}
test('TXT: two chapters, both scripts, original preserved and fingerprint stable',async()=>{
 const input=file('測試.txt','第一章 開始\n今天要理发。\n第二章 回家\n网絡正常。');
 const a=await parseFile(input), b=await parseFile(input);
 assert.equal(a.chapters.length,2);assert.equal(a.authorSimp,'未提供');assert.equal(a.chapters[0].paras[0],'今天要理髮。');
 assert.equal(a.chapters[0].parasSimp[0],'今天要理发。');assert.equal(a.chapters[0].original.paras[0],'今天要理发。');
 assert.equal(a.fingerprint,b.fingerprint);assert.notEqual(a.id,b.id);
});
test('EPUB: local spine order, plain text, metadata fallback and image notice',async()=>{
 const b=await parseFile(epub());assert.equal(b.title,'測試書目');assert.equal(b.author,'未提供');
 assert.deepEqual(b.chapters[0].paras,['今天要理髮。','角括號 <正文>。']);assert.equal(b.skippedImages,1);
});
test('clear format errors without replacing existing data',async()=>{
 await assert.rejects(parseFile(file('a.txt',new Uint8Array([128,129,130]))),/UTF-8/);
 await assert.rejects(parseFile(file('a.txt','\n\n')),/正文/);
 await assert.rejects(parseFile(file('a.txt','第一章\n第二章\n文')),/沒有正文/);
 await assert.rejects(parseFile(file('a.epub','not a zip')),/壓縮檔/);
 await assert.rejects(parseFile(epub('<itemref idref="a"/>')),/重複/);
});

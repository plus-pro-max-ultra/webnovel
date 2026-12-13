(function(){
'use strict';
var b=window.NOVEL_SAMPLE, q=new URLSearchParams(location.search);
var ch=Number(q.get('ch')), p=Number(q.get('p'));
if(q.get('book')!==b.id||!Number.isInteger(ch)||!b.chapters[ch]){location.replace('book.html?id='+b.id+'#contents');return;}
var current=b.chapters[ch], article=document.querySelector('article');
if(!Number.isInteger(p)||p<0||p>=current.paras.length)p=0;
V2.openSample(ch,p);
document.title=current.title+'｜'+b.title;
var h=document.createElement('h2');h.textContent=current.title;article.append(h);
current.paras.forEach((text,i)=>{var node=document.createElement('p');node.textContent=text;node.id='para-'+i;article.append(node);});
var nav=document.querySelector('.sample-reading nav');
for(var [idx,label] of [[ch-1,'上一章'],[ch+1,'下一章']]){
  if(!b.chapters[idx])continue;
  var link=document.createElement('a');link.className='linkline';link.href='chapter.html?book='+b.id+'&ch='+idx;link.textContent=label+'：'+b.chapters[idx].title;nav.append(link);
}
if(p>0)document.getElementById('para-'+p).scrollIntoView();
})();

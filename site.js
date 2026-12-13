(function(){
'use strict';
var BOOKS=window.BOOKS||[];
function ld(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function rm(k){try{localStorage.removeItem(k);}catch(e){}}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function by(id){for(var i=0;i<BOOKS.length;i++)if(BOOKS[i].id===id)return BOOKS[i];return null;}
var DEF={theme:'paper',mode:'scroll',turn:'curl',ls:'n',fs:17,gap:'mid',font:'sans',script:'trad',lastLight:'paper',awake:'off',asp:3};
var ENUM={theme:['paper','cream','dark'],lastLight:['paper','cream'],mode:['scroll','paged'],turn:['slide','cover','curl'],ls:['n','w','x'],gap:['dense','mid','loose'],font:['sans','serif'],script:['trad','simp'],awake:['on','off']};
function cleanS(o){var r=Object.assign({},DEF);if(o&&typeof o==='object'&&!Array.isArray(o)){Object.keys(DEF).forEach(function(k){var v=o[k];if(ENUM[k]){if(ENUM[k].indexOf(v)>=0)r[k]=v;}else if(typeof v==='number'&&isFinite(v)){r[k]=k==='fs'?Math.max(14,Math.min(28,Math.round(v))):Math.max(1,Math.min(10,Math.round(v)));}});}return r;}
function arr(v){return Array.isArray(v)?v:[];}
function okPos(id,v){var b=by(id);return !!(b&&v&&typeof v==='object'&&Number.isInteger(v.ch)&&v.ch>=0&&v.ch<b.chapters.length&&typeof v.p==='number'&&isFinite(v.p)&&v.p>=0);}
var S=cleanS(ld('rd.settings',{}));
function saveS(){sv('rd.settings',S);}
function applyTheme(){document.documentElement.dataset.theme=S.theme;var tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content={paper:'#FAF7F0',cream:'#F1E6CC',dark:'#1B1B1B'}[S.theme]||'#FAF7F0';document.documentElement.dataset.font=S.font;
  var w=document.getElementById('wrap');if(w)w.style.setProperty('--font',S.font==='serif'?'"Songti TC","Noto Serif TC","Source Han Serif TC","Noto Serif CJK TC","PMingLiU",serif':'');}
// migrate old single-book keys
(function(){try{if(localStorage.getItem('rd.pos')&&!localStorage.getItem('rd.pos.yuhou')){localStorage.setItem('rd.pos.yuhou',localStorage.getItem('rd.pos'));localStorage.removeItem('rd.pos');}
 if(localStorage.getItem('rd.bm')&&!localStorage.getItem('rd.bm.yuhou')){localStorage.setItem('rd.bm.yuhou',localStorage.getItem('rd.bm'));localStorage.removeItem('rd.bm');}}catch(e){}})();
function shelf(){return arr(ld('rd.shelf',[])).filter(function(id){return typeof id==='string'&&!!by(id);});}
function inShelf(id){return shelf().indexOf(id)>=0;}
function toggleShelf(id){var s=shelf(),i=s.indexOf(id);if(i>=0)s.splice(i,1);else s.unshift(id);sv('rd.shelf',s);return i<0;}
function pos(id){var v=ld('rd.pos.'+id,null);return okPos(id,v)?v:null;}
function bm(id){var v=ld('rd.bm.'+id,null);return okPos(id,v)?v:null;}
function hist(){return arr(ld('rd.hist',[])).filter(function(h){return h&&typeof h==='object'&&typeof h.id==='string'&&okPos(h.id,h)&&typeof h.t==='number'&&isFinite(h.t);});}
function ago(t){var d=Date.now()-t,m=Math.floor(d/60000);if(m<1)return '剛剛';if(m<60)return m+' 分鐘前';var h=Math.floor(m/60);if(h<24)return h+' 小時前';return Math.floor(h/24)+' 天前';}
function chNo(t){var m=/^第[^\s　]+?章/.exec(t);return m?m[0]:t.replace('　',' ');}
function pad(n){return n<10?'0'+n:''+n;}
function when(t){var d=new Date(t);if(Date.now()-t<6048e5)return ago(t);return pad(d.getMonth()+1)+'/'+pad(d.getDate());}
function dstr(t){var d=new Date(t);return pad(d.getMonth()+1)+'/'+pad(d.getDate());}
var COLORS=['#6b7a6a','#7a6b5e','#5e6b7a','#7a5e66','#6a6a5a','#5f5f6e'];
function cover(b,lg){var c=COLORS[(b.title.charCodeAt(0)+b.title.length)%COLORS.length];var t=b.title.length>6?b.title.slice(0,6):b.title;return '<div class="cv'+(lg?' lg':'')+'" style="background:'+c+'" aria-hidden="true">'+esc(t)+'</div>';}
function wan(w){return w>=10?Math.round(w)+' 萬字':w.toFixed(1)+' 萬字';}
function meta(b){return esc(b.author)+' · '+esc(b.cat)+' · '+esc(b.status)+' · '+wan(b.words);}
function bookRow(b,extra){return '<a class="row" href="book.html?id='+encodeURIComponent(b.id)+'">'+cover(b)+'<div class="in"><p class="t">'+esc(b.title)+'</p><p class="m">'+meta(b)+'</p><p class="s">'+esc(b.summary)+'</p>'+(extra||'')+'</div></a>';}
function empty(msg,href,label){return '<div class="empty"><p>'+esc(msg)+'</p>'+(href?'<a class="btn ob pri" href="'+href+'">'+esc(label)+'</a>':'')+'</div>';}
var toastT;function toast(m){var t=document.getElementById('toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},2000);}
function qs(k){return new URLSearchParams(location.search).get(k);}

var ICON={search:'<circle cx="9" cy="9" r="5.5"/><path d="M13.5 13.5L17 17"/>',
 home:'<path d="M3 9l7-6 7 6v8H3z"/><path d="M8 17v-5h4v5"/>',cat:'<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="11" y="3" width="6" height="6" rx="1"/><rect x="3" y="11" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/>',
 rank:'<path d="M4 17V9M10 17V4M16 17v-6"/>',shelf:'<path d="M4 3h5v14H4zM11 5h5v12h-5z"/>',set:'<path d="M3 6h14M3 10h14M3 14h14"/><circle cx="7" cy="6" r="1.6" fill="var(--bg)"/><circle cx="13" cy="10" r="1.6" fill="var(--bg)"/><circle cx="8" cy="14" r="1.6" fill="var(--bg)"/>'};
function svg(n){return '<svg viewBox="0 0 20 20" aria-hidden="true">'+ICON[n]+'</svg>';}
var TABS=[['home','index.html','首頁'],['cat','category.html','分類'],['rank','rank.html','排行'],['shelf','shelf.html','書架'],['set','settings.html','設定']];
var TITLES={home:'小說站',category:'分類',rank:'排行榜',shelf:'書架',search:'搜尋',settings:'設定',about:'關於與說明',book:'書籍',author:'作者',notfound:'找不到頁面'};

function shell(name,back){
  var w=document.getElementById('wrap');
  var tab={home:'home',category:'cat',rank:'rank',shelf:'shelf',settings:'set'}[name];
  var h='<header class="hd">'+(name==='home'?'':'<a class="btn bk" href="'+(back||'index.html')+'"><svg class="bki" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg>返回</a>')+'<h1>'+TITLES[name]+'</h1>'+(name==='search'?'':'<a class="btn ib" href="search.html" aria-label="搜尋">'+svg('search')+'</a>')+'</header><main id="main"></main>';
  h+='<nav class="tabbar" aria-label="主選單">'+TABS.map(function(t){return '<a href="'+t[1]+'"'+(t[0]===tab?' aria-current="page"':'')+'>'+svg(t[0])+t[2]+'</a>';}).join('')+'</nav>';
  w.innerHTML=h;return document.getElementById('main');
}

var P={};
P.home=function(m){
  var hs=hist(),h='';
  if(hs.length){var x=hs[0],b=by(x.id);h+='<div class="cont">'+cover(b)+'<div class="in"><p class="t">'+esc(b.title)+'</p><p class="m ln"><span class="e">讀到 '+esc(b.chapters[x.ch].title.replace('　',' '))+'</span><span class="w"> · '+when(x.t)+'</span></p></div><a class="btn go" href="reader.html?book='+encodeURIComponent(b.id)+'">繼續</a></div>';}
  var rec=BOOKS.slice().sort(function(a,b){return b.hot-a.hot;});
  h+='<section class="sec"><div class="sec-t"><h2>今日推薦</h2><a href="rank.html">排行榜</a></div>'+rec.slice(0,3).map(function(b){return bookRow(b);}).join('')+'</section>';
  h+='<section class="sec"><div class="sec-t"><h2>分類</h2><a href="category.html">全部分類</a></div><div class="chips">'+cats().map(function(c){return '<a class="chip" href="category.html?cat='+encodeURIComponent(c)+'">'+esc(c)+'</a>';}).join('')+'</div></section>';
  var nw=BOOKS.slice().sort(function(a,b){return a.updated<b.updated?1:-1;});
  h+='<section class="sec"><div class="sec-t"><h2>最近更新</h2></div>'+nw.map(function(b){return '<a class="mini" href="book.html?id='+encodeURIComponent(b.id)+'"><span class="c">'+esc(b.cat)+'</span><span class="n">'+esc(b.title)+'　'+esc(b.chapters[b.chapters.length-1].title.replace('　',' '))+'</span><span class="d">'+b.updated.slice(5).replace('-','/')+'</span></a>';}).join('')+'</section><p class="note" style="padding:14px 0 8px;text-align:center"><a class="lk" href="about.html">關於與說明</a></p>';
  m.innerHTML=h;
};
function cats(){var o=[];BOOKS.forEach(function(b){if(o.indexOf(b.cat)<0)o.push(b.cat);});return o;}

P.category=function(m){
  var cat=qs('cat')||'',st='',so='hot',wd='';
  function draw(){
    var l=BOOKS.filter(function(b){return (!cat||b.cat===cat)&&(!st||b.status===st)&&(!wd||(wd==='a'?b.words<10:wd==='b'?b.words>=10&&b.words<50:wd==='c'?b.words>=50&&b.words<100:b.words>=100));});
    l.sort(function(a,b){return so==='hot'?b.hot-a.hot:so==='new'?(a.updated<b.updated?1:-1):b.words-a.words;});
    var h='<div class="chips" style="padding-top:14px"><button class="btn chip" type="button" data-c="" aria-pressed="'+(!cat)+'">全部</button>'+cats().map(function(c){return '<button class="btn chip" type="button" data-c="'+esc(c)+'" aria-pressed="'+(cat===c)+'">'+esc(c)+'</button>';}).join('')+'</div>';
    h+='<div class="ctl"><select class="sel" id="st" aria-label="狀態"><option value="">全部狀態</option><option value="連載"'+(st==='連載'?' selected':'')+'>連載中</option><option value="完結"'+(st==='完結'?' selected':'')+'>已完結</option></select><select class="sel" id="so" aria-label="排序"><option value="hot">熱門</option><option value="new"'+(so==='new'?' selected':'')+'>最近更新</option><option value="words"'+(so==='words'?' selected':'')+'>字數</option></select><select class="sel" id="wd" aria-label="字數">'+[['','不限字數'],['a','10 萬以下'],['b','10–50 萬'],['c','50–100 萬'],['d','100 萬以上']].map(function(o){return '<option value="'+o[0]+'"'+(wd===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></div>';
    h+=l.length?l.map(function(b){return bookRow(b);}).join(''):empty('這個條件下沒有書');
    m.innerHTML=h;
    m.querySelectorAll('[data-c]').forEach(function(b){b.onclick=function(){cat=b.dataset.c;draw();};});
    m.querySelector('#st').onchange=function(){st=this.value;draw();};m.querySelector('#so').onchange=function(){so=this.value;draw();};m.querySelector('#wd').onchange=function(){wd=this.value;draw();};
  }
  draw();
};

P.rank=function(m){
  var t=qs('t')||'hot';
  var T=[['hot','熱門榜'],['new','新書榜'],['end','完結榜']];
  var l=BOOKS.slice();
  if(t==='hot')l.sort(function(a,b){return b.hot-a.hot;});
  else if(t==='new')l.sort(function(a,b){return a.updated<b.updated?1:-1;});
  else l=l.filter(function(b){return b.status==='完結';}).sort(function(a,b){return b.hot-a.hot;});
  var h='<div class="tabs" role="tablist">'+T.map(function(x){return '<a href="rank.html?t='+x[0]+'"'+(x[0]===t?' aria-current="true"':'')+'>'+x[1]+'</a>';}).join('')+'</div>';
  h+=l.length?l.map(function(b,i){var n=i+1;return '<a class="row" href="book.html?id='+encodeURIComponent(b.id)+'"><span class="rk'+(n<=3?' top':'')+'">'+n+'</span>'+cover(b)+'<div class="in"><p class="t">'+esc(b.title)+'</p><p class="m">'+meta(b)+'</p><p class="s">'+(t==='hot'?'熱度 '+b.hot.toLocaleString('en-US'):'更新 '+b.updated)+'</p></div></a>';}).join(''):empty('目前沒有資料');
  m.innerHTML=h;
};

P.book=function(m){
  var b=by(qs('id'));
  if(!b){m.innerHTML=empty('找不到這本書','index.html','回首頁');return;}
  document.title=b.title+'｜小說站';
  var ps=pos(b.id),bk=bm(b.id),on=inShelf(b.id),order='asc',open=false,all=false;
  function draw(){
    ps=pos(b.id);bk=bm(b.id);on=inShelf(b.id);
    var h='<div class="bd">'+cover(b,true)+'<div class="in"><h2>'+esc(b.title)+'</h2><p><a class="al" href="author.html?a='+encodeURIComponent(b.author)+'">'+esc(b.author)+'</a></p><p>'+esc(b.cat)+' · '+esc(b.status)+'</p><p>'+wan(b.words)+'</p><p>更新 '+b.updated+'</p></div></div>';
    h+='<div class="acts"><a class="btn ob pri" href="reader.html?book='+encodeURIComponent(b.id)+'">'+(ps?'繼續閱讀 '+esc(chNo(b.chapters[ps.ch].title)):'開始閱讀')+'</a><button class="btn ob" type="button" id="sh" aria-pressed="'+on+'">'+(on?'已加入書架':'加入書架')+'</button></div>';
    if(ps)h+='<p class="note" style="margin:0 0 6px">上次讀到 '+esc(b.chapters[ps.ch].title.replace('　',' '))+'</p>';
    if(bk)h+='<a class="lk" href="reader.html?book='+encodeURIComponent(b.id)+'&ch='+bk.ch+'&p='+bk.p+'">前往書籤：'+esc(b.chapters[bk.ch].title.replace('　',' '))+'</a>';
    h+='<p class="sum'+(open?'':' clamp')+'">'+esc(b.summary)+'</p><button class="btn lk" type="button" id="ex">'+(open?'收合':'展開簡介')+'</button>';
    h+='<div>'+b.tags.map(function(t){return '<a class="tg" href="search.html?q='+encodeURIComponent(t)+'">'+esc(t)+'</a>';}).join('')+'</div>';
    var idx=b.chapters.map(function(c,i){return i;}),big=idx.length>30,long=big&&!all;if(long){var cur=ps?ps.ch:-1;idx=idx.filter(function(i,k){return k>=idx.length-10||i===cur;});}if(order==='desc')idx.reverse();
    h+='<section class="sec"><div class="sec-t"><h2>目錄　共 '+b.chapters.length+' 章</h2><button class="btn lk" type="button" id="od">'+(order==='asc'?'倒序':'正序')+'</button></div><div class="toc">'+idx.map(function(i){return '<a href="reader.html?book='+encodeURIComponent(b.id)+'&ch='+i+'"'+(ps&&ps.ch===i?' aria-current="true"':'')+'><span>'+esc(b.chapters[i].title.replace('　',' '))+'</span>'+(ps&&ps.ch===i?'<small>目前</small>':'')+'</a>';}).join('')+'</div>'+(big?'<button class="btn ob" type="button" id="al" style="width:100%;margin-top:10px">'+(all?'收合':'展開全部 '+b.chapters.length+' 章')+'</button>':'')+'</section>';
    var rel=BOOKS.filter(function(x){return x.cat===b.cat&&x.id!==b.id;}).sort(function(x,y){return y.hot-x.hot;}).slice(0,3);
    if(rel.length)h+='<section class="sec"><div class="sec-t"><h2>同分類的其他書</h2></div>'+rel.map(function(x){return bookRow(x);}).join('')+'</section>';
    m.innerHTML=h;
    var alb=m.querySelector('#al');if(alb)alb.onclick=function(){all=!all;draw();};
    m.querySelector('#sh').onclick=function(){var a=toggleShelf(b.id);toast(a?'已加入書架':'已移出書架');draw();};
    m.querySelector('#ex').onclick=function(){open=!open;draw();};
    m.querySelector('#od').onclick=function(){order=order==='asc'?'desc':'asc';draw();};
  }
  draw();
};

P.author=function(m){
  var a=qs('a')||'',l=BOOKS.filter(function(b){return b.author===a;});
  document.title=(a||'作者')+'｜小說站';
  m.innerHTML=l.length?'<div class="bd" style="padding-bottom:0"><div class="in"><h2>'+esc(a)+'</h2><p>共 '+l.length+' 部作品</p></div></div>'+l.map(function(b){return bookRow(b);}).join(''):empty('找不到這位作者','index.html','回首頁');
};

P.shelf=function(m){
  var t=qs('t')||'shelf';
  var T=[['shelf','書架'],['bm','書籤'],['hist','紀錄']];
  function draw(){
    var h='<div class="tabs" role="tablist">'+T.map(function(x){return '<a href="shelf.html?t='+x[0]+'"'+(x[0]===t?' aria-current="true"':'')+'>'+x[1]+'</a>';}).join('')+'</div>';
    if(t==='shelf'){var s=shelf(),hh=hist();function lt(id){for(var i=0;i<hh.length;i++)if(hh[i].id===id)return hh[i].t;return 0;}
      s=s.map(function(id,i){return {id:id,i:i,t:lt(id)};}).sort(function(a,b){return (b.t-a.t)||(a.i-b.i);}).map(function(x){return x.id;});
      h+=s.length?s.map(function(id){var b=by(id),p=pos(id);return '<div class="row">'+cover(b)+'<div class="in"><a href="book.html?id='+encodeURIComponent(id)+'"><p class="t">'+esc(b.title)+'</p></a><p class="m">'+esc(b.author)+' · '+esc(b.cat)+' · '+esc(b.status)+'</p><p class="m">'+(p?'讀到 '+esc(b.chapters[p.ch].title.replace('　',' ')):'尚未開始')+'</p><div class="acts" style="padding:6px 0 0"><a class="btn ob pri" href="reader.html?book='+encodeURIComponent(id)+'">'+(p?'繼續':'開始')+'</a><button class="btn ob" type="button" data-rm="'+esc(id)+'">移出</button></div></div></div>';}).join(''):empty('書架還是空的','index.html','去首頁看看');}
    if(t==='bm'){var l=BOOKS.filter(function(b){return bm(b.id);}).sort(function(a,b){return (bm(b.id).t||0)-(bm(a.id).t||0);});h+=l.length?l.map(function(b){var k=bm(b.id);return '<div class="row"><div class="in"><a href="reader.html?book='+encodeURIComponent(b.id)+'&ch='+k.ch+'&p='+k.p+'"><p class="t">'+esc(b.title)+'</p><p class="m">'+esc(b.chapters[k.ch].title.replace('　',' '))+' · 第 '+(k.p+1)+' 段'+(k.t?' · '+dstr(k.t):'')+'</p><p class="s">'+esc(b.chapters[k.ch].paras[k.p]||'')+'</p></a><div class="acts" style="padding:6px 0 0"><a class="btn ob pri" href="reader.html?book='+encodeURIComponent(b.id)+'&ch='+k.ch+'&p='+k.p+'">前往</a><button class="btn ob" type="button" data-rb="'+esc(b.id)+'">刪除</button></div></div></div>';}).join(''):empty('還沒有書籤。閱讀時點上方「加入書籤」','index.html','去首頁看看');}
    if(t==='hist'){var hs=hist();h+=hs.length?hs.map(function(x){var b=by(x.id);return '<a class="row" href="reader.html?book='+encodeURIComponent(b.id)+'&ch='+x.ch+'&p='+x.p+'">'+cover(b)+'<div class="in"><p class="t">'+esc(b.title)+'</p><p class="m">讀到 '+esc(b.chapters[x.ch].title.replace('　',' '))+' · '+when(x.t)+'</p></div></a>';}).join('')+'<button class="btn dng" type="button" id="ch">清除閱讀紀錄</button>':empty('還沒有閱讀紀錄','index.html','去首頁看看');}
    m.innerHTML=h;
    m.querySelectorAll('[data-rm]').forEach(function(b){b.onclick=function(){toggleShelf(b.dataset.rm);toast('已移出書架');draw();};});
    m.querySelectorAll('[data-rb]').forEach(function(b){b.onclick=function(){rm('rd.bm.'+b.dataset.rb);toast('已刪除書籤');draw();};});
    var c=m.querySelector('#ch');if(c)c.onclick=function(){if(!c.classList.contains('arm')){c.classList.add('arm');c.textContent='再按一次確認清除';setTimeout(function(){c.classList.remove('arm');c.textContent='清除閱讀紀錄';},4000);return;}rm('rd.hist');toast('已清除');draw();};
  }
  draw();
};

P.search=function(m){
  var q=(qs('q')||'').trim();
  function qh(){return arr(ld('rd.q',[])).filter(function(x){return typeof x==='string';});}
  function addQ(x){var a=qh().filter(function(y){return y!==x;});a.unshift(x);sv('rd.q',a.slice(0,10));}
  function hl(s,k){var i=s.toLowerCase().indexOf(k.toLowerCase());if(i<0)return esc(s);return esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+k.length))+'</mark>'+esc(s.slice(i+k.length));}
  function tagsHTML(){var tg=[];BOOKS.forEach(function(b){b.tags.forEach(function(t){if(tg.indexOf(t)<0)tg.push(t);});});
    return '<section class="sec"><div class="sec-t"><h2>熱門標籤</h2></div><div class="chips">'+tg.slice(0,12).map(function(x){return '<a class="chip" href="search.html?q='+encodeURIComponent(x)+'">'+esc(x)+'</a>';}).join('')+'</div></section>';}
  function draw(){
    var h='<form class="sf" id="f" role="search"><input id="q" type="search" placeholder="書名、作者、標籤或內文" value="'+esc(q)+'" autocomplete="off" aria-label="搜尋"><button class="btn go" type="submit">搜尋</button></form>';
    if(!q){
      var a=qh();
      if(a.length)h+='<section class="sec"><div class="sec-t"><h2>最近搜尋</h2><button class="btn lk" type="button" id="cq">全部清除</button></div><div class="chips">'+a.map(function(x,i){return '<span class="chip hq"><a href="search.html?q='+encodeURIComponent(x)+'">'+esc(x)+'</a><button class="btn" type="button" data-dq="'+i+'" aria-label="刪除 '+esc(x)+'">×</button></span>';}).join('')+'</div></section>';
      h+=tagsHTML();
    }else{
      var bl=BOOKS.filter(function(b){return (b.title+b.author+b.tags.join('')+b.cat).toLowerCase().indexOf(q.toLowerCase())>=0;});
      var tx=[];BOOKS.forEach(function(b){b.chapters.forEach(function(c,ci){c.paras.forEach(function(p,pi){var i=p.toLowerCase().indexOf(q.toLowerCase());if(i>=0)tx.push({b:b,ci:ci,pi:pi,p:p,i:i});});});});
      if(!bl.length&&!tx.length){h+='<p class="note" style="padding-top:6px">沒有找到「'+esc(q)+'」。換個詞，或從下面的標籤找。</p>'+tagsHTML();}else{
      h+='<section class="sec"><div class="sec-t"><h2>書籍　'+bl.length+'</h2></div>'+(bl.length?bl.map(function(b){return bookRow(b);}).join(''):'<p class="note">沒有符合的書名、作者或標籤。</p>')+'</section>';
      h+='<section class="sec"><div class="sec-t"><h2>內文　'+tx.length+'</h2></div>'+(tx.length?tx.slice(0,20).map(function(x){var s=Math.max(0,x.i-14),e=x.p.slice(s,x.i+q.length+30);return '<a class="mini" style="align-items:flex-start;flex-direction:column;gap:2px" href="reader.html?book='+encodeURIComponent(x.b.id)+'&ch='+x.ci+'&p='+x.pi+'"><span class="d">'+esc(x.b.title)+' · '+esc(x.b.chapters[x.ci].title.replace('　',' '))+'</span><span style="font-size:14.5px;line-height:1.6;white-space:normal">'+(s>0?'…':'')+hl(e,q)+'</span></a>';}).join(''):'<p class="note">內文中沒有符合的句子。</p>')+'</section>';
      }
    }
    m.innerHTML=h;
    m.querySelectorAll('[data-dq]').forEach(function(b){b.onclick=function(){var a=qh();a.splice(+b.dataset.dq,1);sv('rd.q',a);draw();};});
    m.querySelector('#f').onsubmit=function(e){e.preventDefault();var v=m.querySelector('#q').value.trim();if(!v)return;q=v;addQ(v);history.replaceState(null,'','search.html?q='+encodeURIComponent(v));draw();};
    var c=m.querySelector('#cq');if(c)c.onclick=function(){rm('rd.q');draw();};
  }
  if(q)addQ(q);
  draw();
};

P.settings=function(m){
  var GAP={dense:0,mid:.8,loose:1.7},LS={n:'0',w:'.05em',x:'.1em'};
  function seg(label,key,opts){return '<div class="setrow"><span class="lb">'+label+'</span><div class="seg" data-key="'+key+'">'+opts.map(function(o){return '<button class="btn opt" type="button" data-v="'+o[0]+'" aria-pressed="'+(String(S[key])===o[0])+'">'+(o[2]||'')+o[1]+'</button>';}).join('')+'</div></div>';}
  var wp=document.permissionsPolicy||document.featurePolicy;
  var canWake=!!(window.isSecureContext&&navigator.wakeLock&&typeof navigator.wakeLock.request==='function'&&
    (!wp||!wp.features||wp.features().indexOf('screen-wake-lock')<0||wp.allowsFeature('screen-wake-lock')));
  function draw(){
    var h='<h2 class="pg">外觀</h2>'+seg('主題','theme',[['paper','紙白','<i class="dot" style="background:#FAF7F0"></i>'],['cream','米色','<i class="dot" style="background:#F1E6CC"></i>'],['dark','深灰','<i class="dot" style="background:#1B1B1B"></i>']]);
    h+='<h2 class="pg">閱讀</h2>'+seg('頁面','mode',[['scroll','捲軸'],['paged','書頁']]);
    if(S.mode==='paged')h+=seg('翻頁','turn',[['slide','連續'],['cover','覆蓋'],['curl','翻頁']]);
    h+='<div class="setrow"><span class="lb">字級</span><div class="seg fs"><button class="btn opt" type="button" id="fd" style="flex:none;width:56px" aria-label="縮小字級">A−</button><span class="val">'+S.fs+'</span><button class="btn opt" type="button" id="fu" style="flex:none;width:56px" aria-label="放大字級">A+</button></div></div>';
    h+=seg('段距','gap',[['dense','密'],['mid','中'],['loose','鬆']])+seg('字距','ls',[['n','標準'],['w','寬'],['x','更寬']])+seg('字體','font',[['sans','黑體'],['serif','宋體']])+seg('文字','script',[['trad','繁'],['simp','簡']])+(canWake?seg('閱讀時長亮','awake',[['off','關'],['on','開']])+'<p class="note">開啟後，閱讀頁會嘗試保持螢幕亮起。實際狀態請在閱讀頁確認。</p>':'')+'<div class="setrow"><span class="lb">捲動速度</span><div class="seg fs"><button class="btn opt" type="button" id="sd" style="flex:none;width:56px" aria-label="降低捲動速度">−</button><span class="val">'+S.asp+'</span><button class="btn opt" type="button" id="su" style="flex:none;width:56px" aria-label="提高捲動速度">+</button></div></div>';
    h+='<div class="prev" id="pv" style="--fs:'+S.fs+'px;--gap:'+(S.fs*GAP[S.gap]).toFixed(1)+'px;--ls:'+LS[S.ls]+'"><p>他推開門的時候，雨已經停了。巷口的燈還亮著，照出一地碎光。</p><p>「你來晚了。」她沒有回頭，只是把手裡的茶杯轉了半圈。</p></div><p class="note">上方是預覽。這些設定與閱讀頁共用。</p>';
    h+='<h2 class="pg">資料</h2><p class="note">書架、書籤、閱讀紀錄與設定都只存在這個瀏覽器，沒有上傳。</p><div class="acts" style="padding:8px 0 0"><button class="btn ob" type="button" id="ex">匯出書架與設定</button><button class="btn ob" type="button" id="im">匯入</button></div><input type="file" id="imf" accept="application/json,.json" hidden><p class="note" id="imn"></p><button class="btn dng" type="button" data-w="hist">清除閱讀紀錄</button><button class="btn dng" type="button" data-w="shelf">清除書架與書籤</button><button class="btn dng" type="button" data-w="all">清除全部資料（含設定）</button><p class="note" style="text-align:center"><a class="lk" href="about.html">關於與說明</a></p>';
    m.innerHTML=h;applyTheme();
    m.querySelectorAll('.seg[data-key] .opt').forEach(function(b){b.onclick=function(){var k=b.parentNode.dataset.key;S[k]=b.dataset.v;if(k==='theme'&&b.dataset.v!=='dark')S.lastLight=b.dataset.v;saveS();draw();};});
    m.querySelector('#sd').onclick=function(){if(S.asp>1){S.asp--;saveS();draw();}};m.querySelector('#su').onclick=function(){if(S.asp<10){S.asp++;saveS();draw();}};m.querySelector('#fd').onclick=function(){if(S.fs>14){S.fs--;saveS();draw();}};m.querySelector('#fu').onclick=function(){if(S.fs<28){S.fs++;saveS();draw();}};
    m.querySelector('#ex').onclick=function(){var o={app:'novel-site',v:1,data:{}};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k.indexOf('rd.')===0)o.data[k]=localStorage.getItem(k);}}catch(e){}
      var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='novel-site-backup.json';document.body.appendChild(a);a.click();a.remove();toast('已匯出');};
    var imf=m.querySelector('#imf'),imb=m.querySelector('#im'),pend=null;
    imb.onclick=function(){if(pend){var d=pend;pend=null;try{var del=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k.indexOf('rd.')===0)del.push(k);}del.forEach(function(k){localStorage.removeItem(k);});Object.keys(d).forEach(function(k){if(k.indexOf('rd.')===0)localStorage.setItem(k,d[k]);});}catch(e){}S=cleanS(ld('rd.settings',{}));toast('已匯入');draw();return;}imf.click();};
    imf.onchange=function(){var f=imf.files[0];if(!f)return;var r=new FileReader();r.onload=function(){try{var o=JSON.parse(r.result);if(!o||o.app!=='novel-site'||!o.data||typeof o.data!=='object')throw 0;var ks=Object.keys(o.data).filter(function(k){return k.indexOf('rd.')===0;});if(!ks.length)throw 0;ks.forEach(function(k){if(typeof o.data[k]!=='string')throw 0;var v=JSON.parse(o.data[k]),mm;if(k==='rd.shelf'){if(!Array.isArray(v)||v.some(function(x){return typeof x!=='string';}))throw 0;}else if(k==='rd.q'){if(!Array.isArray(v)||v.some(function(x){return typeof x!=='string';}))throw 0;}else if(k==='rd.hist'){if(!Array.isArray(v)||v.some(function(x){return !x||typeof x!=='object'||typeof x.id!=='string'||!Number.isInteger(x.ch)||x.ch<0||typeof x.p!=='number'||typeof x.t!=='number';}))throw 0;}else if(k==='rd.settings'){if(!v||typeof v!=='object'||Array.isArray(v))throw 0;}else if(/^rd\.(pos|bm)\.[a-z0-9_-]+$/.test(k)){if(!v||typeof v!=='object'||Array.isArray(v)||!Number.isInteger(v.ch)||v.ch<0||typeof v.p!=='number'||v.p<0)throw 0;}else throw 0;});var n=ks.length;pend=o.data;imb.textContent='再按一次確認覆蓋';m.querySelector('#imn').textContent='檔案內有 '+n+' 筆資料。確認後會取代目前這個瀏覽器的書架、書籤、紀錄與設定。';setTimeout(function(){if(pend){pend=null;imb.textContent='匯入';m.querySelector('#imn').textContent='';}},8000);}catch(e){pend=null;toast('這不是有效的備份檔');}imf.value='';};r.readAsText(f);};
    m.querySelectorAll('.dng').forEach(function(b){b.onclick=function(){
      if(!b.classList.contains('arm')){b.classList.add('arm');b.dataset.t=b.textContent;b.textContent='再按一次確認';setTimeout(function(){b.classList.remove('arm');b.textContent=b.dataset.t;},4000);return;}
      var w=b.dataset.w;
      if(w==='hist')rm('rd.hist');
      if(w==='shelf'||w==='all'){rm('rd.shelf');BOOKS.forEach(function(x){rm('rd.bm.'+x.id);});}
      if(w==='all'){BOOKS.forEach(function(x){rm('rd.pos.'+x.id);});rm('rd.hist');rm('rd.q');rm('rd.settings');S=Object.assign({},DEF);}
      toast('已清除');draw();};});
  }
  draw();
};

P.about=function(m){
  function d(q,a){return '<details><summary>'+q+'</summary><p>'+a+'</p></details>';}
  m.innerHTML='<h2 class="pg">關於本站</h2><p class="sum">這是一個正在製作中的小說閱讀站，目前內容全部是示範用的原創短篇，不是正式作品。介面以手機閱讀為主，繁體中文（台灣）。</p>'+
  '<h2 class="pg">使用說明</h2>'+
  d('怎麼叫出閱讀選單？','在閱讀頁點畫面中央，上下會出現工具列。上方有返回、書籤，下方有目錄、設定、夜間。')+
  d('怎麼翻頁？','預設是上下捲動。到設定把「頁面」改成書頁，就能左右點擊或拖曳翻頁，翻頁方式有連續、覆蓋、翻頁三種。')+
  d('怎麼換主題或字級？','閱讀頁的設定面板，或是下方的「設定」頁，兩邊是同一份設定。')+
  d('書籤和閱讀位置存在哪裡？','只存在你正在使用的瀏覽器。換裝置或清除瀏覽器資料就會不見，目前沒有同步功能。')+
  d('每本書可以放幾個書籤？','每本書一個。再按一次「已加書籤」就會移除。')+
  '<h2 class="pg">隱私</h2><p class="sum">本站不需要登入，不蒐集個人資料，也沒有任何追蹤或廣告。所有紀錄只存在你的瀏覽器裡，可以到設定頁清除。</p>'+
  '<h2 class="pg">免責與版權</h2><p class="sum">本站目前的書籍與文字皆為示範用原創內容，不代表任何真實作品。日後若加入正式作品，會標明作者與授權。</p>';
};

P.notfound=function(m){m.innerHTML='<div class="empty" style="display:flex;flex-direction:column;align-items:center"><p>這個頁面不存在，可能是網址打錯了。</p><a class="btn ob pri" href="index.html">回首頁</a><a class="btn ob" href="search.html" style="margin-top:10px">去搜尋</a></div>'+'';};

window.SITE={run:function(name,opt){applyTheme();opt=opt||{};var m=shell(name,opt.back||'');applyTheme();
  var bk=document.querySelector('.hd .bk');
  if(bk&&(name==='book'||name==='search'||name==='author'))bk.addEventListener('click',function(e){var same=false;try{var u=new URL(document.referrer);same=u.origin===location.origin&&!/(reader|404)\.html$/.test(u.pathname)&&u.pathname!==location.pathname;}catch(x){}
    if(same&&history.length>1){e.preventDefault();history.back();}});
  P[name](m);
  if(name==='home'||name==='category'||name==='rank'){var tb=document.createElement('button');tb.className='btn totop';tb.type='button';tb.hidden=true;tb.setAttribute('aria-label','回到頂部');tb.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V5M5.5 9.5 10 5l4.5 4.5"/></svg>';document.getElementById('wrap').appendChild(tb);
    tb.onclick=function(){window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});};
    var tk=0;window.addEventListener('scroll',function(){if(tk)return;tk=requestAnimationFrame(function(){tk=0;tb.hidden=window.scrollY<window.innerHeight;});},{passive:true});}
  }};
})();

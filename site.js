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
 rank:'<path d="M4 17V9M10 17V4M16 17v-6"/>',shelf:'<path d="M4 3h5v14H4zM11 5h5v12h-5z"/>',sea:'<path d="M10 5C7.5 3.2 5 3.2 2.5 4v7.8c2.5-.8 5-.8 7.5 1 2.5-1.8 5-1.8 7.5-1V4c-2.5-.8-5-.8-7.5 1v7.8M2 16q2-1.8 4 0t4 0 4 0 4 0"/>',me:'<circle cx="10" cy="7" r="3.2"/><path d="M4.5 17c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/>',set:'<path d="M3 6h14M3 10h14M3 14h14"/><circle cx="7" cy="6" r="1.6" fill="var(--bg)"/><circle cx="13" cy="10" r="1.6" fill="var(--bg)"/><circle cx="8" cy="14" r="1.6" fill="var(--bg)"/>'};
function svg(n){return '<svg viewBox="0 0 20 20" aria-hidden="true">'+ICON[n]+'</svg>';}
var TABS=[['shelf','index.html','書架'],['sea','sea.html','書海'],['me','me.html','書友']];
var TITLES={home:'小說站',category:'分類',rank:'排行榜',shelf:'書架',search:'搜尋',settings:'設定',about:'關於與說明',book:'書籍',author:'作者',notfound:'找不到頁面'};

function shell(name,back){
  var w=document.getElementById('wrap');
  var tab=null;
  var h='<header class="hd">'+(name==='home'?'':'<a class="btn bk" href="'+(back||'index.html')+'"><svg class="bki" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg>返回</a>')+'<h1>'+TITLES[name]+'</h1>'+'<a class="btn ib" href="sea.html" aria-label="搜尋">'+svg('search')+'</a>'+'</header><main id="main"></main>';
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
    m.querySelectorAll('.dng').forEach(function(b){b.onclick=function(){
      if(!b.classList.contains('arm')){b.classList.add('arm');b.dataset.t=b.textContent;b.textContent='再按一次確認';setTimeout(function(){b.classList.remove('arm');b.textContent=b.dataset.t;},4000);return;}
      var w=b.dataset.w;
      if(w==='hist')rm('rd.hist');
      if(w==='shelf'||w==='all'){['rd.shelf','rd.library','rd.later','rd.shelfview','rd.shelf.filters'].forEach(function(k){rm(k);});BOOKS.forEach(function(x){rm('rd.bm.'+x.id);});}
      if(w==='all'){try{var del=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('rd.')===0)del.push(k);}del.forEach(function(k){localStorage.removeItem(k);});}catch(e){}S=Object.assign({},DEF);}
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
  d('怎麼換主題或字級？','閱讀頁的設定面板、右上角的齒輪，或「書友」頁的「更多設定」，都是同一份設定。')+
  d('書籤和閱讀位置存在哪裡？','只存在你正在使用的瀏覽器。換裝置或清除瀏覽器資料就會不見，目前沒有同步功能。')+
  d('每本書可以放幾個書籤？','每本書一個。再按一次「已加書籤」就會移除。')+
  '<h2 class="pg">隱私</h2><p class="sum">本站不需要登入，不蒐集個人資料，也沒有任何追蹤或廣告。所有紀錄只存在你的瀏覽器裡，可以到「更多設定」清除。</p>'+
  '<h2 class="pg">免責與版權</h2><p class="sum">本站目前的書籍與文字皆為示範用原創內容，不代表任何真實作品。日後若加入正式作品，會標明作者與授權。</p>';
};

P.notfound=function(m){m.innerHTML='<div class="empty" style="display:flex;flex-direction:column;align-items:center"><p>這個頁面不存在，可能是網址打錯了。</p><a class="btn ob pri" href="index.html">回首頁</a><a class="btn ob" href="sea.html" style="margin-top:10px">去書海</a></div>'+'';};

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

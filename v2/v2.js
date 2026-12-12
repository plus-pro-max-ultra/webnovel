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
function mirror(){
  if(ld('rdv2.seed',''))return;
  try{
    if(localStorage.getItem('rd.shelf'))sv('rdv2.shelf',JSON.parse(localStorage.getItem('rd.shelf')));
    if(localStorage.getItem('rd.hist'))sv('rdv2.hist',JSON.parse(localStorage.getItem('rd.hist')));
    if(localStorage.getItem('rd.q'))sv('rdv2.q',JSON.parse(localStorage.getItem('rd.q')));
    if(localStorage.getItem('rd.settings'))sv('rdv2.settings',JSON.parse(localStorage.getItem('rd.settings')));
    BOOKS.forEach(function(b){
      if(localStorage.getItem('rd.pos.'+b.id))sv('rdv2.pos.'+b.id,JSON.parse(localStorage.getItem('rd.pos.'+b.id)));
      if(localStorage.getItem('rd.bm.'+b.id))sv('rdv2.bm.'+b.id,JSON.parse(localStorage.getItem('rd.bm.'+b.id)));
    });
  }catch(e){}
  sv('rdv2.seed','1');
}
var S=cleanS(ld('rdv2.settings',ld('rd.settings',{})));
function saveS(){sv('rdv2.settings',S);}
function applyTheme(){document.documentElement.dataset.theme=S.theme;var tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content={paper:'#FAF7F0',cream:'#F1E6CC',dark:'#1B1B1B'}[S.theme]||'#FAF7F0';document.documentElement.dataset.font=S.font;
  var w=document.getElementById('wrap');if(w)w.style.setProperty('--font',S.font==='serif'?'"Songti TC","Noto Serif TC","Source Han Serif TC","Noto Serif CJK TC","PMingLiU",serif':'');}
var VTAGS={yuhou:['日常','因緣邂逅','破鏡重圓','治癒'],shanhai:['東方玄幻','群像','成長','正劇'],changye:['懸疑推理','正劇','靈異神怪'],yantian:['年代文','種田文','正劇'],xingqiao:['星際','未來架空','群像','正劇'],shitang:['美食','日常','治癒','市井生活']};
function btags(b){return VTAGS[b.id]||b.tags;}
function shelf(){return arr(ld('rdv2.shelf',[])).filter(function(id){return typeof id==='string'&&!!by(id);});}
function toggleShelf(id){var s=shelf(),i=s.indexOf(id);if(i>=0)s.splice(i,1);else s.unshift(id);sv('rdv2.shelf',s);return i<0;}
function pos(id){var v=ld('rdv2.pos.'+id,null);return okPos(id,v)?v:null;}
function bm(id){var v=ld('rdv2.bm.'+id,null);return okPos(id,v)?v:null;}
function hist(){return arr(ld('rdv2.hist',[])).filter(function(h){return h&&typeof h==='object'&&typeof h.id==='string'&&okPos(h.id,h)&&typeof h.t==='number'&&isFinite(h.t);});}
function ago(t){var d=Date.now()-t,m=Math.floor(d/60000);if(m<1)return '剛剛';if(m<60)return m+' 分鐘前';var h=Math.floor(m/60);if(h<24)return h+' 小時前';return Math.floor(h/24)+' 天前';}
function chNo(t){var m=/^第[^\s　]+?章/.exec(t);return m?m[0]:t.replace('　',' ');}
function pad(n){return n<10?'0'+n:''+n;}
function when(t){var d=new Date(t);if(Date.now()-t<6048e5)return ago(t);return pad(d.getMonth()+1)+'/'+pad(d.getDate());}
function dstr(t){var d=new Date(t);return pad(d.getMonth()+1)+'/'+pad(d.getDate());}
var COLORS=['#6b7a6a','#7a6b5e','#5e6b7a','#7a5e66','#6a6a5a','#5f5f6e'];
function cvc(b){return COLORS[(b.title.charCodeAt(0)+b.title.length)%COLORS.length];}
function wcover(b,rib){var t=b.title.length>6?b.title.slice(0,6):b.title;return '<div class="wcv" style="background:'+cvc(b)+'" aria-hidden="true">'+esc(t)+(rib&&b.status==='完結'?'<span class="fin">完結</span>':'')+'</div>';}
function cover(b){var t=b.title.length>6?b.title.slice(0,6):b.title;return '<div class="cv" style="background:'+cvc(b)+'" aria-hidden="true">'+esc(t)+'</div>';}
function wan(w){return w>=10?Math.round(w)+' 萬字':w.toFixed(1)+' 萬字';}
function empty(msg,href,label){return '<div class="empty"><p>'+esc(msg)+'</p>'+(href?'<a class="btn ob pri" href="'+href+'">'+esc(label)+'</a>':'')+'</div>';}
var toastT;function toast(m){var t=document.getElementById('toast');t.textContent=m;t.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove('on');},2000);}
function qs(k){return new URLSearchParams(location.search).get(k);}

var ICON={search:'<circle cx="9" cy="9" r="5.5"/><path d="M13.5 13.5L17 17"/>',
 shelf:'<path d="M4 3h5v14H4zM11 5h5v12h-5z"/>',
 sea:'<circle cx="10" cy="10" r="7"/><path d="M12.6 7.4 11 11l-3.6 1.6L9 9z" fill="currentColor" stroke="none"/>',
 me:'<circle cx="10" cy="7" r="3.2"/><path d="M4.5 17c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/>',
 chev:'<path d="M7 5l5 5-5 5"/>'};
function svg(n){return '<svg viewBox="0 0 20 20" aria-hidden="true">'+ICON[n]+'</svg>';}
var TABS=[['shelf','index.html','書架'],['sea','sea.html','書海'],['me','me.html','書友']];
var TITLES={shelf:'書架',sea:'書海',me:'書友'};

function shell(name){
  var w=document.getElementById('wrap');
  var bn=ld('rdv2.banner','')?'':'<div class="vban"><span>預覽版：書架資料是複本，操作不影響現有紀錄；點進書籍或閱讀會前往現行站頁面。</span><button class="btn vb-x" type="button" id="vbx" aria-label="關閉說明">×</button></div>';
  var h=bn+'<header class="hd"><h1>'+TITLES[name]+'</h1>'+(name==='sea'?'':'<a class="btn ib" href="sea.html" aria-label="搜尋">'+svg('search')+'</a>')+'</header><main id="main"></main>';
  h+='<nav class="tabbar" aria-label="主選單">'+TABS.map(function(t){return '<a href="'+t[1]+'"'+(t[0]===name?' aria-current="page"':'')+'>'+svg(t[0])+t[2]+'</a>';}).join('')+'</nav>';
  w.innerHTML=h;
  var x=document.getElementById('vbx');if(x)x.onclick=function(){sv('rdv2.banner','1');x.parentNode.remove();};
  return document.getElementById('main');
}
function totop(){var tb=document.createElement('button');tb.className='btn totop';tb.type='button';tb.hidden=true;tb.setAttribute('aria-label','回到頂部');tb.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V5M5.5 9.5 10 5l4.5 4.5"/></svg>';document.getElementById('wrap').appendChild(tb);
  tb.onclick=function(){window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});};
  var tk=0;window.addEventListener('scroll',function(){if(tk)return;tk=requestAnimationFrame(function(){tk=0;tb.hidden=window.scrollY<window.innerHeight;});},{passive:true});}

/* ---------- 書架 ---------- */
function prog(id){var b=by(id),p=pos(id);if(!p){var hh=hist();for(var i=0;i<hh.length;i++)if(hh[i].id===id){p={ch:hh[i].ch,p:hh[i].p};break;}if(!p)return {st:'un',ch:-1};}if(p.ch>=b.chapters.length-1)return {st:'done',ch:p.ch};return {st:'ing',ch:p.ch};}
var P={};
P.shelf=function(m){
  var t=qs('t')||'shelf';
  var T=[['shelf','書架'],['bm','書籤'],['hist','紀錄']];
  function draw(){
    var h='<div class="tabs" role="tablist">'+T.map(function(x){return '<a href="index.html?t='+x[0]+'"'+(x[0]===t?' aria-current="true"':'')+'>'+x[1]+'</a>';}).join('')+'</div>';
    if(t==='shelf'){
      var hs=hist();
      if(hs.length){h+='<div class="rec">'+hs.slice(0,10).map(function(x){var b=by(x.id);return '<a class="rcell" href="../reader.html?book='+encodeURIComponent(b.id)+'&ch='+x.ch+'&p='+x.p+'">'+wcover(b)+'<p class="wt">'+esc(b.title)+'</p><p class="wm">讀到 '+esc(chNo(b.chapters[x.ch].title))+'</p></a>';}).join('')+'</div>';}
      var cfg=Object.assign({so:'read',pr:'',wd:'',st:''},ld('rdv2.shelf.cfg',{}));
      var s=shelf();
      var hh=hist();function lt(id){for(var i=0;i<hh.length;i++)if(hh[i].id===id)return hh[i].t;return 0;}
      var l=s.map(function(id,i){return {b:by(id),i:i,t:lt(id)};});
      if(cfg.pr)l=l.filter(function(x){return prog(x.b.id).st===cfg.pr;});
      if(cfg.wd)l=l.filter(function(x){var w=x.b.words;return cfg.wd==='a'?w<10:cfg.wd==='b'?w>=10&&w<50:cfg.wd==='c'?w>=50&&w<100:w>=100;});
      if(cfg.st)l=l.filter(function(x){return x.b.status===cfg.st;});
      if(cfg.so==='read')l.sort(function(a,b){return (b.t-a.t)||(a.i-b.i);});
      else if(cfg.so==='add')l.sort(function(a,b){return a.i-b.i;});
      else if(cfg.so==='upd')l.sort(function(a,b){return a.b.updated<b.b.updated?1:-1;});
      else if(cfg.so==='words')l.sort(function(a,b){return b.b.words-a.b.words;});
      h+='<div class="fbar"><span class="cnt">共 '+l.length+' 本</span><button class="btn fbtn" type="button" id="ft" aria-expanded="false"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h14M6 10h8M9 14h2"/></svg>排序・篩選</button></div>';
      h+='<div class="fpanel" id="fp" hidden>'
        +fg('排序','so',[['read','最近閱讀'],['add','最近加入'],['upd','最近更新'],['words','字數']],cfg.so)
        +fg('進度','pr',[['','全部'],['un','未讀'],['ing','在讀'],['done','讀完']],cfg.pr)
        +fg('字數','wd',[['','不限'],['a','10 萬以下'],['b','10–50 萬'],['c','50–100 萬'],['d','100 萬以上']],cfg.wd)
        +fg('狀態','st',[['','不限'],['連載','連載中'],['完結','已完結']],cfg.st)
        +'</div>';
      h+=l.length?'<div class="wall">'+l.map(function(x){var b=x.b,pg=prog(b.id);var pct=pg.st==='done'?100:pg.st==='un'?0:Math.round((pg.ch+1)/b.chapters.length*100);
        var mt=pg.st==='un'?'未讀':pg.st==='done'?'已讀完':'讀到 '+chNo(b.chapters[pg.ch].title);
        return '<a class="wcell" href="../book.html?id='+encodeURIComponent(b.id)+'">'+wcover(b,true)+'<p class="wt">'+esc(b.title)+'</p><p class="wm">'+mt+' · '+wan(b.words)+'</p><div class="wp"><i style="width:'+pct+'%"></i></div></a>';}).join('')+'</div>'
        :(s.length?empty('這個條件下沒有書'):empty('書架還是空的，去書海逛逛','sea.html','去書海'));
      m.innerHTML=h;
      var fp=m.querySelector('#fp'),ft=m.querySelector('#ft');
      ft.onclick=function(){var open=fp.hidden;fp.hidden=!open;ft.setAttribute('aria-expanded',String(open));};
      if(qs('panel')==='1'){fp.hidden=false;ft.setAttribute('aria-expanded','true');}
      m.querySelectorAll('.fopt').forEach(function(b){b.onclick=function(){cfg[b.parentNode.dataset.k]=b.dataset.v;sv('rdv2.shelf.cfg',cfg);draw();fp.hidden=false;m.querySelector('#ft').setAttribute('aria-expanded','true');};});
      function fg(lb,k,opts,cur){return '<div class="fg"><span class="fl">'+lb+'</span><div class="fs2" data-k="'+k+'">'+opts.map(function(o){return '<button class="btn fopt" type="button" data-v="'+o[0]+'" aria-pressed="'+(cur===o[0])+'">'+o[1]+'</button>';}).join('')+'</div></div>';}
    }
    if(t==='bm'){var lb=BOOKS.filter(function(b){return bm(b.id);}).sort(function(a,b){return (bm(b.id).t||0)-(bm(a.id).t||0);});
      h+=lb.length?lb.map(function(b){var k=bm(b.id);return '<div class="row"><div class="in"><a href="../reader.html?book='+encodeURIComponent(b.id)+'&ch='+k.ch+'&p='+k.p+'"><p class="t">'+esc(b.title)+'</p><p class="m">'+esc(b.chapters[k.ch].title.replace('　',' '))+' · 第 '+(k.p+1)+' 段'+(k.t?' · '+dstr(k.t):'')+'</p><p class="s">'+esc(b.chapters[k.ch].paras[k.p]||'')+'</p></a><div class="acts" style="padding:6px 0 0"><a class="btn ob pri" href="../reader.html?book='+encodeURIComponent(b.id)+'&ch='+k.ch+'&p='+k.p+'">前往</a><button class="btn ob" type="button" data-rb="'+esc(b.id)+'">刪除</button></div></div></div>';}).join(''):empty('還沒有書籤。閱讀時點上方「加入書籤」','sea.html','去書海看看');}
    if(t==='hist'){var hs2=hist();h+=hs2.length?hs2.map(function(x){var b=by(x.id);return '<a class="row" href="../reader.html?book='+encodeURIComponent(b.id)+'&ch='+x.ch+'&p='+x.p+'">'+cover(b)+'<div class="in"><p class="t">'+esc(b.title)+'</p><p class="m">讀到 '+esc(b.chapters[x.ch].title.replace('　',' '))+' · '+when(x.t)+'</p></div></a>';}).join('')+'<button class="btn dng" type="button" id="ch">清除閱讀紀錄</button>':empty('還沒有閱讀紀錄','sea.html','去書海看看');}
    if(t!=='shelf')m.innerHTML=h;
    if(t!=='shelf'){m.querySelectorAll('[data-rb]').forEach(function(b){b.onclick=function(){rm('rdv2.bm.'+b.dataset.rb);toast('已刪除書籤');draw();};});
      var c=m.querySelector('#ch');if(c)c.onclick=function(){if(!c.classList.contains('arm')){c.classList.add('arm');c.textContent='再按一次確認清除';setTimeout(function(){c.classList.remove('arm');c.textContent='清除閱讀紀錄';},4000);return;}rm('rdv2.hist');toast('已清除');draw();};}
  }
  draw();
};

/* ---------- 書海 ---------- */
function bookRowV(b){return '<a class="row" href="../book.html?id='+encodeURIComponent(b.id)+'">'+cover(b)+'<div class="in"><p class="t">'+esc(b.title)+'</p><p class="m">'+esc(b.author)+' · '+esc(b.cat)+' · '+esc(b.status)+' · '+wan(b.words)+'</p><p class="s">'+esc(b.summary)+'</p></div></a>';}
function hl(p,q){var i=p.toLowerCase().indexOf(q.toLowerCase());if(i<0)return esc(p);return esc(p.slice(0,i))+'<mark>'+esc(p.slice(i,i+q.length))+'</mark>'+esc(p.slice(i+q.length));}
P.sea=function(m){
  function cats(){var o=[];BOOKS.forEach(function(b){if(o.indexOf(b.cat)<0)o.push(b.cat);});return o;}
  function tags(){var o=[];BOOKS.forEach(function(b){btags(b).forEach(function(t){if(o.indexOf(t)<0)o.push(t);});});return o;}
  var q=(qs('q')||'').trim();
  function qh(){return arr(ld('rdv2.q',[])).filter(function(x){return typeof x==='string';});}
  function addQ(x){var a=qh().filter(function(y){return y!==x;});a.unshift(x);sv('rdv2.q',a.slice(0,20));}
  function tagChips(){return '<div class="chips">'+tags().slice(0,18).map(function(x){return '<a class="chip" href="sea.html?q='+encodeURIComponent(x)+'">'+esc(x)+'</a>';}).join('')+'</div>';}
  var h='<form class="sf" action="sea.html" method="get" role="search"><input name="q" type="search" placeholder="書名、作者、標籤或內文" value="'+esc(q)+'" autocomplete="off" aria-label="搜尋"><button class="btn go" type="submit">搜尋</button></form>';
  if(q){
    addQ(q);
    var bl=BOOKS.filter(function(b){return (b.title+b.author+btags(b).join('')+b.cat).toLowerCase().indexOf(q.toLowerCase())>=0;});
    var tx=[];BOOKS.forEach(function(b){b.chapters.forEach(function(c,ci){c.paras.forEach(function(p,pi){var i=p.toLowerCase().indexOf(q.toLowerCase());if(i>=0)tx.push({b:b,ci:ci,pi:pi,p:p,i:i});});});});
    if(!bl.length&&!tx.length)h+='<p class="note" style="padding-top:6px">沒有找到「'+esc(q)+'」。換個詞，或從下面的標籤找。</p>';
    else{
      h+='<section class="sec"><div class="sec-t"><h2>書籍　'+bl.length+'</h2></div>'+(bl.length?bl.map(function(b){return bookRowV(b);}).join(''):'<p class="note">沒有符合的書名、作者或標籤。</p>')+'</section>';
      h+='<section class="sec"><div class="sec-t"><h2>內文　'+tx.length+'</h2></div>'+(tx.length?tx.slice(0,20).map(function(x){var s=Math.max(0,x.i-14),e=x.p.slice(s,x.i+q.length+30);return '<a class="mini" style="align-items:flex-start;flex-direction:column;gap:2px" href="../reader.html?book='+encodeURIComponent(x.b.id)+'&ch='+x.ci+'&p='+x.pi+'"><span class="d">'+esc(x.b.title)+' · '+esc(x.b.chapters[x.ci].title.replace('　',' '))+'</span><span style="font-size:14.5px;line-height:1.6;white-space:normal">'+(s>0?'…':'')+hl(e,q)+'</span></a>';}).join(''):'<p class="note">內文中沒有符合的句子。</p>')+'</section>';
    }
    h+='<section class="sec"><div class="sec-t"><h2>熱門標籤</h2></div>'+tagChips()+'</section>';
    m.innerHTML=h;return;
  }
  var rq=qh();
  if(rq.length)h+='<section class="sec" style="padding-top:4px"><div class="sec-t"><h2>最近搜尋</h2><button class="btn lk" type="button" id="cq">全部清除</button></div><div class="chips">'+rq.map(function(x,i){return '<span class="chip hq"><a href="sea.html?q='+encodeURIComponent(x)+'">'+esc(x)+'</a><button class="btn" type="button" data-dq="'+i+'" aria-label="刪除 '+esc(x)+'">×</button></span>';}).join('')+'</div></section>';
  var cs=cats().map(function(c){var l=BOOKS.filter(function(b){return b.cat===c;});var hot=0;l.forEach(function(b){hot+=b.hot;});return {c:c,l:l,hot:hot};}).sort(function(a,b){return b.hot-a.hot;});
  h+=cs.map(function(g){var feat=g.l.slice().sort(function(a,b){return b.hot-a.hot;})[0];
    var rest=g.l.filter(function(b){return b.id!==feat.id;}).sort(function(a,b){return b.hot-a.hot;}).slice(0,3);
    var s='<section class="ggrp"><div class="ggh"><h2>'+esc(g.c)+'</h2><a href="../category.html?cat='+encodeURIComponent(g.c)+'">更多</a></div>';
    s+='<a class="gfeat" href="../book.html?id='+encodeURIComponent(feat.id)+'"><div class="cv lg" style="background:'+cvc(feat)+';width:72px;height:96px;font-size:15px" aria-hidden="true">'+esc(feat.title.length>6?feat.title.slice(0,6):feat.title)+'</div><div class="in"><p class="t">'+esc(feat.title)+'</p><p class="a">'+esc(feat.author)+' · '+esc(feat.status)+' · '+wan(feat.words)+'</p><p class="s">'+esc(feat.summary)+'</p></div></a>';
    s+='<div class="glinks">'+rest.map(function(b){return '<a href="../book.html?id='+encodeURIComponent(b.id)+'"><span>'+esc(b.title)+'</span><small>'+esc(b.author)+'</small></a>';}).join('')+'</div></section>';
    return s;}).join('');
  h+='<section class="sec"><div class="sec-t"><h2>熱門標籤</h2></div>'+tagChips()+'</section>';
  h+='<section class="sec"><div class="sec-t"><h2>排行榜</h2><a href="../rank.html">全部</a></div>'+BOOKS.slice().sort(function(a,b){return b.hot-a.hot;}).slice(0,3).map(function(b,i){return '<a class="mini" href="../book.html?id='+encodeURIComponent(b.id)+'"><span class="c">'+(i+1)+'</span><span class="n">'+esc(b.title)+'</span><span class="d">'+wan(b.words)+'</span></a>';}).join('')+'</section>';
  h+='<section class="sec"><div class="sec-t"><h2>全部分類</h2></div><div class="chips">'+cats().map(function(c){return '<a class="chip" href="../category.html?cat='+encodeURIComponent(c)+'">'+esc(c)+'</a>';}).join('')+'</div></section>';
  m.innerHTML=h;
  m.querySelectorAll('[data-dq]').forEach(function(b){b.onclick=function(){var a=qh();a.splice(+b.dataset.dq,1);sv('rdv2.q',a);P.sea(m);};});
  var cq=m.querySelector('#cq');if(cq)cq.onclick=function(){rm('rdv2.q');P.sea(m);};
};

/* ---------- 書友 ---------- */
P.me=function(m){
  var GAP={dense:0,mid:.8,loose:1.7},LS={n:'0',w:'.05em',x:'.1em'};
  function seg(label,key,opts){return '<div class="setrow"><span class="lb">'+label+'</span><div class="seg" data-key="'+key+'">'+opts.map(function(o){return '<button class="btn opt" type="button" data-v="'+o[0]+'" aria-pressed="'+(String(S[key])===o[0])+'">'+(o[2]||'')+o[1]+'</button>';}).join('')+'</div></div>';}
  function nick(){var n=ld('rdv2.nick','');return (typeof n==='string'&&n.trim())?n.trim().slice(0,12):'訪客讀者';}
  function draw(){
    var s=shelf();var ing=0,done=0,nbm=0;
    s.forEach(function(id){var p=prog(id);if(p.st==='ing')ing++;else if(p.st==='done')done++;if(bm(id))nbm++;});
    BOOKS.forEach(function(b){if(bm(b.id)&&s.indexOf(b.id)<0)nbm++;});
    var h='<div class="pf"><div class="av" aria-hidden="true">'+esc(nick().charAt(0))+'</div><div class="in"><p class="nm">'+esc(nick())+'<span class="bdg">本機訪客</span></p><p class="sub">書架、進度與設定只存在這個瀏覽器</p><div class="nked" id="nkw" hidden><input id="nki" maxlength="12" aria-label="暱稱" value="'+esc(nick())+'"><button class="btn" type="button" id="nks">儲存</button></div></div><button class="btn lk" type="button" id="nke">改名</button></div>';
    h+='<div class="stats"><a href="index.html"><span class="n">'+s.length+'</span><span class="l">書架</span></a><a href="index.html"><span class="n">'+ing+'</span><span class="l">在讀</span></a><a href="index.html"><span class="n">'+done+'</span><span class="l">讀完</span></a><a href="index.html?t=bm"><span class="n">'+nbm+'</span><span class="l">書籤</span></a></div>';
    h+='<div class="sync"><b>雲端同步與帳號（規劃中）</b><br>之後登入帳號可跨裝置同步書架、進度、書籤與設定；目前所有資料只存在這個瀏覽器，換裝置前可以先用下面的匯出備份。</div>';
    h+='<h2 class="pg">外觀</h2>'+seg('主題','theme',[['paper','紙白','<i class="dot" style="background:#FAF7F0"></i>'],['cream','米色','<i class="dot" style="background:#F1E6CC"></i>'],['dark','深灰','<i class="dot" style="background:#1B1B1B"></i>']]);
    h+='<h2 class="pg">閱讀</h2>'+seg('頁面','mode',[['scroll','捲軸'],['paged','書頁']]);
    if(S.mode==='paged')h+=seg('翻頁','turn',[['slide','連續'],['cover','覆蓋'],['curl','翻頁']]);
    h+='<div class="setrow"><span class="lb">字級</span><div class="seg fs"><button class="btn opt" type="button" id="fd" style="flex:none;width:56px" aria-label="縮小字級">A−</button><span class="val">'+S.fs+'</span><button class="btn opt" type="button" id="fu" style="flex:none;width:56px" aria-label="放大字級">A+</button></div></div>';
    h+=seg('段距','gap',[['dense','密'],['mid','中'],['loose','鬆']])+seg('字距','ls',[['n','標準'],['w','寬'],['x','更寬']]);
    h+='<div class="prev" id="pv" style="--fs:'+S.fs+'px;--gap:'+(S.fs*GAP[S.gap]).toFixed(1)+'px;--ls:'+LS[S.ls]+'"><p>他推開門的時候，雨已經停了。巷口的燈還亮著，照出一地碎光。</p><p>「你來晚了。」她沒有回頭，只是把手裡的茶杯轉了半圈。</p></div><p class="note">上方是預覽。這些設定與閱讀頁共用，改了馬上生效。</p>';
    h+='<h2 class="pg">紀錄</h2><a class="lrow" href="index.html?t=hist"><span>閱讀紀錄</span><span class="arr">'+svg('chev')+'</span></a><a class="lrow" href="index.html?t=bm"><span>我的書籤</span><span class="arr">'+svg('chev')+'</span></a><a class="lrow" href="../settings.html"><span>匯出／匯入備份</span><span class="arr">'+svg('chev')+'</span></a><a class="lrow" href="../about.html"><span>關於與說明</span><span class="arr">'+svg('chev')+'</span></a>';
    h+='<h2 class="pg">資料</h2><p class="note">書架、書籤、閱讀紀錄與設定都只存在這個瀏覽器，沒有上傳。</p><div class="acts" style="padding:8px 0 0"><button class="btn ob" type="button" id="ex">匯出書架與設定</button><button class="btn ob" type="button" id="im">匯入</button></div><input type="file" id="imf" accept="application/json,.json" hidden><p class="note" id="imn"></p><button class="btn dng" type="button" data-w="hist">清除閱讀紀錄</button><button class="btn dng" type="button" data-w="shelf">清除書架與書籤</button><button class="btn dng" type="button" data-w="all">清除全部資料（含設定）</button>';
    m.innerHTML=h;applyTheme();
    var nkw=m.querySelector('#nkw');m.querySelector('#nke').onclick=function(){nkw.hidden=!nkw.hidden;if(!nkw.hidden)m.querySelector('#nki').focus();};
    m.querySelector('#nks').onclick=function(){var v=m.querySelector('#nki').value.trim();if(v){sv('rdv2.nick',v);toast('已改名');draw();}};
    m.querySelectorAll('.seg[data-key] .opt').forEach(function(b){b.onclick=function(){var k=b.parentNode.dataset.key;S[k]=b.dataset.v;if(k==='theme'&&b.dataset.v!=='dark')S.lastLight=b.dataset.v;saveS();draw();};});
    m.querySelector('#fd').onclick=function(){if(S.fs>14){S.fs--;saveS();draw();}};m.querySelector('#fu').onclick=function(){if(S.fs<28){S.fs++;saveS();draw();}};
    m.querySelector('#ex').onclick=function(){var o={app:'novel-site',v:2,data:{}};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k.indexOf('rdv2.')===0)o.data[k]=localStorage.getItem(k);}}catch(e){}
      var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o)],{type:'application/json'}));a.download='novel-site-backup.json';document.body.appendChild(a);a.click();a.remove();toast('已匯出');};
    var imf=m.querySelector('#imf'),imb=m.querySelector('#im'),pend=null;
    imb.onclick=function(){if(pend){var d=pend;pend=null;try{var del=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k.indexOf('rdv2.')===0)del.push(k);}del.forEach(function(k){localStorage.removeItem(k);});Object.keys(d).forEach(function(k){localStorage.setItem(k,d[k]);});sv('rdv2.seed','1');}catch(e){}S=cleanS(ld('rd.settings',{}));toast('已匯入');draw();return;}imf.click();};
    imf.onchange=function(){var f=imf.files[0];if(!f)return;var r=new FileReader();r.onload=function(){try{var o=JSON.parse(r.result);if(!o||o.app!=='novel-site'||!o.data||typeof o.data!=='object')throw 0;var ks=Object.keys(o.data).filter(function(k){return k.indexOf('rd.')===0||k.indexOf('rdv2.')===0;});if(!ks.length)throw 0;ks.forEach(function(k){if(typeof o.data[k]!=='string')throw 0;var v=JSON.parse(o.data[k]);var kk=k.indexOf('rdv2.')===0?k:'rdv2.'+k.slice(3);if(kk==='rdv2.shelf'||kk==='rdv2.q'){if(!Array.isArray(v)||v.some(function(x){return typeof x!=='string';}))throw 0;}else if(kk==='rdv2.hist'){if(!Array.isArray(v)||v.some(function(x){return !x||typeof x!=='object'||typeof x.id!=='string'||!Number.isInteger(x.ch)||x.ch<0||typeof x.p!=='number'||typeof x.t!=='number';}))throw 0;}else if(kk==='rdv2.settings'){if(!v||typeof v!=='object'||Array.isArray(v))throw 0;}else if(kk==='rdv2.nick'){if(typeof v!=='string')throw 0;}else if(/^rdv2\.(pos|bm)\.[a-z0-9_-]+$/.test(kk)){if(!v||typeof v!=='object'||Array.isArray(v)||!Number.isInteger(v.ch)||v.ch<0||typeof v.p!=='number'||v.p<0)throw 0;}else if(kk==='rdv2.shelf.cfg'){if(!v||typeof v!=='object'||Array.isArray(v))throw 0;}else if(kk==='rdv2.seed'||kk==='rdv2.banner'){if(typeof v!=='string')throw 0;}else throw 0;});var n=ks.length;pend={};ks.forEach(function(k){pend[k.indexOf('rdv2.')===0?k:'rdv2.'+k.slice(3)]=o.data[k];});imb.textContent='再按一次確認覆蓋';m.querySelector('#imn').textContent='檔案內有 '+n+' 筆資料。確認後會取代目前這個瀏覽器的書架、書籤、紀錄與設定。';setTimeout(function(){if(pend){pend=null;imb.textContent='匯入';m.querySelector('#imn').textContent='';}},8000);}catch(e){pend=null;toast('這不是有效的備份檔');}imf.value='';};r.readAsText(f);};
    m.querySelectorAll('.dng').forEach(function(c){c.onclick=function(){if(!c.classList.contains('arm')){c.classList.add('arm');var t=c.textContent;c.dataset.t=t;c.textContent='再按一次確認清除';setTimeout(function(){c.classList.remove('arm');c.textContent=c.dataset.t;},4000);return;}
      var w=c.dataset.w;
      if(w==='hist')rm('rdv2.hist');
      if(w==='shelf'||w==='all'){rm('rdv2.shelf');BOOKS.forEach(function(x){rm('rdv2.bm.'+x.id);});}
      if(w==='all'){BOOKS.forEach(function(x){rm('rdv2.pos.'+x.id);});rm('rdv2.hist');rm('rdv2.q');rm('rdv2.nick');rm('rdv2.shelf.cfg');rm('rdv2.settings');S=Object.assign({},DEF);}
      toast('已清除');draw();};});
  }
  draw();
};

window.V2={run:function(name){mirror();applyTheme();var m=shell(name);applyTheme();P[name](m);
  if(name==='sea'||name==='shelf')totop();
  }};
})();

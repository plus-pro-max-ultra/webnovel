(function(){
'use strict';
var rdStorage=window.NLState||window.localStorage;
var BOOKS=window.BOOKS||[];
function ld(k,d){try{var v=rdStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function sv(k,v){try{rdStorage.setItem(k,JSON.stringify(v));}catch(e){}}
function rm(k){try{rdStorage.removeItem(k);}catch(e){}}
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function by(id){for(var i=0;i<BOOKS.length;i++)if(BOOKS[i].id===id)return BOOKS[i];return null;}
var DEF={theme:'paper',mode:'scroll',turn:'curl',ls:'n',fs:17,gap:'mid',font:'sans',script:'trad',lastLight:'paper',awake:'off',asp:3,zoom:'100'};
var ENUM={theme:['paper','cream','dark'],lastLight:['paper','cream'],mode:['scroll','paged'],turn:['slide','cover','curl'],ls:['n','w','x'],gap:['dense','mid','loose'],font:['sans','serif'],script:['trad','simp'],awake:['on','off'],zoom:['100','85','75','50']};
function cleanS(o){var r=Object.assign({},DEF);if(o&&typeof o==='object'&&!Array.isArray(o)){Object.keys(DEF).forEach(function(k){var v=o[k];if(ENUM[k]){if(ENUM[k].indexOf(v)>=0)r[k]=v;}else if(typeof v==='number'&&isFinite(v)){r[k]=k==='fs'?Math.max(14,Math.min(28,Math.round(v))):Math.max(1,Math.min(10,Math.round(v)));}});}return r;}
function arr(v){return Array.isArray(v)?v:[];}
function okPos(id,v){var b=by(id);return !!(b&&v&&typeof v==='object'&&Number.isInteger(v.ch)&&v.ch>=0&&v.ch<b.chapters.length&&typeof v.p==='number'&&isFinite(v.p)&&v.p>=0);}
var S=cleanS(ld('rd.settings',{}));
function saveS(){sv('rd.settings',S);}
function applyTheme(early){var zoom=(early&&window.NLZoom?.read())||S.zoom;if(!early)window.NLZoom?.save(zoom);document.documentElement.style.zoom=zoom+'%';document.documentElement.style.setProperty('--nl-prompt-zoom',(10000/parseInt(zoom,10))+'%');document.documentElement.style.setProperty('--zcap',zoom==='100'?'560px':(56000/parseInt(zoom,10))+'px');var w=document.getElementById('wrap');if(w)w.style.minHeight=zoom==='100'?'':(10000/parseInt(zoom,10))+'dvh';var zseg=document.querySelector('.seg[data-key=zoom]');if(zseg){var zi=parseInt(zoom,10);if(zi<100){var zf=100/zi;zseg.style.maxWidth=(300*zf)+'px';zseg.querySelectorAll('.opt').forEach(function(zb){zb.style.height=(38*zf)+'px';zb.style.minWidth=(48*zf)+'px';zb.style.fontSize=(14*zf)+'px';zb.style.padding='0 '+(10*zf)+'px';});}else{zseg.style.maxWidth='';zseg.querySelectorAll('.opt').forEach(function(zb){zb.style.height='';zb.style.minWidth='';zb.style.fontSize='';zb.style.padding='';});}}document.documentElement.dataset.theme=S.theme;var tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content={paper:'#FAF7F0',cream:'#F1E6CC',dark:'#1B1B1B'}[S.theme]||'#FAF7F0';document.documentElement.dataset.font=S.font;
  var w=document.getElementById('wrap');if(w)w.style.setProperty('--font',S.font==='serif'?'"Songti TC","Noto Serif TC","Source Han Serif TC","Noto Serif CJK TC","PMingLiU",serif':'');}
// migrate old single-book keys
(function(){try{if(rdStorage.getItem('rd.pos')&&!rdStorage.getItem('rd.pos.yuhou')){rdStorage.setItem('rd.pos.yuhou',rdStorage.getItem('rd.pos'));rdStorage.removeItem('rd.pos');}
 if(rdStorage.getItem('rd.bm')&&!rdStorage.getItem('rd.bm.yuhou')){rdStorage.setItem('rd.bm.yuhou',rdStorage.getItem('rd.bm'));rdStorage.removeItem('rd.bm');}}catch(e){}})();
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
 rank:'<path d="M4 17V9M10 17V4M16 17v-6"/>',shelf:'<path d="M4 3h5v14H4zM11 5h5v12h-5z"/>',shan:'<path d="M10 5C7.5 3.2 5 3.2 2.5 4v7.8c2.5-.8 5-.8 7.5 1 2.5-1.8 5-1.8 7.5-1V4c-2.5-.8-5-.8-7.5 1v7.8M2.5 16.5 6 12.5l2.2 2.4 3.3-4.4 4 6"/>',sea:'<path d="M10 5C7.5 3.2 5 3.2 2.5 4v7.8c2.5-.8 5-.8 7.5 1 2.5-1.8 5-1.8 7.5-1V4c-2.5-.8-5-.8-7.5 1v7.8M2 16q2-1.8 4 0t4 0 4 0 4 0"/>',me:'<circle cx="10" cy="7" r="3.2"/><path d="M4.5 17c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/>',set:'<path d="M3 6h14M3 10h14M3 14h14"/><circle cx="7" cy="6" r="1.6" fill="var(--bg)"/><circle cx="13" cy="10" r="1.6" fill="var(--bg)"/><circle cx="8" cy="14" r="1.6" fill="var(--bg)"/>'};
function svg(n){return '<svg viewBox="0 0 20 20" aria-hidden="true">'+ICON[n]+'</svg>';}
var TABS=[['shelf','index.html','書架'],['shan','shan.html','書山'],['sea','sea.html','書海'],['me','me.html','書友']];
var TITLES={home:'小說站',category:'分類',rank:'排行榜',shelf:'書架',search:'搜尋',settings:'設定',about:'關於與說明',book:'書籍',author:'作者',notfound:'找不到頁面'};

function shell(name,back){
  var w=document.getElementById('wrap');
  var tab=null;
  var h='<header class="hd">'+(name==='home'?'':'<a class="btn bk" href="'+(back||'index.html')+'"><svg class="bki" viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6"/></svg>返回</a>')+'<h1>'+TITLES[name]+'</h1>'+'<a class="btn ib" href="shan.html" aria-label="搜尋">'+svg('search')+'</a>'+'</header><main id="main"></main>';
  h+='<nav class="tabbar" aria-label="主選單">'+TABS.map(function(t){return '<a href="'+t[1]+'"'+(t[0]===tab?' aria-current="page"':'')+'>'+svg(t[0])+t[2]+'</a>';}).join('')+'</nav>';
  w.innerHTML=h;return document.getElementById('main');
}

var P={};
P.settings=function(m){
  var GAP={dense:0,mid:.8,loose:1.7},LS={n:'0',w:'.05em',x:'.1em'};
  function seg(label,key,opts){return '<div class="setrow"><span class="lb">'+label+'</span><div class="seg" data-key="'+key+'">'+opts.map(function(o){return '<button class="btn opt" type="button" data-v="'+o[0]+'" aria-pressed="'+(String(S[key])===o[0])+'">'+(o[2]||'')+o[1]+'</button>';}).join('')+'</div></div>';}
  var wp=document.permissionsPolicy||document.featurePolicy;
  var canWake=!!(window.isSecureContext&&navigator.wakeLock&&typeof navigator.wakeLock.request==='function'&&
    (!wp||!wp.features||wp.features().indexOf('screen-wake-lock')<0||wp.allowsFeature('screen-wake-lock')));
  function draw(){
    var h='<h2 class="pg">外觀</h2>'+seg('主題','theme',[['paper','紙白','<i class="dot" style="background:#FAF7F0"></i>'],['cream','米色','<i class="dot" style="background:#F1E6CC"></i>'],['dark','深灰','<i class="dot" style="background:#1B1B1B"></i>']]);
    h+=seg('整體縮放','zoom',[['100','100'],['85','85'],['75','75'],['50','50']])+'<p class="note">等比例縮放全站介面與文字，效果近似瀏覽器的頁面縮放。</p>'+h.slice(0,0)+'<h2 class="pg">閱讀</h2>'+seg('頁面','mode',[['scroll','捲軸'],['paged','書頁']]);
    if(S.mode==='paged')h+=seg('翻頁','turn',[['slide','連續'],['cover','覆蓋'],['curl','翻頁']]);
    h+='<div class="setrow"><span class="lb">字級</span><div class="seg fs"><button class="btn opt" type="button" id="fd" style="flex:none;width:56px" aria-label="縮小字級">A−</button><span class="val">'+S.fs+'</span><button class="btn opt" type="button" id="fu" style="flex:none;width:56px" aria-label="放大字級">A+</button></div></div>';
    h+=seg('段距','gap',[['dense','密'],['mid','中'],['loose','鬆']])+seg('字距','ls',[['n','標準'],['w','寬'],['x','更寬']])+seg('字體','font',[['sans','黑體'],['serif','宋體']])+seg('文字','script',[['trad','繁'],['simp','簡']])+(canWake?seg('閱讀時長亮','awake',[['off','關'],['on','開']])+'<p class="note">開啟後，閱讀頁會嘗試保持螢幕亮起。實際狀態請在閱讀頁確認。</p>':'')+'<div class="setrow"><span class="lb">捲動速度</span><div class="seg fs"><button class="btn opt" type="button" id="sd" style="flex:none;width:56px" aria-label="降低捲動速度">−</button><span class="val">'+S.asp+'</span><button class="btn opt" type="button" id="su" style="flex:none;width:56px" aria-label="提高捲動速度">+</button></div></div>';
    h+='<div class="prev" id="pv" style="--fs:'+S.fs+'px;--gap:'+(S.fs*GAP[S.gap]).toFixed(1)+'px;--ls:'+LS[S.ls]+'"><p>這一行用來預覽字體、字級和字距。</p><p>這一行用來預覽段落間距。</p></div><p class="note">上方是預覽。這些設定與閱讀頁共用。</p>';
    h+='<h2 class="pg">資料</h2><p class="note">書架、書籤、閱讀紀錄與設定都只存在這個瀏覽器，沒有上傳。匯出與匯入備份請到「書友」頁。請定期備份，清除閱讀資料不會移除已匯入的書籍。</p><p class="note"><a class="lk" href="me.html">前往書友頁管理備份</a></p><button class="btn dng" type="button" data-w="hist">清除閱讀紀錄</button><button class="btn dng" type="button" data-w="shelf">清除書架與書籤</button><button class="btn dng" type="button" data-w="all">清除全部資料（含設定）</button><p class="note" style="text-align:center"><a class="lk" href="about.html">關於與說明</a></p>';
    m.innerHTML=h;applyTheme();
    m.querySelectorAll('.seg[data-key] .opt').forEach(function(b){b.onclick=function(){var k=b.parentNode.dataset.key;S[k]=b.dataset.v;if(k==='theme'&&b.dataset.v!=='dark')S.lastLight=b.dataset.v;saveS();draw();};});
    m.querySelector('#sd').onclick=function(){if(S.asp>1){S.asp--;saveS();draw();}};m.querySelector('#su').onclick=function(){if(S.asp<10){S.asp++;saveS();draw();}};m.querySelector('#fd').onclick=function(){if(S.fs>14){S.fs--;saveS();draw();}};m.querySelector('#fu').onclick=function(){if(S.fs<28){S.fs++;saveS();draw();}};
        m.querySelectorAll('.dng').forEach(function(b){b.onclick=function(){
      if(!b.classList.contains('arm')){b.classList.add('arm');b.dataset.t=b.textContent;b.textContent='再按一次確認';setTimeout(function(){b.classList.remove('arm');b.textContent=b.dataset.t;},4000);return;}
      var w=b.dataset.w;
      if(w==='hist')rm('rd.hist');
      if(w==='shelf'||w==='all'){['rd.shelf','rd.library','rd.later','rd.shelfview','rd.shelf.filters'].forEach(function(k){rm(k);});BOOKS.forEach(function(x){rm('rd.bm.'+x.id);});}
      if(w==='all'){try{var del=[];for(var i=0;i<rdStorage.length;i++){var k=rdStorage.key(i);if(k&&k.indexOf('rd.')===0)del.push(k);}del.forEach(function(k){rdStorage.removeItem(k);});}catch(e){}S=Object.assign({},DEF);}
      toast('已清除');draw();};});
  }
  draw();
};

P.about=function(m){
  function d(q,a){return '<details><summary>'+q+'</summary><p>'+a+'</p></details>';}
  m.innerHTML='<h2 class="pg">關於本站</h2><p class="sum">小說站是一個邀請制閱讀工具。站方從瀏覽器匯入 TXT 或 EPUB，讀者登入並解鎖後共用同一份書庫。</p>'+
  '<h2 class="pg">使用說明</h2>'+
  d('怎麼叫出閱讀選單？','在閱讀頁點畫面中央，上下會出現工具列。')+
  d('怎麼翻頁？','預設上下捲動。到設定把「頁面」改成書頁，就可左右點擊或拖曳翻頁。')+
  d('iPhone 怎麼加入主畫面？','在 Safari 打開本站，點「分享」，找到「加入主畫面」，再選「加入」。瀏覽器清除網站資料後可能需要重新登入與解鎖。')+
  d('書庫會一直保留嗎？','連線時可存取已授權的書庫。請保留獨立的解鎖密碼與復原碼；本站不是永久保存工具。')+
  '<p class="sum"><a class="lk" href="privacy.html">隱私說明</a>　<a class="lk" href="terms.html">使用條款</a></p>';
};

P.notfound=function(m){m.innerHTML='<div class="empty" style="display:flex;flex-direction:column;align-items:center"><p>這個頁面不存在，可能是網址打錯了。</p><a class="btn ob pri" href="index.html">回首頁</a><a class="btn ob" href="shan.html" style="margin-top:10px">去書山</a></div>'+'';};

window.SITE={shell:function(name,opt){applyTheme(true);opt=opt||{};shell(name,opt.back||'');},run:function(name,opt){S=cleanS(ld('rd.settings',DEF));applyTheme();opt=opt||{};var m=shell(name,opt.back||'');applyTheme();
  var bk=document.querySelector('.hd .bk');
  if(bk&&(name==='book'||name==='search'||name==='author'))bk.addEventListener('click',function(e){var same=false;try{var u=new URL(document.referrer);same=u.origin===location.origin&&!/(reader|404)\.html$/.test(u.pathname)&&u.pathname!==location.pathname;}catch(x){}
    if(same&&history.length>1){e.preventDefault();history.back();}});
  P[name](m);
  if(name==='home'||name==='category'||name==='rank'){var tb=document.createElement('button');tb.className='btn totop';tb.type='button';tb.hidden=true;tb.setAttribute('aria-label','回到頂部');tb.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 16V5M5.5 9.5 10 5l4.5 4.5"/></svg>';document.getElementById('wrap').appendChild(tb);
    tb.onclick=function(){window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});};
    var tk=0;window.addEventListener('scroll',function(){if(tk)return;tk=requestAnimationFrame(function(){tk=0;tb.hidden=window.scrollY<window.innerHeight;});},{passive:true});}
  }};
})();

// v5-build2

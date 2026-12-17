(async function(){
'use strict';
var rdStorage=window.NLState||window.localStorage;
if(window.NovelLibrary){var _ok=await window.NovelLibrary.ready;if(!_ok)return;}
var qs=new URLSearchParams(location.hash.length>1 ? location.hash.slice(1) : location.search);
var BK=(window.BOOKS||[]).filter(function(b){return b.id===qs.get('book');})[0]||(qs.get('book')===null?window.BOOKS[0]:null);
if(!BK){location.replace('book.html#id='+encodeURIComponent(qs.get('book')||''));return;}
if(qs.get('ch')!==null){var _c=parseInt(qs.get('ch'),10);if(!(_c>=0&&_c<BK.chapters.length)){location.replace('book.html#id='+encodeURIComponent(BK.id));return;}}
var BID=BK.id, CH=BK.chapters, N=CH.length;
document.title=BK.title;
var KP='rd.pos.'+BID, KB='rd.bm.'+BID;
try{if(BID==='yuhou'&&rdStorage.getItem('rd.pos')&&!rdStorage.getItem(KP)){rdStorage.setItem(KP,rdStorage.getItem('rd.pos'));rdStorage.removeItem('rd.pos');}
 if(BID==='yuhou'&&rdStorage.getItem('rd.bm')&&!rdStorage.getItem(KB)){rdStorage.setItem(KB,rdStorage.getItem('rd.bm'));rdStorage.removeItem('rd.bm');}}catch(e){}
var K=parseFloat(qs.get('slow'))||1;           // 開發用:放慢動畫倍數
var failOnce={}; if(qs.get('fail')!==null) failOnce[+qs.get('fail')]=true;
var mqReduce=window.matchMedia('(prefers-reduced-motion: reduce)');
function reduced(){return mqReduce.matches;}

var app=document.getElementById('app'), reader=document.getElementById('reader');
var topbar=document.getElementById('topbar'), botbar=document.getElementById('botbar');
var scrim=document.getElementById('scrim'), settings=document.getElementById('settings'), tocSheet=document.getElementById('toc');
var toast=document.getElementById('toast'), toastText=document.getElementById('toasttext'), toastAct=document.getElementById('toastact');
var ctitle=document.getElementById('ctitle'), bmbtn=document.getElementById('bmbtn');

/* ---------- storage ---------- */
function ld(k,d){try{var v=rdStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function sv(k,v){try{rdStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var ENUM={theme:['paper','cream','dark'],lastLight:['paper','cream'],mode:['scroll','paged'],turn:['slide','cover','curl'],ls:['n','w','x'],gap:['dense','mid','loose'],font:['sans','serif'],script:['trad','simp'],awake:['on','off'],zoom:['100','85','75','50']};
function cleanS(o,d){var r=Object.assign({},d);if(o&&typeof o==='object'&&!Array.isArray(o)){Object.keys(d).forEach(function(k){var v=o[k];if(ENUM[k]){if(ENUM[k].indexOf(v)>=0)r[k]=v;}else if(typeof v==='number'&&isFinite(v)){r[k]=k==='fs'?Math.max(14,Math.min(28,Math.round(v))):Math.max(1,Math.min(10,Math.round(v)));}});}return r;}
function okPos(v,max){return v&&typeof v==='object'&&Number.isInteger(v.ch)&&v.ch>=0&&v.ch<max&&typeof v.p==='number'&&isFinite(v.p)&&v.p>=0;}
var S=cleanS(ld('rd.settings',{}),{theme:'paper',mode:'scroll',turn:'curl',ls:'n',fs:17,gap:'mid',font:'sans',script:'trad',lastLight:'paper',awake:'off',asp:3,zoom:'100'});
var pos=ld(KP,null); var hadPos=okPos(pos,N); if(!hadPos) pos={ch:0,p:0};
var fromLink=false;
if(qs.get('ch')!==null){var qc=parseInt(qs.get('ch'),10),qp=parseInt(qs.get('p'),10)||0;if(qc>=0&&qc<N){pos={ch:qc,p:Math.max(0,qp)};hadPos=false;fromLink=true;}}
var bm=ld(KB,null); if(!okPos(bm,N)) bm=null;
function saveS(){sv('rd.settings',S);} function savePos(){sv(KP,pos);addHist();}
var histT=0;
function addHist(){clearTimeout(histT);histT=setTimeout(function(){
  var h=ld('rd.hist',[]); h=(Array.isArray(h)?h:[]).filter(function(x){return x&&typeof x==='object'&&x.id!==BID;});h.unshift({id:BID,ch:pos.ch,p:pos.p,t:Date.now()});sv('rd.hist',h.slice(0,50));},800);}

/* ---------- text ---------- */
function T(s){if(S.script!=='simp'||!window.S2T)return s;return window.S2T.conv(s);}
function esc(s){return String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));}
function ct(c){return BK.fingerprint ? (S.script==='simp' ? c.titleSimp : c.title) : T(c.title);}
function chHTML(i){
  var c=CH[i],h='<section class="chapter" data-ch="'+i+'" data-book-text><h2>'+esc(ct(c))+'</h2>';
  const images=new Map();
  for(const x of c.illustrations||[]){const src=window.NovelLibrary.rasterURL(BK,x.index);if(!src)continue;const p=images.get(x.before)||[];p.push('<img class="chapter-image" src="'+src+'" alt="'+esc(x.alt).replace(/"/g,'&quot;')+'">');images.set(x.before,p);}
  for(var k=0;k<c.paras.length;k++)h+='<p data-p="'+k+'">'+(images.get(k)||[]).join('')+esc(BK.fingerprint?(S.script==='simp'?c.parasSimp[k]:c.paras[k]):T(c.paras[k]))+(k===c.paras.length-1?(images.get(k+1)||[]).join(''):'')+'</p>';
  h+='</section>';
  if(i>=N-1)h+='<div class="end">已是最新一章</div>';
  return h;
}
function skelHTML(n){var h='<div class="skel">';for(var i=0;i<n;i++){h+='<i style="width:'+[100,92,100,64,100,88,100,48][i%8]+'%"></i>';if(i==3)h+='<i style="height:0;margin-bottom:calc(var(--fs)*.7)"></i>';}return h+'</div>';}

function failHTML(){return '<div class="fail"><p>載入失敗</p><button class="btn retry" type="button">重試</button></div>';}
function bindRetry(box,fn){var b=box.querySelector('.retry');if(b)b.onclick=function(){fn();};}

/* ---------- toast ---------- */
var toastTimer;
function showToast(msg,act,fn){
  toastText.textContent=msg; toastAct.hidden=!act; toastAct.textContent=act||''; toastAct.onclick=fn||null;
  toast.classList.add('on'); clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){toast.classList.remove('on');},(act?5000:2000)*K);
}

/* ---------- apply settings ---------- */
function gapPx(){return S.gap==='dense'?0:S.gap==='mid'?S.fs*0.8:S.fs*1.7;}
function applyVars(){
  window.NLZoom?.save(S.zoom);
  document.documentElement.style.zoom=S.zoom+'%';document.documentElement.style.setProperty('--zcap',S.zoom==='100'?'560px':(56000/parseInt(S.zoom,10))+'px');app.style.height=(10000/parseInt(S.zoom,10))+'dvh';
  var cz=(10000/parseInt(S.zoom,10))+'%';document.documentElement.style.setProperty('--nl-prompt-zoom',cz);[settings,tocSheet,toast,document.getElementById('autop')].forEach(function(e){if(e)e.style.zoom=cz;});
  app.style.setProperty('--fs',S.fs+'px'); app.style.setProperty('--gap',gapPx().toFixed(2)+'px');
  app.style.setProperty('--ls',{n:'0',w:'.05em',x:'.1em'}[S.ls]||'0'); document.getElementById('turnrow').hidden=(S.mode!=='paged'); app.dataset.font=S.font; app.dataset.theme=S.theme; document.documentElement.dataset.theme=S.theme;
  document.getElementById('fsval').textContent=S.fs;var ab=document.getElementById('autobtn');ab.style.display=S.mode==='scroll'?'':'none';var tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content={paper:'#FAF7F0',cream:'#F1E6CC',dark:'#1B1B1B'}[S.theme]||'#FAF7F0';document.getElementById('aspval').textContent=S.asp;document.getElementById('aval').textContent='速度 '+S.asp;nightbtn.textContent=S.theme==='dark'?'日間':'夜間';nightbtn.setAttribute('aria-pressed',String(S.theme==='dark'));
  var segs=document.querySelectorAll('.seg[data-key]');
  for(var i=0;i<segs.length;i++){var k=segs[i].dataset.key,bs=segs[i].querySelectorAll('.opt');
    if(k==='awake')continue;
    for(var j=0;j<bs.length;j++)bs[j].setAttribute('aria-pressed',String(bs[j].dataset.v===String(S[k])));}
}

/* ---------- loading ---------- */
var bookLoading=null;
function ensureBook(){
  if(!BK._cloudStub||!window.NovelLibrary||!window.NovelLibrary.loadBook)return Promise.resolve();
  if(!bookLoading)bookLoading=window.NovelLibrary.loadBook(BID).then(function(nb){BK=nb;CH=nb.chapters;N=CH.length;cache={};}).finally(function(){bookLoading=null;});
  return bookLoading;
}
function loadChapter(i){return ensureBook().then(function(){return new Promise(function(res,rej){setTimeout(function(){
  if(failOnce[i]){failOnce[i]=false;rej(new Error('fail'));}else res(CH[i]);},450*K);});});}

/* ---------- scroll mode ---------- */
var userScrolled=false, scrollEl=null, loaded=[], loadingNext=false, pager=null;
function curCh(){return pos.ch;}
function updateTitle(){var _t=ct(CH[pos.ch]);ctitle.textContent=_t;document.title=BK.title+'｜'+_t;bmbtn.textContent=(bm&&bm.ch===pos.ch)?'已加書籤':'加入書籤';}
function setPos(ch,p){pos={ch:ch,p:p};savePos();updateTitle();try{history.replaceState(null,'','reader.html#book='+encodeURIComponent(BID)+'&ch='+ch+(p?'&p='+p:''));}catch(e){}}

function renderScroll(ch,p,opts){
  opts=opts||{}; pager=null; reader.innerHTML='<div id="scroll"></div>'; scrollEl=reader.firstChild; loaded=[]; loadingNext=false;
  function fill(){
    scrollEl.innerHTML=chHTML(ch); loaded=[ch];
    var el=scrollEl.querySelector('p[data-p="'+p+'"]');
    var mk=null;
    if(opts.mark&&p>0&&el){el.insertAdjacentHTML('beforebegin','<div class="unread" id="unread"><span>上次讀到這裡</span></div>');mk=scrollEl.querySelector('#unread');}
    function goal(){var t=mk||el;return Math.max(0,t.getBoundingClientRect().top-scrollEl.getBoundingClientRect().top+scrollEl.scrollTop-(mk?150:52));}
    if(p>0&&el){
      // 章末段落需要後面有內容才捲得到位:先接上後續章節(本機資料)
      while(loaded[loaded.length-1]<N-1&&goal()>scrollEl.scrollHeight-scrollEl.clientHeight){
        var n=loaded[loaded.length-1]+1; scrollEl.insertAdjacentHTML('beforeend',chHTML(n)); loaded.push(n);
      }
      scrollEl.scrollTop=goal();
    } else scrollEl.scrollTop=0;
    userScrolled=false; setPos(ch,p); if(opts.done)opts.done();
    nearBottom();
  }
  if(opts.skeleton){scrollEl.innerHTML=skelHTML(8);setPos(ch,p);loadChapter(ch).then(fill,function(){scrollEl.innerHTML=failHTML();bindRetry(scrollEl,function(){renderScroll(ch,p,opts);});});}
  else fill();
  scrollEl.addEventListener('scroll',onScroll,{passive:true});
  ['wheel','touchstart','pointerdown','keydown'].forEach(function(t){scrollEl.addEventListener(t,function(){userScrolled=true;},{passive:true});});
}
var rafS=0;
function onScroll(){if(rafS)return;rafS=requestAnimationFrame(function(){rafS=0;track();nearBottom();});}
function track(){
  if(!scrollEl||!userScrolled)return;
  var base=scrollEl.getBoundingClientRect().top+56, ps=scrollEl.querySelectorAll('.chapter p'), best=null;
  for(var i=0;i<ps.length;i++){if(ps[i].getBoundingClientRect().top<=base+2)best=ps[i];else break;}
  if(!best)best=ps[0]; if(!best)return;
  var c=+best.parentNode.dataset.ch,p=+best.dataset.p;
  if(c!==pos.ch||p!==pos.p)setPos(c,p);
}
function nearBottom(){
  if(!scrollEl||loadingNext)return;
  var last=loaded[loaded.length-1]; if(last>=N-1)return;
  if(scrollEl.scrollTop+scrollEl.clientHeight>scrollEl.scrollHeight-scrollEl.clientHeight)appendNext();
}
function appendNext(){
  var n=loaded[loaded.length-1]+1; if(n>=N||loadingNext)return;
  loadingNext=true; var sk=document.createElement('div'); sk.innerHTML=skelHTML(8); scrollEl.appendChild(sk.firstChild); sk=scrollEl.lastChild;
  loadChapter(n).then(function(){
    sk.insertAdjacentHTML('beforebegin',chHTML(n)); sk.remove(); loaded.push(n); loadingNext=false;
  },function(){sk.innerHTML=failHTML();bindRetry(sk,function(){sk.remove();loadingNext=false;appendNext();});});
}

/* ---------- paged mode ---------- */
var cache={}, curPage=null, mEl=null, anim=false;
function W(){return reader.clientWidth;} function H(){return reader.clientHeight;}
function ckey(){return [S.fs,S.gap,S.font,S.script,W(),H()].join('|');}
function ensurePager(){
  if(pager&&pager.isConnected)return;
  reader.innerHTML='<div id="pager"></div>'; pager=reader.firstChild; scrollEl=null;
  pager.style.setProperty('--pw',(W()-40)+'px');
}
function measure(ch){
  var k=ckey(); if(cache.k!==k){cache={k:k};}
  if(cache[ch])return cache[ch];
  ensurePager(); pager.style.setProperty('--pw',(W()-40)+'px');
  var m=document.createElement('div'); m.className='pgl measure'; m.innerHTML='<div class="pgc"><div class="cols"></div></div>';
  pager.appendChild(m); var cols=m.querySelector('.cols'); cols.innerHTML=chHTML(ch);
  var w=W(), n=Math.max(1,Math.round((cols.scrollWidth+40)/w)), pp=[], pe=[], ps=cols.querySelectorAll('p'), x0=cols.getBoundingClientRect().left;
  for(var i=0;i<ps.length;i++){var rs=ps[i].getClientRects();
    pp.push(Math.max(0,Math.floor((rs[0].left-x0+4)/w))); pe.push(Math.max(0,Math.floor((rs[rs.length-1].left-x0+4)/w)));}
  m.remove(); return (cache[ch]={n:n,pp:pp,pe:pe});
}
function view(ch,idx,skel){
  var d=document.createElement('div'); d.className='pgl';
  d.innerHTML='<div class="pgc"><div class="cols"></div></div>';
  var cols=d.querySelector('.cols'); cols.innerHTML=skel?skelHTML(8):chHTML(ch); cols.style.transform='translateX('+(-idx*W())+'px)'; return d;
}
function paraOf(ch,idx){var pe=measure(ch).pe;for(var i=0;i<pe.length;i++)if(pe[i]>=idx)return i;return Math.max(0,pe.length-1);}
function showPage(ch,idx,skel,nosave){
  ensurePager(); pager.style.setProperty('--pw',(W()-40)+'px'); pager.innerHTML='';
  var n=measure(ch).n; idx=Math.max(0,Math.min(n-1,idx));
  pager.appendChild(view(ch,idx,skel)); curPage={ch:ch,page:idx};
  if(!skel&&!nosave)setPos(ch,paraOf(ch,idx));
  updateNextFix();
}
function addMark(p){
  var d=pager&&pager.querySelector('.pgl'); if(!d)return; var el=d.querySelector('p[data-p="'+p+'"]'); if(!el)return;
  var r=el.getClientRects()[0],dr=d.getBoundingClientRect(); if(!r)return;
  var m=document.createElement('div'); m.className='unread ov'; m.innerHTML='<span>上次讀到這裡</span>';
  m.style.top=(r.top-dr.top-14).toFixed(1)+'px'; d.appendChild(m);
}
function renderPaged(ch,p,opts){
  opts=opts||{}; pager=null; ensurePager();
  function fill(){
    var idx=measure(ch).pp[p]||0;
    showPage(ch,idx,false,true);
    if(opts.mark&&p>0)addMark(p);
    if(opts.done)opts.done();
  }
  if(opts.skeleton){showPage(ch,0,true);setPos(ch,p);loadChapter(ch).then(fill,function(){var c=pager.querySelector('.cols');c.innerHTML=failHTML();c.style.transform='none';bindRetry(c,function(){renderPaged(ch,p,opts);});});}
  else fill();
}
function nextOf(c){var n=measure(c.ch).n;if(c.page+1<n)return{ch:c.ch,page:c.page+1};if(c.ch+1<N)return{ch:c.ch+1,page:0};return null;}
function prevOf(c){if(c.page>0)return{ch:c.ch,page:c.page-1};if(c.ch>0)return{ch:c.ch-1,page:measure(c.ch-1).n-1};return null;}

/* curl geometry */
function clipP(poly,M,n,pos_){var o=[];for(var i=0;i<poly.length;i++){var a=poly[i],b=poly[(i+1)%poly.length];
  var da=(a.x-M.x)*n.x+(a.y-M.y)*n.y,db=(b.x-M.x)*n.x+(b.y-M.y)*n.y,ia=pos_?da>=0:da<=0,ib=pos_?db>=0:db<=0;
  if(ia)o.push(a);if(ia!==ib){var t=da/(da-db);o.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}}return o;}
function poly(p){if(p.length<3)return 'polygon(0 0,0 0,0 0)';return 'polygon('+p.map(function(q){return q.x.toFixed(1)+'px '+q.y.toFixed(1)+'px';}).join(',')+')';}
function grad(dir,M,alpha,len,w,h){
  var Lg=w*Math.abs(dir.x)+h*Math.abs(dir.y),p=(M.x-w/2)*dir.x+(M.y-h/2)*dir.y+Lg/2,deg=Math.atan2(dir.x,-dir.y)*180/Math.PI;
  return 'linear-gradient('+deg.toFixed(2)+'deg,rgba(0,0,0,0) '+(p-1).toFixed(1)+'px,rgba(0,0,0,'+alpha+') '+p.toFixed(1)+'px,rgba(0,0,0,0) '+(p+len).toFixed(1)+'px)';
}
function StageCurl(topV,underV){
  pager.innerHTML=''; var s={top:topV,under:underV,shade:document.createElement('div'),flap:document.createElement('div')};
  s.shade.className='shade'; s.flap.className='flap'; s.flap.innerHTML='<div></div>';
  pager.appendChild(underV);pager.appendChild(s.shade);pager.appendChild(topV);pager.appendChild(s.flap);
  s.end=2.8*W();
  s.set=function(v){
    var w=W(),h=H(); v=Math.max(1,Math.min(s.end,v));
    var C={x:w,y:h},P={x:w-v,y:h-0.12*v},M={x:(C.x+P.x)/2,y:(C.y+P.y)/2},dx=C.x-P.x,dy=C.y-P.y,l=Math.hypot(dx,dy),n={x:dx/l,y:dy/l};
    var box=[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}];
    if(v<=1.5){topV.style.clipPath='none';s.shade.style.clipPath=poly([]);s.flap.style.clipPath=poly([]);return;}
    var keep=clipP(box,M,n,false),rem=clipP(box,M,n,true);
    var refl=rem.map(function(q){var d=(q.x-M.x)*n.x+(q.y-M.y)*n.y;return{x:q.x-2*d*n.x,y:q.y-2*d*n.y};});
    refl=clipP(refl,{x:0,y:0},{x:1,y:0},true);refl=clipP(refl,{x:w,y:0},{x:1,y:0},false);refl=clipP(refl,{x:0,y:0},{x:0,y:1},true);refl=clipP(refl,{x:0,y:h},{x:0,y:1},false);
    topV.style.clipPath=keep.length<3?'polygon(0 0,0 0,0 0)':poly(keep);
    s.shade.style.clipPath=poly(rem); s.shade.style.background=grad(n,M,0.08,60,w,h);
    s.flap.style.clipPath=poly(refl); s.flap.firstChild.style.background=grad({x:-n.x,y:-n.y},M,0.15,80,w,h);
  };
  return s;
}
function ease(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;}
function animate(from,to,ms,step,done){
  var t0=null; function f(t){if(t0===null)t0=t;var k=Math.min(1,(t-t0)/ms);step(from+(to-from)*ease(k));if(k<1)requestAnimationFrame(f);else done();}
  requestAnimationFrame(f);
}
var stage=null,stageDir=0,stageTarget=null;
function StageFlat(style,dir,curV,tgtV){
  pager.innerHTML=''; var s={style:style,t:0,dir:dir},W_=W();
  var top,under; if(style==='cover'){top=dir>0?curV:tgtV;under=dir>0?tgtV:curV;pager.appendChild(under);pager.appendChild(top);top.classList.add('cov');}
  else{pager.appendChild(curV);pager.appendChild(tgtV);}
  s.set=function(t){t=Math.max(0,Math.min(1,t));s.t=t;
    if(style==='cover'){top.style.transform='translateX('+(dir>0?-t*W_:-W_+t*W_)+'px)';}
    else{curV.style.transform='translateX('+(dir>0?-t*W_:t*W_)+'px)';tgtV.style.transform='translateX('+(dir>0?W_-t*W_:-W_+t*W_)+'px)';}};
  s.set(0); return s;
}
function beginTurn(dir){
  var target=dir>0?nextOf(curPage):prevOf(curPage); if(!target)return false;
  stageTarget=target; stageDir=dir;
  var cur=view(curPage.ch,curPage.page),tv=view(target.ch,target.page);
  if(S.turn==='curl'){var sc=dir>0?StageCurl(cur,tv):StageCurl(tv,cur);
    sc.t=0; var inner=sc.set; sc.setV=inner;
    sc.set=function(t){t=Math.max(0,Math.min(1,t));sc.t=t;inner(dir>0?1+t*(sc.end-1):sc.end-t*(sc.end-1));};
    stage=sc; stage.set(0);}
  else stage=StageFlat(S.turn,dir,cur,tv);
  return true;
}
function dragT(d){return Math.min(1,Math.abs(d)/W()*(S.turn==='curl'?1.1:1));}
function finishTurn(complete){
  var tgt=complete?stageTarget:curPage; stage=null; anim=false;
  showPage(tgt.ch,tgt.page);
}
function turn(dir){
  if(anim)return; setBars(false);
  var target=dir>0?nextOf(curPage):prevOf(curPage);
  if(!target){if(dir>0)showToast('已是最新一章');return;}
  if(reduced()){showPage(target.ch,target.page);return;}
  anim=true; beginTurn(dir);
  animate(0,1,(S.turn==='curl'?600:300)*K,function(t){stage.set(t);},function(){finishTurn(true);});
}
function settleTurn(complete){
  var from=stage.t,to=complete?1:0,span=Math.abs(to-from);
  var base=S.turn==='curl'?600:300, ms=complete?Math.max(100,base*span):Math.max(100,250*Math.max(span,.3));
  animate(from,to,ms*K,function(t){stage.set(t);},function(){finishTurn(complete);});
}

var nextfix=document.getElementById('nextfix');
/* 下一章鈕:書頁模式固定在畫面底部(箭頭向右);捲軸模式連續捲動,不出現。若要在捲軸模式也出現,箭頭改 ↓ */
function updateNextFix(){
  var on=S.mode==='paged'&&curPage&&curPage.ch<N-1&&curPage.page>=measure(curPage.ch).n-1;
  nextfix.hidden=!on; if(on)nextfix.querySelector('b').textContent=ct(CH[curPage.ch+1]);
}
nextfix.addEventListener('click',function(){turn(1);});

/* ---------- mode render / relayout ---------- */
function render(ch,p,opts){nextfix.hidden=true;if(S.mode==='paged')renderPaged(ch,p,opts);else renderScroll(ch,p,opts);}
function relayout(){cache={};var c=pos.ch,p=pos.p;if(S.mode==='paged'&&curPage)p=pos.p;render(c,p);}
function fade(fn){
  if(reduced()||!reader.animate){fn();return;}
  var a=reader.animate([{opacity:1},{opacity:0}],{duration:120*K,easing:'ease-out',fill:'forwards'});
  a.finished.then(function(){fn();var b=reader.animate([{opacity:0},{opacity:1}],{duration:160*K,easing:'ease-in'});b.finished.then(function(){a.cancel();});});
}
function jumpTo(ch,p,noBack){
  var prev={ch:pos.ch,p:pos.p}; setBars(false);
  fade(function(){render(ch,p||0,{skeleton:true,done:function(){
    if(!noBack&&(prev.ch!==ch||prev.p!==(p||0)))showToast('已跳轉','返回',function(){toast.classList.remove('on');jumpTo(prev.ch,prev.p,true);});}});});
}

/* ---------- bars / sheets ---------- */
var barsOn=false;
function setBars(on){barsOn=on;topbar.classList.toggle('on',on);botbar.classList.toggle('on',on);topbar.setAttribute('aria-hidden',String(!on));botbar.setAttribute('aria-hidden',String(!on));}
function openSheet(el){setBars(false);closeSheets();el.classList.add('on');el.setAttribute('aria-hidden','false');scrim.classList.add('on');}
function closeSheets(){[settings,tocSheet].forEach(function(e){e.classList.remove('on');e.setAttribute('aria-hidden','true');});scrim.classList.remove('on');}
scrim.addEventListener('click',closeSheets);
document.getElementById('setbtn').addEventListener('click',function(){applyVars();openSheet(settings);});
document.getElementById('setdone').addEventListener('click',function(){closeSheets();});
document.getElementById('backbtn').addEventListener('click',function(){
  var book='book.html#id='+encodeURIComponent(BID),ok=false;
  try{var u=new URL(document.referrer);ok=u.origin===location.origin&&/book\.html$/.test(u.pathname)&&u.searchParams.get('id')===BID;}catch(e){}
  if(ok&&history.length>1)history.back();else location.href=book;});
document.getElementById('tocbtn').addEventListener('click',function(){buildToc();openSheet(tocSheet);});
function buildToc(){
  var h='';
  if(bm)h+='<button class="btn toc" type="button" data-bm="1">書籤<small>'+esc(ct(CH[bm.ch]))+'</small></button>';
  for(var i=0;i<N;i++)h+='<button class="btn toc" type="button" data-i="'+i+'"'+(i===pos.ch?' aria-current="true"':'')+'>'+esc(ct(CH[i]))+(i===pos.ch?'<small>目前</small>':'')+'</button>';
  document.getElementById('toclist').innerHTML=h;
}
document.getElementById('toclist').addEventListener('click',function(e){
  var b=e.target.closest('.toc'); if(!b)return; closeSheets();
  if(b.dataset.bm)jumpTo(bm.ch,bm.p);else jumpTo(+b.dataset.i,0);
});
bmbtn.addEventListener('click',function(){
  if(bm&&bm.ch===pos.ch){bm=null;sv(KB,null);showToast('已移除書籤');}
  else{bm={ch:pos.ch,p:pos.p,t:Date.now()};sv(KB,bm);showToast('已加入書籤');}
  updateTitle();
});

/* ---------- 長亮 ---------- */
var wl=null, wlPending=false, wlWanted=0, wlAway=false, wlRetry=false;
var wlSeg=settings.querySelector('[data-key="awake"]');
var wlRow=wlSeg.parentNode, wlNote=document.getElementById('awnote');
var wlOn=wlSeg.querySelector('[data-v="on"]'), wlOff=wlSeg.querySelector('[data-v="off"]');
wlSeg.setAttribute('aria-describedby','awnote');wlNote.setAttribute('role','status');
var wlPolicy=document.permissionsPolicy||document.featurePolicy;
var wlOk=!!(window.isSecureContext&&navigator.wakeLock&&typeof navigator.wakeLock.request==='function'&&
  (!wlPolicy||!wlPolicy.features||wlPolicy.features().indexOf('screen-wake-lock')<0||wlPolicy.allowsFeature('screen-wake-lock')));
function wakeVisible(){return !wlAway&&document.visibilityState==='visible';}
function paintWake(){
  var active=!!(wl&&!wl.released);
  wlRow.hidden=!wlOk;
  wlOn.setAttribute('aria-pressed',String(active));
  wlOff.setAttribute('aria-pressed',String(!active));
  var text=wlOk?(active?'螢幕長亮使用中':wlRetry?'未能啟用長亮，可再按「開」重試。':S.awake==='on'&&wlPending?'正在啟用…':S.awake==='on'?'長亮已暫停，可再按「開」重試。':''):'';
  wlNote.textContent=text;wlNote.hidden=!text;
}
function releaseWake(){
  wlWanted++;
  var lock=wl;wl=null;
  if(lock&&!lock.released)lock.release().catch(function(){});
  paintWake();
}
async function applyWake(){
  if(!wlOk||S.awake!=='on'||!wakeVisible()||wlPending||(wl&&!wl.released)){paintWake();return;}
  var request=wlWanted;
  wlPending=true;wlRetry=false;paintWake();
  try{
    var lock=await navigator.wakeLock.request('screen');
    if(request!==wlWanted||S.awake!=='on'||!wakeVisible()){
      if(!lock.released)await lock.release();
    }else if(!lock.released){
      wl=lock;
      lock.addEventListener('release',function(){if(wl===lock){wl=null;paintWake();}},{once:true});
    }
  }catch(e){
    if(request===wlWanted&&wakeVisible()&&S.awake==='on')wlRetry=true;
  }finally{
    wlPending=false;paintWake();
    if(request!==wlWanted&&S.awake==='on'&&wakeVisible())applyWake();
  }
}
document.addEventListener('visibilitychange',function(){if(wakeVisible())applyWake();else releaseWake();});
window.addEventListener('pagehide',function(){wlAway=true;releaseWake();});
window.addEventListener('pageshow',function(e){wlAway=false;if(e.persisted)applyWake();});
/* ---------- 自動捲動 ---------- */
var autoOn=false, autoPaused=false, autoRaf=0, autoLast=0, autoAcc=0;
var autop=document.getElementById('autop'), apause=document.getElementById('apause');
function setSpeed(n){S.asp=Math.max(1,Math.min(10,n));saveS();applyVars();}
function autoStart(){
  if(S.mode!=='scroll'||!scrollEl){showToast('自動捲動僅適用於捲軸頁面');return;}
  setBars(false);closeSheets();autoOn=true;autoPaused=false;userScrolled=true;autoAcc=0;autoLast=0;
  autop.hidden=false;autop.classList.add('on');apause.textContent='暫停';cancelAnimationFrame(autoRaf);autoRaf=requestAnimationFrame(autoTick);
}
function autoStop(msg){autoOn=false;autoPaused=false;cancelAnimationFrame(autoRaf);autop.hidden=true;autop.classList.remove('on');if(msg)showToast(msg);}
function autoPause(){if(!autoOn||autoPaused)return;autoPaused=true;apause.textContent='繼續';}
function autoResume(){if(!autoOn||!autoPaused)return;autoPaused=false;autoLast=0;apause.textContent='暫停';cancelAnimationFrame(autoRaf);autoRaf=requestAnimationFrame(autoTick);}
function autoTick(t){
  if(!autoOn||autoPaused)return;
  if(!scrollEl){autoStop();return;}
  if(autoLast){autoAcc+=S.asp*6*Math.min(t-autoLast,100)/1000;var d=Math.floor(autoAcc);if(d>0){autoAcc-=d;scrollEl.scrollTop+=d;}}
  autoLast=t;
  var atEnd=scrollEl.scrollTop+scrollEl.clientHeight>=scrollEl.scrollHeight-2;
  if(atEnd&&loaded[loaded.length-1]>=N-1&&!loadingNext){autoStop('已到最後一章');return;}
  autoRaf=requestAnimationFrame(autoTick);
}
apause.addEventListener('click',function(){if(autoPaused)autoResume();else autoPause();});
document.getElementById('astop').addEventListener('click',function(){autoStop('已停止自動捲動');});
document.getElementById('aslow').addEventListener('click',function(){setSpeed(S.asp-1);});
document.getElementById('afast').addEventListener('click',function(){setSpeed(S.asp+1);});
document.getElementById('autobtn').addEventListener('click',autoStart);
reader.addEventListener('touchstart',autoPause,{passive:true});
reader.addEventListener('wheel',autoPause,{passive:true});
/* ---------- settings controls ---------- */
settings.addEventListener('click',function(e){
  var b=e.target.closest('.opt'); if(!b)return;
  var seg=b.parentNode;
  if(b.id==='fsdn'||b.id==='fsup'){var n=S.fs+(b.id==='fsup'?1:-1);if(n<14||n>28)return;S.fs=n;saveS();applyVars();relayout();return;}
  if(b.id==='aspdn'||b.id==='aspup'){setSpeed(S.asp+(b.id==='aspup'?1:-1));return;}
  var k=seg.dataset.key,v=b.dataset.v;
  if(k==='awake'){
    if(!wlOk)return;
    S.awake=v;saveS();wlRetry=false;
    if(v==='off')releaseWake();else applyWake();
    return;
  }
  if(!k||S[k]===v)return;
  if(k==='theme'){setTheme(v,b);return;}
  S[k]=v;saveS();applyVars();
  if(k==='mode'){autoStop();render(pos.ch,pos.p);}else if(k!=='turn')relayout();
});
applyWake();
var nightbtn=document.getElementById('nightbtn');nightbtn.addEventListener('click',function(){
  var to=S.theme==='dark'?(S.lastLight||'paper'):'dark'; setTheme(to,this);
});
function commitTheme(v){if(S.theme!=='dark')S.lastLight=S.theme;S.theme=v;saveS();applyVars();}
var themeBusy=false;
function setTheme(v,origin){
  if(v===S.theme||themeBusy)return;
  if(reduced()||!origin||!document.body.animate){commitTheme(v);return;}
  themeBusy=true;
  try{
    var r=origin.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    var R=Math.max(Math.hypot(cx,cy),Math.hypot(innerWidth-cx,cy),Math.hypot(cx,innerHeight-cy),Math.hypot(innerWidth-cx,innerHeight-cy));
    var ov=document.createElement('div'),inn=document.createElement('div'),cl=app.cloneNode(true);
    ov.className='reveal';inn.className='reveal-in';cl.dataset.theme=v;cl.setAttribute('inert','');
    inn.appendChild(cl);ov.appendChild(inn);document.body.appendChild(ov);
    var cs=cl.querySelector('#scroll');if(cs&&scrollEl)cs.scrollTop=scrollEl.scrollTop;
    var a=ov.animate([{clipPath:'circle(0px at '+cx+'px '+cy+'px)'},{clipPath:'circle('+R+'px at '+cx+'px '+cy+'px)'}],{duration:400*K,easing:'ease-out',fill:'forwards'});
    a.finished.then(function(){commitTheme(v);ov.remove();themeBusy=false;},function(){ov.remove();themeBusy=false;showToast('切換失敗,請再試一次');});
  }catch(err){themeBusy=false;showToast('切換失敗,請再試一次');}
}

/* ---------- taps & drags ---------- */
var down=null;
reader.addEventListener('pointerdown',function(e){
  if(e.target.closest('button'))return;
  down={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false,dir:0,t0:e.timeStamp};
});
reader.addEventListener('pointermove',function(e){
  if(!down||S.mode!=='paged'||anim&&!down.drag)return;
  var dx=e.clientX-down.x,dy=e.clientY-down.y;
  if(!down.drag){
    if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2){
      var dir=dx<0?1:-1; if(anim)return; setBars(false);
      if(!beginTurn(dir)){down=null;return;}
      anim=true; down.drag=true; down.dir=dir; down.x0=down.x; down.px=e.clientX; down.pt=e.timeStamp; try{reader.setPointerCapture(e.pointerId);}catch(_){}
    } else return;
  }
  var d=e.clientX-down.x0; down.lx=down.px;down.lt=down.pt;down.px=e.clientX;down.pt=e.timeStamp;
  stage.set(((down.dir>0&&d<0)||(down.dir<0&&d>0))?dragT(d):0);
});
function endPtr(e,cancel){
  if(!down)return; var d=down; down=null;
  if(d.drag){var mv=e.clientX-d.x0,sg=d.dir>0?-mv:mv;
    var dt=Math.max(1,e.timeStamp-d.t0),vel=sg/dt;
    var ok=!cancel&&((sg>=40)||(sg>=12&&dt<=300&&vel>0.2));settleTurn(ok);return;}
  if(cancel)return;
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>10)return;
  tap(e);
}
reader.addEventListener('pointerup',function(e){endPtr(e,false);});
reader.addEventListener('pointercancel',function(e){endPtr(e,true);});
function tap(e){
  if(anim||autoOn)return;
  if(settings.classList.contains('on')||tocSheet.classList.contains('on'))return;
  var r=reader.getBoundingClientRect(),f=(e.clientX-r.left)/r.width;
  if(S.mode==='paged'){
    if(barsOn&&f>=.3&&f<=.7){setBars(false);return;}
    if(f<.3){turn(-1);return;} if(f>.7){turn(1);return;}
    setBars(!barsOn);
  }else{
    if(f>=.3&&f<=.7)setBars(!barsOn); else if(barsOn)setBars(false);
  }
}

/* ---------- boot ---------- */
var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(!themeBusy&&!anim)relayout();},150);});
applyVars();
render(pos.ch,pos.p,{skeleton:true,mark:hadPos,done:function(){if(hadPos&&(pos.ch>0||pos.p>0))showToast('已回到上次閱讀位置');}});
window.__rd={get S(){return S;},get pos(){return pos;},get bm(){return bm;}};
})();

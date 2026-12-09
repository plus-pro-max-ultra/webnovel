(function(){
'use strict';
var NV=window.NOVEL, CH=NV.chapters, N=CH.length;
var qs=new URLSearchParams(location.search);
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
function ld(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d;}catch(e){return d;}}
function sv(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var S=Object.assign({theme:'paper',mode:'scroll',fs:17,gap:'mid',font:'sans',script:'trad',lastLight:'paper'},ld('rd.settings',{}));
var hadPos=!!ld('rd.pos',null);
var pos=ld('rd.pos',{ch:0,p:0}); if(!(pos.ch>=0&&pos.ch<N)) pos={ch:0,p:0};
var bm=ld('rd.bm',null);
function saveS(){sv('rd.settings',S);} function savePos(){sv('rd.pos',pos);}

/* ---------- text ---------- */
var MAP={}; (function(){var p=window.S2T_PAIRS;for(var i=0;i<p.length;i+=2)MAP[p[i]]=p[i+1];MAP['「']='“';MAP['」']='”';})();
function T(s){if(S.script!=='simp')return s;var o='';for(var i=0;i<s.length;i++){var c=s[i];o+=MAP[c]||c;}return o;}
function chHTML(i){
  var c=CH[i],h='<section class="chapter" data-ch="'+i+'"><h2>'+T(c.title)+'</h2>';
  for(var k=0;k<c.paras.length;k++)h+='<p data-p="'+k+'">'+T(c.paras[k])+'</p>';
  h+='</section>';
  if(i<N-1)h+='<button class="btn next" type="button" data-next="'+i+'"><small>下一章</small><b>'+T(CH[i+1].title)+'</b><i>↓</i></button>';
  else h+='<div class="end">已是最新一章</div>';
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
  app.style.setProperty('--fs',S.fs+'px'); app.style.setProperty('--gap',gapPx().toFixed(2)+'px');
  app.dataset.font=S.font; app.dataset.theme=S.theme; document.documentElement.dataset.theme=S.theme;
  document.getElementById('fsval').textContent=S.fs;
  var segs=document.querySelectorAll('.seg[data-key]');
  for(var i=0;i<segs.length;i++){var k=segs[i].dataset.key,bs=segs[i].querySelectorAll('.opt');
    for(var j=0;j<bs.length;j++)bs[j].setAttribute('aria-pressed',String(bs[j].dataset.v===String(S[k])));}
}

/* ---------- loading ---------- */
function loadChapter(i){return new Promise(function(res,rej){setTimeout(function(){
  if(failOnce[i]){failOnce[i]=false;rej(new Error('fail'));}else res(CH[i]);},450*K);});}

/* ---------- scroll mode ---------- */
var userScrolled=false, scrollEl=null, loaded=[], loadingNext=false, pager=null;
function curCh(){return pos.ch;}
function updateTitle(){ctitle.textContent=T(CH[pos.ch].title);bmbtn.textContent=(bm&&bm.ch===pos.ch)?'已加書籤':'加入書籤';}
function setPos(ch,p){pos={ch:ch,p:p};savePos();updateTitle();}

function renderScroll(ch,p,opts){
  opts=opts||{}; pager=null; reader.innerHTML='<div id="scroll"></div>'; scrollEl=reader.firstChild; loaded=[]; loadingNext=false;
  function fill(){
    scrollEl.innerHTML=chHTML(ch); loaded=[ch];
    var el=scrollEl.querySelector('p[data-p="'+p+'"]');
    function goal(){return Math.max(0,el.getBoundingClientRect().top-scrollEl.getBoundingClientRect().top+scrollEl.scrollTop-52);}
    if(p>0&&el){
      // 章末段落需要後面有內容才捲得到位:先接上後續章節(本機資料)
      while(loaded[loaded.length-1]<N-1&&goal()>scrollEl.scrollHeight-scrollEl.clientHeight){
        var n=loaded[loaded.length-1]+1; scrollEl.insertAdjacentHTML('beforeend',chHTML(n)); loaded.push(n);
        var old=scrollEl.querySelector('.next[data-next="'+(n-1)+'"]'); if(old&&old.nextSibling!==null&&old.parentNode===scrollEl&&0)old.remove();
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
}
function renderPaged(ch,p,opts){
  opts=opts||{}; pager=null; ensurePager();
  var idx=measure(ch).pp[p]||0;
  if(opts.skeleton){showPage(ch,0,true);setPos(ch,p);loadChapter(ch).then(function(){showPage(ch,idx,false,true);if(opts.done)opts.done();},function(){var c=pager.querySelector('.cols');c.innerHTML=failHTML();c.style.transform='none';bindRetry(c,function(){renderPaged(ch,p,opts);});});}
  else{showPage(ch,idx,false,true);if(opts.done)opts.done();}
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
function Stage(topV,underV){
  pager.innerHTML=''; var s={top:topV,under:underV,shade:document.createElement('div'),flap:document.createElement('div')};
  s.shade.className='shade'; s.flap.className='flap'; s.flap.innerHTML='<div></div>';
  pager.appendChild(underV);pager.appendChild(s.shade);pager.appendChild(topV);pager.appendChild(s.flap);
  s.end=2.8*W(); s.s=1;
  s.set=function(v){
    var w=W(),h=H(); v=Math.max(1,Math.min(s.end,v)); s.s=v;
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
function beginTurn(dir){
  var target=dir>0?nextOf(curPage):prevOf(curPage); if(!target)return false;
  stageTarget=target; stageDir=dir;
  var cur=view(curPage.ch,curPage.page),tv=view(target.ch,target.page);
  stage=dir>0?Stage(cur,tv):Stage(tv,cur); stage.set(dir>0?1:stage.end); return true;
}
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
  var from=dir>0?1:stage.end,to=dir>0?stage.end:1;
  animate(from,to,600*K,function(v){stage.set(v);},function(){finishTurn(true);});
}
function settleTurn(complete){
  var dir=stageDir,end=stage.end,from=stage.s,to;
  if(dir>0)to=complete?end:1;else to=complete?1:end;
  var ms=complete?Math.max(120,600*Math.abs(to-from)/(end-1))*K:250*K;
  animate(from,to,ms,function(v){stage.set(v);},function(){finishTurn(complete);});
}

/* ---------- mode render / relayout ---------- */
function render(ch,p,opts){if(S.mode==='paged')renderPaged(ch,p,opts);else renderScroll(ch,p,opts);}
function relayout(){cache={};var c=pos.ch,p=pos.p;if(S.mode==='paged'&&curPage)p=pos.p;render(c,p);}
function fade(fn){
  if(reduced()||!reader.animate){fn();return;}
  var a=reader.animate([{opacity:1},{opacity:0}],{duration:120*K,easing:'ease-out',fill:'forwards'});
  a.finished.then(function(){fn();var b=reader.animate([{opacity:0},{opacity:1}],{duration:160*K,easing:'ease-in'});b.finished.then(function(){a.cancel();});});
}
function jumpTo(ch,p){setBars(false);fade(function(){render(ch,p||0,{skeleton:true});if(scrollEl)scrollEl.scrollTop=0;});}

/* ---------- bars / sheets ---------- */
var barsOn=false;
function setBars(on){barsOn=on;topbar.classList.toggle('on',on);botbar.classList.toggle('on',on);topbar.setAttribute('aria-hidden',String(!on));botbar.setAttribute('aria-hidden',String(!on));}
function openSheet(el){setBars(false);closeSheets();el.classList.add('on');el.setAttribute('aria-hidden','false');scrim.classList.add('on');}
function closeSheets(){[settings,tocSheet].forEach(function(e){e.classList.remove('on');e.setAttribute('aria-hidden','true');});scrim.classList.remove('on');}
scrim.addEventListener('click',closeSheets);
document.getElementById('setbtn').addEventListener('click',function(){applyVars();openSheet(settings);});
document.getElementById('tocbtn').addEventListener('click',function(){buildToc();openSheet(tocSheet);});
function buildToc(){
  var h='';
  if(bm)h+='<button class="btn toc" type="button" data-bm="1">書籤<small>'+T(CH[bm.ch].title)+'</small></button>';
  for(var i=0;i<N;i++)h+='<button class="btn toc" type="button" data-i="'+i+'"'+(i===pos.ch?' aria-current="true"':'')+'>'+T(CH[i].title)+(i===pos.ch?'<small>目前</small>':'')+'</button>';
  document.getElementById('toclist').innerHTML=h;
}
document.getElementById('toclist').addEventListener('click',function(e){
  var b=e.target.closest('.toc'); if(!b)return; closeSheets();
  if(b.dataset.bm)jumpTo(bm.ch,bm.p);else jumpTo(+b.dataset.i,0);
});
bmbtn.addEventListener('click',function(){
  if(bm&&bm.ch===pos.ch){bm=null;sv('rd.bm',null);showToast('已移除書籤');}
  else{bm={ch:pos.ch,p:pos.p};sv('rd.bm',bm);showToast('已加入書籤');}
  updateTitle();
});

/* ---------- settings controls ---------- */
settings.addEventListener('click',function(e){
  var b=e.target.closest('.opt'); if(!b)return;
  var seg=b.parentNode;
  if(b.id==='fsdn'||b.id==='fsup'){var n=S.fs+(b.id==='fsup'?1:-1);if(n<14||n>28)return;S.fs=n;saveS();applyVars();relayout();return;}
  var k=seg.dataset.key,v=b.dataset.v; if(!k||S[k]===v)return;
  if(k==='theme'){setTheme(v,b);return;}
  S[k]=v;saveS();applyVars();
  if(k==='mode'){render(pos.ch,pos.p);}else relayout();
});
document.getElementById('nightbtn').addEventListener('click',function(){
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
  down={x:e.clientX,y:e.clientY,id:e.pointerId,drag:false,dir:0};
});
reader.addEventListener('pointermove',function(e){
  if(!down||S.mode!=='paged'||anim&&!down.drag)return;
  var dx=e.clientX-down.x,dy=e.clientY-down.y;
  if(!down.drag){
    if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2){
      var dir=dx<0?1:-1; if(anim)return; setBars(false);
      if(!beginTurn(dir)){down=null;return;}
      anim=true; down.drag=true; down.dir=dir; down.x0=e.clientX; try{reader.setPointerCapture(e.pointerId);}catch(_){}
    } else return;
  }
  var d=e.clientX-down.x0; stage.set(down.dir>0?1+2*(-d):stage.end-2*d);
});
function endPtr(e,cancel){
  if(!down)return; var d=down; down=null;
  if(d.drag){var mv=e.clientX-d.x0,ok=!cancel&&(d.dir>0?-mv>W()/2:mv>W()/2);settleTurn(ok);return;}
  if(cancel)return;
  if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>10)return;
  tap(e);
}
reader.addEventListener('pointerup',function(e){endPtr(e,false);});
reader.addEventListener('pointercancel',function(e){endPtr(e,true);});
function tap(e){
  if(anim)return;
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
reader.addEventListener('click',function(e){
  var b=e.target.closest('.next'); if(!b)return;
  var i=+b.dataset.next+1; if(S.mode==='paged')turn(1);else jumpTo(i,0);
});

/* ---------- boot ---------- */
var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){if(!themeBusy&&!anim)relayout();},150);});
applyVars();
render(pos.ch,pos.p,{skeleton:true,done:function(){if(hadPos&&(pos.ch>0||pos.p>0))showToast('已回到上次閱讀位置');}});
window.__rd={get S(){return S;},get pos(){return pos;},get bm(){return bm;}};
})();

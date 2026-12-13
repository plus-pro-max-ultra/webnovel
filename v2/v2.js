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
var S=cleanS(ld('rdv2.settings',ld('rdv2.seed','')?DEF:ld('rd.settings',DEF)));
function saveS(){sv('rdv2.settings',S);}
function applyTheme(){document.documentElement.dataset.theme=S.theme;var tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content={paper:'#FAF7F0',cream:'#F1E6CC',dark:'#1B1B1B'}[S.theme]||'#FAF7F0';document.documentElement.dataset.font=S.font;
  var w=document.getElementById('wrap');if(w)w.style.setProperty('--font',S.font==='serif'?'"Songti TC","Noto Serif TC","Source Han Serif TC","Noto Serif CJK TC","PMingLiU",serif':'');}
var VTAGS={yuhou:['日常','因緣邂逅','破鏡重圓','治癒'],shanhai:['東方玄幻','群像','成長','正劇'],changye:['懸疑推理','正劇','靈異神怪'],yantian:['年代文','種田文','正劇'],xingqiao:['星際','未來架空','群像','正劇'],shitang:['美食','日常','治癒','市井生活']};
function btags(b){return VTAGS[b.id]||b.tags;}
function shelf(){return arr(ld('rdv2.shelf',[])).filter(function(id){return typeof id==='string'&&!!by(id);});}
function pos(id){var v=ld('rdv2.pos.'+id,null);return okPos(id,v)?v:null;}
function bm(id){var v=ld('rdv2.bm.'+id,null);return okPos(id,v)?v:null;}
function hist(){return arr(ld('rdv2.hist',[])).filter(function(h){return h&&typeof h==='object'&&typeof h.id==='string'&&okPos(h.id,h)&&typeof h.t==='number'&&isFinite(h.t);});}
function shelfState(){return validLibrary(ld('rdv2.library',null))||{books:[...new Set(shelf())],groups:[]};}
function validLibrary(o){
  if(!o||!Array.isArray(o.books)||!Array.isArray(o.groups)||o.groups.length>200||o.books.some(id=>typeof id!=='string'))return null;
  var books=[...new Set(o.books.filter(by))],keys=new Set();
  for(var g of o.groups){
    if(!g||typeof g.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(g.id)||keys.has(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name.length>24||!Array.isArray(g.books)||g.books.some(id=>typeof id!=='string'))return null;
    keys.add(g.id);
  }
  return {books:books,groups:o.groups.map(g=>({id:g.id,name:g.name.trim(),books:[...new Set(g.books.filter(id=>books.includes(id)))]}))};
}
function saveLibrary(lib){try{localStorage.setItem('rdv2.library',JSON.stringify(lib));return true;}catch(e){return false;}}
function stamp(t){return new Intl.DateTimeFormat('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(t);}
function qs(k){return new URLSearchParams(location.search).get(k);}
function bookURL(id){return 'book.html?id='+encodeURIComponent(id);}
function readerURL(id,ch,p){return '../reader.html?book='+encodeURIComponent(id)+'&ch='+ch+(p!=null?'&p='+p:'');}
function empty(msg){return '<p class="quiet">'+esc(msg)+'</p>';}
var ICON={search:'<circle cx="9" cy="9" r="5.5"/><path d="M13 13l4 4"/>',shelf:'<path d="M4 3h5v14H4zM11 5h5v12h-5z"/>',sea:'<circle cx="10" cy="10" r="7"/><path d="M12.6 7.4 11 11l-3.6 1.6L9 9z" fill="currentColor" stroke="none"/>',me:'<circle cx="10" cy="7" r="3.2"/><path d="M4.5 17c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/>',chev:'<path d="M7 5l5 5-5 5"/>',back:'<path d="M12 4l-6 6 6 6"/>',plus:'<path d="M4 10h12M10 4v12"/>',close:'<path d="M5 5l10 10M15 5L5 15"/>',gear:'<circle cx="10" cy="10" r="2.45"/><path d="M8.5 2.6h3l.55 2.1 1 .58 2.1-.55 1.5 2.6-1.53 1.55v1.25l1.53 1.55-1.5 2.6-2.1-.55-1 .58-.55 2.1h-3l-.55-2.1-1-.58-2.1.55-1.5-2.6 1.53-1.55V8.88L3.35 7.33l1.5-2.6 2.1.55 1-.58z"/>'};
function svg(n){return '<svg viewBox="0 0 20 20" aria-hidden="true">'+ICON[n]+'</svg>';}
var TABS=[['shelf','index.html','書架'],['sea','sea.html','書海'],['me','me.html','書友']];
function shell(name){
  var ref=new URL(document.referrer||location.href),root=new URL('./',location.href),isLocal=ref.origin===root.origin;
  var fromShelf=isLocal&&(ref.pathname===root.pathname||ref.pathname===root.pathname+'index.html');
  var fromSea=isLocal&&ref.pathname===root.pathname+'sea.html';
  var key=name==='book'?(fromShelf?'shelf':'sea'):name;if(name==='book')document.title=(by(qs('id'))?.title||'書籍')+'｜小說站';
  var b=by(qs('id')), title=name==='book'?(b?b.title:'書籍'):TABS.find(t=>t[0]===name)[2];
  var bn=ld('rdv2.banner','')?'':'<div class="vban"><span>預覽版 · 書架與紀錄只在這裡變更</span><button class="btn vb-x" type="button" aria-label="關閉預覽說明">'+svg('close')+'</button></div>';
  document.getElementById('wrap').innerHTML=bn+'<header class="hd">'+(name==='book'?'<a class="btn ib back" href="'+(key==='shelf'?'index.html':fromSea?'sea.html'+esc(ref.search):'sea.html')+'" aria-label="返回'+(key==='shelf'?'書架':'書海')+'">'+svg('back')+'</a>':'')+'<h1>'+esc(title)+'</h1><button class="btn ib" id="gear" type="button" aria-label="設定" aria-haspopup="dialog">'+svg('gear')+'</button></header><main id="main"></main><nav class="tabbar" aria-label="主選單">'+TABS.map(t=>'<a href="'+t[1]+'"'+(t[0]===key?' aria-current="'+(t[0]===name?'page':'location')+'"':'')+'>'+svg(t[0])+t[2]+'</a>').join('')+'</nav>';
  var x=document.querySelector('.vb-x');if(x)x.onclick=()=>{sv('rdv2.banner','1');x.parentNode.remove();};
  document.getElementById('gear').onclick=settings;
  var back=document.querySelector('.hd .back');if(back&&(fromShelf||fromSea)&&history.length>1)back.onclick=e=>{e.preventDefault();history.back();};
  return document.getElementById('main');
}
function tileFace(b){
  var u=typeof b.cover==='string'&&/^(https:\/\/|\.\.?\/|[a-z\d][a-z\d/_-]*\.)/i.test(b.cover)?b.cover:'';
  return '<span class="tileface">'+(u?'<img src="'+esc(u)+'" alt="" loading="lazy">':'')+'<span'+(u?' hidden':'')+'>'+esc(b.title)+'</span></span>';
}
function tile(b){return '<a class="tile" href="'+bookURL(b.id)+'" aria-label="'+esc(b.title)+'">'+tileFace(b)+'</a>';}
function repairCovers(m){m.querySelectorAll('.tileface img,.bookart img').forEach(img=>{var fail=()=>{img.nextElementSibling.hidden=false;img.remove();};if(img.complete&&!img.naturalWidth)fail();else img.addEventListener('error',fail,{once:true});});}
function viewport(d){
  var v=window.visualViewport;if(!v)return ()=>{};
  function fit(){d.style.setProperty('--vvh',v.height+'px');d.style.setProperty('--vvy',v.offsetTop+'px');d.style.setProperty('--vh',window.innerHeight+'px');}
  fit();v.addEventListener('resize',fit);v.addEventListener('scroll',fit);window.addEventListener('resize',fit);
  return ()=>{v.removeEventListener('resize',fit);v.removeEventListener('scroll',fit);window.removeEventListener('resize',fit);};
}
function panel(title,html,opts){
  opts=opts||{};
  var prev=document.activeElement,d=document.createElement('dialog');
  d.className='sheet'+(opts.search?' search-sheet':'');d.setAttribute('aria-labelledby','sheet-title');
  d.innerHTML='<div class="sheethead"><h2 id="sheet-title">'+esc(title)+'</h2><button type="button" class="btn icon close" aria-label="關閉">'+svg('close')+'</button></div>'+html;
  document.body.appendChild(d);var unfit=viewport(d);d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target!==d)return;var r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();});
  d.addEventListener('close',()=>{unfit();d.remove();document.documentElement.classList.remove('modal-open');if(prev&&prev.isConnected)prev.focus({preventScroll:true});else document.getElementById('gear')?.focus({preventScroll:true});if(opts.onclose)opts.onclose();});
  if(opts.search){var start;d.querySelector('.sheethead').addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!e.target.closest('button')){start=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);}});d.querySelector('.sheethead').addEventListener('pointerup',e=>{if(start!=null&&e.clientY-start>44)d.close();start=null;});d.querySelector('.sheethead').addEventListener('pointercancel',()=>{start=null;});}
  document.documentElement.classList.add('modal-open');d.showModal();return d;
}
function issue(d,msg){d.querySelector('.formissue').textContent=msg;}
function choices(list,checked,label){return '<fieldset class="checks"><legend>'+esc(label)+'</legend>'+list.map(b=>'<label class="check"><span>'+esc(b.title)+'</span><input type="checkbox" value="'+esc(b.id)+'"'+(checked.includes(b.id)?' checked':'')+'></label>').join('')+'</fieldset>';}
function editShelf(g,onchange,initialBook){
  var creating=!g,lib=shelfState();
  if(creating&&lib.groups.length>=200)return panel('新增書架','<div class="sheetbody">'+empty('已達 200 個書架上限')+'</div>');
  var d=panel(creating?'新增書架':'編輯書架','<form class="sheetform"><div class="sheetbody"><label class="field">書架名稱<input name="name" placeholder="輸入書架名稱" maxlength="24" value="'+esc(creating?'':g.name)+'" required></label>'+choices(BOOKS,creating?(initialBook?[initialBook]:[]):g.books,'選書（可複選）')+(creating?'':'<button class="lk" id="removeShelf" type="button">刪除這個書架</button>')+'<p class="formissue" role="alert"></p></div><div class="sheetfoot"><button class="btn primary" type="submit">'+(creating?'建立書架':'儲存')+'</button></div></form>');
  d.querySelector('form').onsubmit=e=>{e.preventDefault();var current=shelfState(),name=e.target.elements.name.value.trim(),books=[...e.target.querySelectorAll(':checked')].map(x=>x.value);
    if(!name)return issue(d,'請輸入書架名稱');
    if(current.groups.some(s=>s.name===name&&(creating||s.id!==g.id)))return issue(d,'已有同名書架');
    if(!creating&&!current.groups.some(x=>x.id===g.id))return issue(d,'這個書架已不存在，請關閉後重試');
    if(!creating)current.groups=current.groups.map(x=>x.id===g.id?{id:x.id,name,books}:x);
    else current.groups.push({id:crypto.randomUUID(),name,books});
    current.books=[...new Set(current.books.concat(books))];
    if(!saveLibrary(current))return issue(d,'無法儲存，請檢查瀏覽器的儲存設定');
    d.close();onchange();
  };
  if(!creating)d.querySelector('#removeShelf').onclick=e=>{
    if(!e.currentTarget.dataset.confirm){e.currentTarget.dataset.confirm='yes';e.currentTarget.textContent='再按一次刪除（保留書籍）';return;}
    var current=shelfState();current.groups=current.groups.filter(s=>s.id!==g.id);
    if(!saveLibrary(current))return issue(d,'無法儲存，請檢查瀏覽器的儲存設定');d.close();onchange();
  };
}
function addBooks(onchange){
  var lib=shelfState();
  var d=panel('加入書籍','<form class="sheetform"><div class="sheetbody">'+choices(BOOKS,lib.books,'我的藏書')+'<p class="quiet">取消勾選會將書從藏書及所屬書架移除，不會刪除閱讀紀錄。</p><p class="formissue" role="alert"></p></div><div class="sheetfoot"><button class="btn primary" type="submit">儲存</button></div></form>');
  d.querySelector('form').onsubmit=e=>{e.preventDefault();var current=shelfState(),pick=[...e.target.querySelectorAll(':checked')].map(x=>x.value);current.books=current.books.filter(id=>pick.includes(id)).concat(pick.filter(id=>!current.books.includes(id)));current.groups.forEach(x=>{x.books=x.books.filter(id=>pick.includes(id));});if(!saveLibrary(current))return issue(d,'無法儲存，請檢查瀏覽器的儲存設定');d.close();onchange();};
}
function membership(b,onchange){
  var lib=shelfState();
  var d=panel('放入書架','<form class="sheetform"><div class="sheetbody"><p class="bookpick">'+esc(b.title)+'</p>'+(lib.groups.length?choices(lib.groups.map(g=>({title:g.name,id:g.id})),lib.groups.filter(g=>g.books.includes(b.id)).map(g=>g.id),'書架（可複選）'):empty('還沒有自訂書架，可先加入藏書。'))+'<button class="lk" type="button" id="newFromBook">'+svg('plus')+' 新增書架</button><p class="formissue" role="alert"></p></div><div class="sheetfoot"><button class="btn primary" type="submit">'+(lib.groups.length?'儲存':'加入藏書')+'</button></div></form>',{onclose:()=>{if(d.newShelf)editShelf(null,onchange,b.id);}});
  d.querySelector('#newFromBook').onclick=()=>{d.newShelf=true;d.close();};
  d.querySelector('form').onsubmit=e=>{e.preventDefault();var current=shelfState(),pick=[...e.target.querySelectorAll(':checked')].map(x=>x.value);current.books=[...new Set(current.books.concat(b.id))];current.groups.forEach(g=>{g.books=g.books.filter(id=>id!==b.id);if(pick.includes(g.id))g.books.push(b.id);});if(!saveLibrary(current))return issue(d,'無法儲存，請檢查瀏覽器的儲存設定');d.close();onchange();};
}
var P={};
P.shelf=function(m){
  if(qs('t')==='hist'||qs('t')==='bm'){location.replace('me.html?t='+qs('t'));return;}
  function draw(){
    var lib=shelfState();
    function gallery(label,ids,btn,all){return '<section class="collection"><div class="collection-head"><h2>'+esc(label)+' <small>'+ids.length+' 本</small></h2>'+btn+'</div>'+(ids.length?'<div class="gallery" tabindex="0" aria-label="'+esc(label)+'，可左右滑動">'+ids.map(id=>tile(by(id))).join('')+'</div>':empty(all?'從書海選一本書，或從這裡加入。':'還沒有書'))+'</section>';}
    m.innerHTML='<div class="topline"><h2>我的書架</h2><button class="btn action" type="button" id="newShelf">'+svg('plus')+' 新增書架</button></div>'+lib.groups.map(g=>gallery(g.name,g.books,'<button class="btn lk" data-edit="'+esc(g.id)+'" type="button" aria-label="編輯書架 '+esc(g.name)+'">編輯</button>')).join('')+gallery('全部藏書',lib.books,'<button class="btn lk" type="button" id="addBooks">'+(lib.books.length?'選書':'加入書籍')+'</button>',true)+(!lib.books.length?'<a class="linkline" href="sea.html">去書海逛逛 '+svg('chev')+'</a>':'');
    m.querySelector('#newShelf').onclick=()=>editShelf(null,draw);m.querySelector('#addBooks').onclick=()=>addBooks(draw);
    m.querySelectorAll('[data-edit]').forEach(el=>el.onclick=()=>editShelf(shelfState().groups.find(g=>g.id===el.dataset.edit),draw));
    repairCovers(m);
  } draw();
};
function highlight(p,q){var i=p.toLowerCase().indexOf(q.toLowerCase());return i<0?esc(p):esc(p.slice(0,i))+'<mark>'+esc(p.slice(i,i+q.length))+'</mark>'+esc(p.slice(i+q.length));}
function searchSheet(initial){
  var d=panel('搜尋','<form class="finder" role="search">'+svg('search')+'<input type="search" name="q" aria-label="書名、作者、標籤或內文" placeholder="書名、作者、標籤或內文" enterkeyhint="search" maxlength="80" autocomplete="off" autofocus><button type="submit" class="btn lk">搜尋</button></form><div class="sheetbody findbody"><p role="status" class="visually-hidden"></p><div id="found"></div></div>',{search:true});
  var form=d.querySelector('form'),input=form.elements.q,body=d.querySelector('.findbody'),out=d.querySelector('#found'),status=d.querySelector('[role=status]');
  function qh(){return [...new Set(arr(ld('rdv2.q',[])).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.slice(0,80)))].slice(0,12);}
  function remember(q){sv('rdv2.q',[q,...qh().filter(x=>x!==q)].slice(0,12));}
  function draw(){
    var q=input.value.trim(),l=q.toLowerCase();body.scrollTop=0;
    if(!q){
      var recent=qh(),tags=[...new Set(BOOKS.flatMap(btags))].slice(0,8);
      out.innerHTML=(recent.length?'<div class="search-title"><h3>最近搜尋</h3><button type="button" class="btn lk" id="clearQ">清除</button></div><div class="query-chips">'+recent.map(x=>'<button type="button" class="btn qchip" data-q="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>':'')+'<h3>試試這些標籤</h3><div class="query-chips">'+tags.map(t=>'<button type="button" class="btn qchip" data-q="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div>';
      status.textContent='';var clear=out.querySelector('#clearQ');if(clear)clear.onclick=()=>{rm('rdv2.q');input.focus();draw();};return;
    }
    var bl=BOOKS.filter(b=>[b.title,b.author,b.cat,...btags(b)].some(x=>x.toLowerCase().includes(l))), tx=[];
    BOOKS.forEach(b=>b.chapters.forEach((c,ci)=>c.paras.forEach((p,pi)=>{var i=p.toLowerCase().indexOf(l);if(i>=0)tx.push({b,c,ci,pi,p,i});})));
    if(!bl.length&&!tx.length){out.innerHTML=empty('找不到「'+q+'」，試試其他關鍵字。');status.textContent='沒有結果';return;}
    status.textContent=bl.length+' 本書、'+tx.length+' 筆內文結果';
    out.innerHTML=(bl.length?'<h3>書籍 <small>'+bl.length+'</small></h3>'+bl.map(b=>'<a class="result" href="'+bookURL(b.id)+'"><strong>'+highlight(b.title,q)+'</strong><span>'+esc(b.author)+' · '+esc(b.cat)+'</span>'+svg('chev')+'</a>').join(''):'')+(tx.length?'<h3>內文 <small>'+tx.length+'</small></h3><p class="quiet">點選段落會前往現行閱讀器。</p>'+tx.slice(0,20).map(x=>{var start=Math.max(0,x.i-12),end=x.i+q.length+22;return '<a class="text-result" href="'+readerURL(x.b.id,x.ci,x.pi)+'"><strong>'+esc(x.b.title)+' · '+esc(x.c.title.replace('　',' '))+'</strong><span>'+(start?'…':'')+highlight(x.p.slice(start,end),q)+(end<x.p.length?'…':'')+'</span></a>';}).join('')+(tx.length>20?empty('顯示前 20 筆，可再縮小搜尋範圍。'):''):'');
  }
  if(initial)input.value=initial.slice(0,80);
  form.onsubmit=e=>{e.preventDefault();var q=input.value.trim();if(q){remember(q);input.blur();draw();}};
  input.oninput=e=>{if(!e.isComposing)draw();};input.oncompositionend=draw;
  out.onclick=e=>{var t=e.target.closest('[data-q]');if(t){input.value=t.dataset.q;remember(input.value);draw();return;}if(e.target.closest('a')&&input.value.trim())remember(input.value.trim());};
  draw();if(!initial)input.focus({preventScroll:true});
}
P.sea=function(m){
  var cats=[...new Set(BOOKS.map(b=>b.cat))],cat=qs('cat');if(!cats.includes(cat))cat='';
  function tab(a){return '<a href="sea.html'+(a?'?cat='+encodeURIComponent(a):'')+'"'+(cat===a?' aria-current="page"':'')+'>'+(a||'全部')+'</a>';}
  var list=BOOKS.filter(b=>!cat||b.cat===cat).sort((a,b)=>b.updated.localeCompare(a.updated)||b.hot-a.hot);
  m.innerHTML='<button type="button" class="btn search-launch" aria-haspopup="dialog">'+svg('search')+' <span>搜尋書名、作者或內文</span></button><nav class="categories" aria-label="探索分類">'+tab('')+cats.map(tab).join('')+'</nav><section class="discover"><div class="collection-head"><h2>'+(cat?esc(cat):'近期更新')+'</h2></div><div class="tilegrid">'+list.map(tile).join('')+'</div></section>'+(cat?'<section class="theme-list"><div class="collection-head"><h2>相關主題</h2></div><div class="query-chips">'+[...new Set(list.flatMap(btags))].map(t=>'<button class="btn qchip" type="button" data-tag="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div></section>':'<section class="theme-list"><div class="collection-head"><h2>依主題探索</h2></div><div class="query-chips">'+[...new Set(BOOKS.flatMap(btags))].slice(0,10).map(t=>'<button class="btn qchip" type="button" data-tag="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div></section>');
  m.querySelector('.search-launch').onclick=()=>searchSheet('');m.querySelectorAll('[data-tag]').forEach(el=>el.onclick=()=>searchSheet(el.dataset.tag));repairCovers(m);
  if(qs('q'))searchSheet(qs('q'));
};
P.book=function(m){
  var b=by(qs('id'));if(!b){m.innerHTML=empty('找不到這本書')+'<a class="linkline" href="sea.html">回書海 '+svg('chev')+'</a>';return;}
  function draw(){
    var s=shelfState(),g=s.groups.filter(x=>x.books.includes(b.id)),p=pos(b.id)||hist().find(x=>x.id===b.id);
    m.innerHTML='<div class="bookmast"><div class="tile bookart">'+tileFace(b)+'</div><div><p class="bookname">'+esc(b.title)+'</p><p class="bookmeta">'+esc(b.author)+' · '+esc(b.cat)+'<br>'+esc(b.status)+' · '+b.words+' 萬字</p></div></div><div class="acts book-actions"><a class="btn primary" href="'+readerURL(b.id,p?p.ch:0,p&&p.p!=null?p.p:null)+'">'+(p?'繼續閱讀':'開始閱讀')+'</a><button type="button" class="btn ob" id="membership" aria-haspopup="dialog">'+(s.books.includes(b.id)?'管理書架':'放入書架')+'</button></div><p class="quiet booknotice">閱讀會開啟現行站，進度記在現行站。</p>'+(g.length?'<p class="book-members">所在書架：'+g.map(x=>esc(x.name)).join('、')+'</p>':'')+'<section class="book-section"><h2>簡介</h2><p>'+esc(b.summary)+'</p><div class="query-chips">'+btags(b).map(t=>'<a class="qchip" href="sea.html?q='+encodeURIComponent(t)+'">'+esc(t)+'</a>').join('')+'</div></section><section class="book-section"><h2>目錄</h2>'+b.chapters.map((c,i)=>'<a class="linkline" href="'+readerURL(b.id,i)+'">'+esc(c.title.replace('　',' '))+svg('chev')+'</a>').join('')+'</section>';
    m.querySelector('#membership').onclick=()=>membership(b,draw);repairCovers(m);
  }draw();
};
function settings(){
  var GAP={dense:0,mid:.8,loose:1.7},LS={n:'0',w:'.05em',x:'.1em'};
  var d=panel('設定','<div class="sheetbody" id="settings-body"></div>');
  var body=d.querySelector('.sheetbody');
  function seg(label,key,opts){return '<div class="setrow"><span class="lb">'+label+'</span><div class="seg" data-key="'+key+'">'+opts.map(o=>'<button class="btn opt" type="button" data-v="'+o[0]+'" aria-pressed="'+(String(S[key])===o[0])+'">'+o[1]+'</button>').join('')+'</div></div>';}
  function draw(focus){
    var y=body.scrollTop;
    body.innerHTML='<h3>外觀</h3>'+seg('主題','theme',[['paper','紙白'],['cream','米色'],['dark','深灰']])+'<h3>閱讀偏好</h3>'+seg('頁面','mode',[['scroll','捲軸'],['paged','書頁']])+(S.mode==='paged'?seg('翻頁','turn',[['slide','連續'],['cover','覆蓋'],['curl','翻頁']]):'')+'<div class="setrow"><span class="lb">字級</span><div class="seg fs"><button class="btn opt" type="button" id="fd" aria-label="縮小字級"'+(S.fs===14?' disabled':'')+'>A−</button><span class="val">'+S.fs+'</span><button class="btn opt" type="button" id="fu" aria-label="放大字級"'+(S.fs===28?' disabled':'')+'>A+</button></div></div>'+seg('段距','gap',[['dense','密'],['mid','中'],['loose','鬆']])+seg('字距','ls',[['n','標準'],['w','寬'],['x','更寬']])+seg('字體','font',[['sans','黑體'],['serif','宋體']])+'<div class="prev" style="--fs:'+S.fs+'px;--gap:'+(S.fs*GAP[S.gap]).toFixed(1)+'px;--ls:'+LS[S.ls]+'"><p>他推開門的時候，雨已經停了。</p><p>巷口的燈還亮著，照出一地碎光。</p></div><p class="quiet">閱讀偏好只供本頁預覽，不會改動現行閱讀器的設定。</p>';
    body.scrollTop=y;
    body.querySelectorAll('[data-v]').forEach(el=>el.onclick=()=>{var k=el.parentNode.dataset.key;S[k]=el.dataset.v;if(k==='theme'&&S.theme!=='dark')S.lastLight=S.theme;saveS();applyTheme();draw('[data-key="'+k+'"] [data-v="'+el.dataset.v+'"]');});
    body.querySelector('#fd').onclick=()=>{if(S.fs>14){S.fs--;saveS();draw(S.fs===14?'#fu':'#fd');}};
    body.querySelector('#fu').onclick=()=>{if(S.fs<28){S.fs++;saveS();draw(S.fs===28?'#fd':'#fu');}};
    if(focus)body.querySelector(focus)?.focus({preventScroll:true});
  }draw();
}
function dataKeys(){return Object.keys(localStorage).filter(k=>k.startsWith('rdv2.')&&k!=='rdv2.banner'&&k!=='rdv2.seed');}
function parseBackup(text){
  var o=JSON.parse(text);if(!o||o.app!=='novel-site'||!o.data||typeof o.data!=='object'||Array.isArray(o.data))throw Error();
  var data=Object.create(null);
  for(var [key,value] of Object.entries(o.data)){
    var k=key.startsWith('rdv2.')?key:key.startsWith('rd.')?'rdv2.'+key.slice(3):'';
    if(!k||typeof value!=='string')throw Error();var v=JSON.parse(value);
    if(k==='rdv2.seed'||k==='rdv2.banner'||k==='rdv2.shelf.cfg')continue;
    if(k==='rdv2.library'){var lib=validLibrary(v);if(!lib)throw Error();value=JSON.stringify(lib);}
    else if(k==='rdv2.shelf'||k==='rdv2.q'){if(!Array.isArray(v)||v.some(x=>typeof x!=='string'))throw Error();}
    else if(k==='rdv2.hist'){if(!Array.isArray(v)||v.some(x=>!x||typeof x.id!=='string'||!Number.isInteger(x.ch)||x.ch<0||!Number.isFinite(x.p)||x.p<0||!Number.isFinite(x.t)))throw Error();}
    else if(k==='rdv2.settings'){if(!v||typeof v!=='object'||Array.isArray(v))throw Error();value=JSON.stringify(cleanS(v));}
    else if(k==='rdv2.nick'){if(typeof v!=='string')throw Error();value=JSON.stringify(v.trim().slice(0,12));}
    else if(/^rdv2\.(pos|bm)\.[a-z0-9_-]+$/.test(k)){if(!v||!Number.isInteger(v.ch)||v.ch<0||!Number.isFinite(v.p)||v.p<0)throw Error();}
    else throw Error();
    data[k]=value;
  }
  return data;
}
function confirmSheet(title,description,action,label){
  var d=panel(title,'<div class="sheetbody"><p>'+description+'</p><p class="formissue" role="alert"></p></div><div class="sheetfoot"><button type="button" class="btn primary" id="confirmAction">'+esc(label||title)+'</button></div>');
  d.querySelector('#confirmAction').onclick=()=>{try{action();d.close();}catch(e){issue(d,'儲存未完成，請檢查瀏覽器的儲存設定。');}};
}
P.me=function(m){
  var t=qs('t');
  function draw(){
    var s=shelfState(),h=hist(),marks=BOOKS.filter(b=>bm(b.id)).sort((a,b)=>(bm(b.id).t||0)-(bm(a.id).t||0));
    if(t==='hist'||t==='bm'){
      m.innerHTML='<a class="linkline" href="me.html">'+svg('back')+' 返回書友</a><div class="collection-head"><h2>'+(t==='hist'?'閱讀紀錄':'我的書籤')+'</h2>'+(t==='hist'&&h.length?'<button type="button" class="btn lk" id="clearHistory">清除紀錄</button>':'')+'</div>'+(t==='hist'?(h.map(x=>'<a class="record" href="'+readerURL(x.id,x.ch,x.p)+'"><strong>'+esc(by(x.id).title)+'</strong><span>'+esc(by(x.id).chapters[x.ch].title.replace('　',' '))+' · '+esc(stamp(x.t))+'</span>'+svg('chev')+'</a>').join('')||empty('目前沒有閱讀紀錄')):(marks.map(b=>{var k=bm(b.id);return '<div class="mark-row"><a class="record" href="'+readerURL(b.id,k.ch,k.p)+'"><strong>'+esc(b.title)+'</strong><span>'+esc(b.chapters[k.ch].title.replace('　',' '))+' · 第 '+(k.p+1)+' 段</span></a><button type="button" class="btn lk" data-delete="'+esc(b.id)+'" aria-label="刪除書籤 '+esc(b.title)+'">刪除</button></div>';}).join('')||empty('目前沒有書籤')))+'<p class="quiet">這裡顯示切入預覽時的紀錄複本；在現行站閱讀不會更新這裡。</p>';
      var clear=m.querySelector('#clearHistory');if(clear)clear.onclick=()=>confirmSheet('清除閱讀紀錄','只會清除這份預覽的閱讀紀錄，不會改動現行站。',()=>{localStorage.removeItem('rdv2.hist');draw();});
      m.querySelectorAll('[data-delete]').forEach(el=>el.onclick=()=>confirmSheet('刪除書籤','從這份預覽移除「'+esc(by(el.dataset.delete).title)+'」的書籤。',()=>{localStorage.removeItem('rdv2.bm.'+el.dataset.delete);draw();}));return;
    }
    var nick=ld('rdv2.nick','');nick=typeof nick==='string'&&nick.trim()?nick.trim().slice(0,12):'訪客讀者';
    m.innerHTML='<div class="profile"><div class="avatar" aria-hidden="true">'+svg('me')+'</div><div><strong>'+esc(nick)+'</strong><p>本機訪客 · 尚未提供登入或跨裝置同步</p></div><button type="button" class="btn lk" id="rename">改名</button></div><section class="me-group"><h2>閱讀資料</h2><a class="linkline" href="me.html?t=hist"><span>閱讀紀錄</span><small>'+h.length+' 筆</small>'+svg('chev')+'</a><a class="linkline" href="me.html?t=bm"><span>我的書籤</span><small>'+marks.length+' 筆</small>'+svg('chev')+'</a><a class="linkline" href="index.html"><span>我的藏書</span><small>'+s.books.length+' 本</small>'+svg('chev')+'</a></section><section class="me-group"><h2>本機資料</h2><button type="button" class="linkline" id="export"><span>匯出備份</span>'+svg('chev')+'</button><button type="button" class="linkline" id="import"><span>匯入備份</span>'+svg('chev')+'</button><input type="file" id="importFile" accept="application/json,.json" hidden><p class="quiet">書架、書籤及閱讀紀錄儲存在這個瀏覽器。</p></section>';
    m.querySelector('#rename').onclick=()=>{
      var d=panel('修改暱稱','<form class="sheetform"><div class="sheetbody"><label class="field">暱稱<input required maxlength="12" name="nick" value="'+esc(nick)+'"></label><p class="formissue" role="alert"></p></div><div class="sheetfoot"><button type="submit" class="btn primary">儲存</button></div></form>');
      d.querySelector('form').onsubmit=e=>{e.preventDefault();var v=e.target.elements.nick.value.trim();if(!v)return issue(d,'請輸入暱稱');try{localStorage.setItem('rdv2.nick',JSON.stringify(v));}catch(e){return issue(d,'無法儲存');}d.close();draw();};
    };
    m.querySelector('#export').onclick=()=>{
      try{var data=Object.fromEntries(dataKeys().map(k=>[k,localStorage.getItem(k)]));var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'novel-site',v:3,data})],{type:'application/json'}));a.download='novel-preview-backup.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}catch(e){panel('無法匯出','<div class="sheetbody"><p>請確認瀏覽器允許存取本機資料。</p></div>');}
    };
    var f=m.querySelector('#importFile');m.querySelector('#import').onclick=()=>f.click();
    f.onchange=async()=>{var file=f.files[0];f.value='';if(!file)return;var incoming;
      try{if(file.size>3000000)throw Error();incoming=parseBackup(await file.text());}catch(e){panel('無法匯入','<div class="sheetbody"><p>請選擇由小說站匯出的 JSON 備份檔。</p></div>');return;}
      confirmSheet('匯入備份','這會取代目前的預覽資料，不會改動現行站。',()=>{
        var prior;
        try{prior=dataKeys().map(k=>[k,localStorage.getItem(k)]);prior.forEach(([k])=>localStorage.removeItem(k));Object.entries(incoming).forEach(([k,v])=>localStorage.setItem(k,v));}
        catch(e){if(prior)try{dataKeys().forEach(k=>localStorage.removeItem(k));prior.forEach(([k,v])=>localStorage.setItem(k,v));}catch(e){}throw e;}
        S=cleanS(ld('rdv2.settings',DEF));applyTheme();draw();
      },'確認匯入');
    };
  }draw();
};
window.V2={run:function(name){mirror();applyTheme();var m=shell(name);applyTheme();P[name](m);}};
})();

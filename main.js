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
var S=cleanS(ld('rd.settings',DEF));
function saveS(){sv('rd.settings',S);}
function applyTheme(early){var zoom=(early&&window.NLZoom?.read())||S.zoom;if(!early)window.NLZoom?.save(zoom);document.documentElement.style.zoom=zoom+'%';document.documentElement.style.setProperty('--zcap',zoom==='100'?'560px':(56000/parseInt(zoom,10))+'px');var w=document.getElementById('wrap');if(w)w.style.minHeight=zoom==='100'?'':(10000/parseInt(zoom,10))+'dvh';document.documentElement.dataset.theme=S.theme;var tc=document.querySelector('meta[name=theme-color]');if(tc)tc.content={paper:'#FAF7F0',cream:'#F1E6CC',dark:'#1B1B1B'}[S.theme]||'#FAF7F0';document.documentElement.dataset.font=S.font;
  document.documentElement.style.setProperty('--nl-prompt-zoom',panelZoom());
  document.querySelectorAll('dialog.sheet[open]').forEach(d=>d.style.zoom=panelZoom());
  var w=document.getElementById('wrap');if(w)w.style.setProperty('--font',S.font==='serif'?'"Songti TC","Noto Serif TC","Source Han Serif TC","Noto Serif CJK TC","PMingLiU",serif':'');}
function btags(b){var tm=POOL[poolOf(b)].TM;return meta(b).tags.map(id=>tm.get(id)?.[1]).filter(Boolean);}
function shelf(){return arr(ld('rd.shelf',[])).filter(function(id){return typeof id==='string'&&!!by(id);});}
function pos(id){var v=ld('rd.pos.'+id,null);return okPos(id,v)?v:null;}
function bm(id){var v=ld('rd.bm.'+id,null);return okPos(id,v)?v:null;}
function hist(){return arr(ld('rd.hist',[])).filter(function(h){return h&&typeof h==='object'&&typeof h.id==='string'&&okPos(h.id,h)&&typeof h.t==='number'&&isFinite(h.t);});}
function shelfState(){return validLibrary(ld('rd.library',null))||{books:[...new Set(shelf())],groups:[]};}
function validLibrary(o){
  if(!o||!Array.isArray(o.books)||!Array.isArray(o.groups)||o.groups.length>200||o.books.some(id=>typeof id!=='string'))return null;
  var books=[...new Set(o.books.filter(by))],keys=new Set();
  for(var g of o.groups){
    if(!g||typeof g.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(g.id)||keys.has(g.id)||typeof g.name!=='string'||!g.name.trim()||g.name.length>24||!Array.isArray(g.books)||g.books.some(id=>typeof id!=='string'))return null;
    keys.add(g.id);
  }
  return {books:books,groups:o.groups.map(g=>({id:g.id,name:g.name.trim(),books:[...new Set(g.books.filter(id=>books.includes(id)))]}))};
}
function saveLibrary(lib){try{rdStorage.setItem('rd.library',JSON.stringify(lib));return true;}catch(e){return false;}}
function stamp(t){return new Intl.DateTimeFormat('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(t);}
function qs(k){return new URLSearchParams(location.hash.slice(1)).get(k) ?? new URLSearchParams(location.search).get(k);}
function bookURL(id){return 'book.html#id='+encodeURIComponent(id);}
function readerURL(id,ch,p){return 'reader.html#book='+encodeURIComponent(id)+'&ch='+ch+(p!=null?'&p='+p:'');}
function empty(msg){return '<p class="quiet">'+esc(msg)+'</p>';}
var ICON={search:'<circle cx="9" cy="9" r="5.5"/><path d="M13 13l4 4"/>',shelf:'<path d="M4 3h5v14H4zM11 5h5v12h-5z"/>',shan:'<path d="M10 5C7.5 3.2 5 3.2 2.5 4v7.8c2.5-.8 5-.8 7.5 1 2.5-1.8 5-1.8 7.5-1V4c-2.5-.8-5-.8-7.5 1v7.8M2.5 16.5 6 12.5l2.2 2.4 3.3-4.4 4 6"/>',filter:'<path d="M3 4.5h14l-5.4 6.3v5.2l-3.2-1.8v-3.4L3 4.5z"/>',sea:'<path d="M10 5C7.5 3.2 5 3.2 2.5 4v7.8c2.5-.8 5-.8 7.5 1 2.5-1.8 5-1.8 7.5-1V4c-2.5-.8-5-.8-7.5 1v7.8M2 16q2-1.8 4 0t4 0 4 0 4 0"/>',me:'<circle cx="10" cy="7" r="3.2"/><path d="M4.5 17c.8-3 3-4.5 5.5-4.5s4.7 1.5 5.5 4.5"/>',chev:'<path d="M7 5l5 5-5 5"/>',back:'<path d="M12 4l-6 6 6 6"/>',plus:'<path d="M4 10h12M10 4v12"/>',close:'<path d="M5 5l10 10M15 5L5 15"/>',gear:'<circle cx="10" cy="10" r="2.45"/><path d="M8.5 2.6h3l.55 2.1 1 .58 2.1-.55 1.5 2.6-1.53 1.55v1.25l1.53 1.55-1.5 2.6-2.1-.55-1 .58-.55 2.1h-3l-.55-2.1-1-.58-2.1.55-1.5-2.6 1.53-1.55V8.88L3.35 7.33l1.5-2.6 2.1.55 1-.58z"/>'};
function svg(n){return '<svg viewBox="0 0 20 20" aria-hidden="true">'+ICON[n]+'</svg>';}
var TABS=[['shelf','index.html','書架'],['shan','shan.html','書山'],['sea','sea.html','書海'],['me','me.html','書友']];
function shell(name){
  var ref=new URL(document.referrer||location.href),root=new URL('./',location.href),isLocal=ref.origin===root.origin;
  var fromShelf=isLocal&&(ref.pathname===root.pathname||ref.pathname===root.pathname+'index.html');
  var fromShan=isLocal&&ref.pathname===root.pathname+'shan.html';
  var fromSea=isLocal&&ref.pathname===root.pathname+'sea.html';
  var b=name==='book'?by(qs('id')):null;
  var key=name==='book'?(fromShelf?'shelf':fromShan?'shan':fromSea?'sea':(b?poolOf(b):'shan')):name;
  if(name==='book')document.title=(b?.title||'書籍')+'｜小說站';
  var title=name==='book'?(b?b.title:'書籍'):name==='shan'?'書山-華文小說':name==='sea'?'書海-日本輕小說':TABS.find(t=>t[0]===name)[2];
  var bn='';
  document.getElementById('wrap').innerHTML=bn+'<header class="hd">'+(name==='book'?'<a class="btn ib back" href="'+(key==='shelf'?'index.html'+esc(ref.search):fromShan?'shan.html'+esc(ref.search):fromSea?'sea.html'+esc(ref.search):POOL[key].file)+'" aria-label="返回'+(key==='shelf'?'書架':key==='shan'?'書山':'書海')+'">'+svg('back')+'</a>':'')+'<h1>'+esc(title)+'</h1><button class="btn ib" id="gear" type="button" aria-label="設定" aria-haspopup="dialog">'+svg('gear')+'</button></header><main id="main"></main><nav class="tabbar" aria-label="主選單">'+TABS.map(t=>'<a href="'+t[1]+'"'+(t[0]===key?' aria-current="'+(t[0]===name?'page':'location')+'"':'')+'>'+svg(t[0])+t[2]+'</a>').join('')+'</nav>';
  document.getElementById('gear').onclick=settings;
  var x=document.querySelector('.vb-x');if(x)x.onclick=()=>{sv('rd.banner','1');x.parentNode.remove();};
  var back=document.querySelector('.hd .back');if(back&&(fromShelf||fromShan||fromSea)&&history.length>1)back.onclick=e=>{e.preventDefault();history.back();};
  return document.getElementById('main');
}
function tileFace(b,overlay){
  var u=b.fingerprint ? NovelLibrary.rasterURL(b,b.coverIndex) : typeof b.cover==='string'&&/^(https:\/\/|\.\.?\/|[a-z\d][a-z\d/_-]*\.)/i.test(b.cover)?b.cover:'';
  return '<span class="tileface" data-cover="'+esc(b.id)+'">'+(u?'<img src="'+esc(u)+'" alt="" loading="lazy">':'')+'<span'+(u?' hidden':'')+'>'+esc(b.title)+'</span>'+(overlay||'')+'</span>';
}
function tile(b){return '<a class="tile" href="'+bookURL(b.id)+'" aria-label="'+esc(b.title)+'">'+tileFace(b)+'</a>';}
function repairCovers(m){m.querySelectorAll('.tileface img,.bookart img').forEach(img=>{var fail=()=>{img.nextElementSibling.hidden=false;img.remove();};if(img.complete&&!img.naturalWidth)fail();else img.addEventListener('error',fail,{once:true});});}
function viewport(d){
  var v=window.visualViewport;if(!v)return ()=>{};
  function fit(){d.style.setProperty('--vvh',v.height+'px');d.style.setProperty('--vvy',v.offsetTop+'px');d.style.setProperty('--vh',window.innerHeight+'px');}
  fit();v.addEventListener('resize',fit);v.addEventListener('scroll',fit);window.addEventListener('resize',fit);
  return ()=>{v.removeEventListener('resize',fit);v.removeEventListener('scroll',fit);window.removeEventListener('resize',fit);};
}
function panelZoom(){return (10000/parseInt(S.zoom,10))+'%';}
function panel(title,html,opts){
  opts=opts||{};
  var prev=document.activeElement,d=document.createElement('dialog');
  d.className='sheet'+(opts.search?' search-sheet':'');d.setAttribute('aria-labelledby','sheet-title');
  d.innerHTML='<div class="sheethead"><h2 id="sheet-title">'+esc(title)+'</h2><button type="button" class="btn icon close" aria-label="關閉">'+svg('close')+'</button></div>'+html;
  d.style.zoom=panelZoom();document.body.appendChild(d);var unfit=viewport(d);d.querySelector('.close').onclick=()=>d.close();
  d.addEventListener('click',e=>{if(e.target!==d)return;var r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();});
  d.addEventListener('close',()=>{unfit();d.remove();document.documentElement.classList.remove('modal-open');if(prev&&prev.isConnected)prev.focus({preventScroll:true});else document.getElementById('gear')?.focus({preventScroll:true});if(opts.onclose)opts.onclose();});
  if(opts.search){var start;d.querySelector('.sheethead').addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!e.target.closest('button')){start=e.clientY;e.currentTarget.setPointerCapture(e.pointerId);}});d.querySelector('.sheethead').addEventListener('pointerup',e=>{if(start!=null&&e.clientY-start>44)d.close();start=null;});d.querySelector('.sheethead').addEventListener('pointercancel',()=>{start=null;});}
  document.documentElement.classList.add('modal-open');d.showModal();return d;
}
function issue(d,msg){d.querySelector('.formissue').textContent=msg;}
function choices(list,checked,label){return '<fieldset class="checks"><legend>'+esc(label)+'</legend>'+list.map(b=>'<label class="check"><span>'+esc(b.title)+'</span><input type="checkbox" value="'+esc(b.id)+'"'+(checked.includes(b.id)?' checked':'')+'></label>').join('')+'</fieldset>';}
function editShelf(g,onchange,initialBook){
  var creating=!g,lib=shelfState();
  if(creating&&lib.groups.length>=200)return panel('新增書單','<div class="sheetbody">'+empty('已達 200 個書單上限')+'</div>');
  var d=panel(creating?'新增書單':'編輯書單','<form class="sheetform"><div class="sheetbody"><label class="field">書單名稱<input name="name" placeholder="輸入書單名稱" maxlength="24" value="'+esc(creating?'':g.name)+'" required></label>'+choices(BOOKS,creating?(initialBook?[initialBook]:[]):g.books,'選書（可複選）')+(creating?'':'<button class="lk" id="removeShelf" type="button">刪除這個書單</button>')+'<p class="formissue" role="alert"></p></div><div class="sheetfoot"><button class="btn primary" type="submit">'+(creating?'建立書單':'儲存')+'</button></div></form>');
  d.querySelector('form').onsubmit=e=>{e.preventDefault();var current=shelfState(),name=e.target.elements.name.value.trim(),books=[...e.target.querySelectorAll(':checked')].map(x=>x.value);
    if(!name)return issue(d,'請輸入書單名稱');
    if(current.groups.some(s=>s.name===name&&(creating||s.id!==g.id)))return issue(d,'已有同名書單');
    if(!creating&&!current.groups.some(x=>x.id===g.id))return issue(d,'這個書單已不存在，請關閉後重試');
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
  var d=panel('管理收藏','<form class="sheetform"><div class="sheetbody">'+choices(BOOKS,lib.books,'收藏（可複選）')+'<p class="quiet">取消勾選會將書從收藏與所有書單移除，不會刪除閱讀紀錄。</p><p class="formissue" role="alert"></p></div><div class="sheetfoot"><button class="btn primary" type="submit">儲存</button></div></form>');
  d.querySelector('form').onsubmit=e=>{e.preventDefault();var current=shelfState(),pick=[...e.target.querySelectorAll(':checked')].map(x=>x.value);current.books=current.books.filter(id=>pick.includes(id)).concat(pick.filter(id=>!current.books.includes(id)));current.groups.forEach(x=>{x.books=x.books.filter(id=>pick.includes(id));});if(!saveLibrary(current))return issue(d,'無法儲存，請檢查瀏覽器的儲存設定');d.close();onchange();};
}
function membership(b,onchange){
  var lib=shelfState();
  var saved=lib.books.includes(b.id);
  var d=panel(saved?'管理收藏':'加入收藏','<form class="sheetform"><div class="sheetbody"><p class="bookpick">'+esc(b.title)+'</p>'+(lib.groups.length?choices(lib.groups.map(g=>({title:g.name,id:g.id})),lib.groups.filter(g=>g.books.includes(b.id)).map(g=>g.id),'書單（可複選）'):empty('還沒有自訂書單。'))+'<button class="lk" type="button" id="newFromBook">'+svg('plus')+' 新增書單</button>'+(saved?'<button class="btn lk" type="button" id="removeFromSaved">從收藏移除</button>':'')+'<p class="formissue" role="alert"></p></div><div class="sheetfoot"><button class="btn primary" type="submit">'+(saved?'儲存書單':'加入收藏')+'</button></div></form>',{onclose:()=>{
    if(d.newShelf)editShelf(null,onchange,b.id);
    if(d.removeSaved)confirmSheet('從收藏移除','這會將本書從收藏及所有書單移除，但不會刪除書籍、書籤或閱讀紀錄。',()=>{
      var current=shelfState();current.books=current.books.filter(id=>id!==b.id);
      current.groups.forEach(g=>{g.books=g.books.filter(id=>id!==b.id);});
      if(!saveLibrary(current))throw Error('storage');onchange();
    },'確認移除');
  }});
  d.querySelector('#removeFromSaved')?.addEventListener('click',()=>{d.removeSaved=true;d.close();});
  d.querySelector('#newFromBook').onclick=()=>{d.newShelf=true;d.close();};
  d.querySelector('form').onsubmit=e=>{e.preventDefault();var current=shelfState(),pick=[...e.target.querySelectorAll(':checked')].map(x=>x.value);current.books=[...new Set(current.books.concat(b.id))];current.groups.forEach(g=>{g.books=g.books.filter(id=>id!==b.id);if(pick.includes(g.id))g.books.push(b.id);});if(!saveLibrary(current))return issue(d,'無法儲存，請檢查瀏覽器的儲存設定');d.close();onchange();};
}
var P={};
function s2tConv(s){return window.S2T?window.S2T.conv(s):s;}
function highlight(p,q){var i=s2tConv(p).toLowerCase().indexOf(s2tConv(q).toLowerCase());return i<0?esc(p):esc(p.slice(0,i))+'<mark>'+esc(p.slice(i,i+q.length))+'</mark>'+esc(p.slice(i+q.length));}
function searchSheet(initial,pool){
  var POOLBOOKS=pool?BOOKS.filter(b=>poolOf(b)===pool):BOOKS;
  var d=panel('搜尋','<form class="finder" role="search">'+svg('search')+'<input type="search" name="q" aria-label="書名、作者、標籤或內文" placeholder="書名、作者、標籤或內文" enterkeyhint="search" maxlength="80" autocomplete="off" autofocus><button type="submit" class="btn lk">搜尋</button></form><div class="sheetbody findbody"><p role="status" class="visually-hidden"></p><div id="found"></div></div>',{search:true});
  var form=d.querySelector('form'),input=form.elements.q,body=d.querySelector('.findbody'),out=d.querySelector('#found'),status=d.querySelector('[role=status]');
  function qh(){return [...new Set(arr(ld('rd.q',[])).filter(x=>typeof x==='string'&&x.trim()).map(x=>x.slice(0,80)))].slice(0,12);}
  function remember(q){sv('rd.q',[q,...qh().filter(x=>x!==q)].slice(0,12));}
  function draw(){
    var q=input.value.trim(),l=s2tConv(q).toLowerCase();body.scrollTop=0;
    if(!q){
      var recent=qh(),tags=[...new Set(POOLBOOKS.flatMap(btags))].slice(0,8);
      out.innerHTML=(recent.length?'<div class="search-title"><h3>最近搜尋</h3><button type="button" class="btn lk" id="clearQ">清除</button></div><div class="query-chips">'+recent.map(x=>'<button type="button" class="btn qchip" data-q="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>':'')+'<h3>試試這些標籤</h3><div class="query-chips">'+tags.map(t=>'<button type="button" class="btn qchip" data-q="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div>';
      status.textContent='';var clear=out.querySelector('#clearQ');if(clear)clear.onclick=()=>{rm('rd.q');input.focus();draw();};return;
    }
    var bl=POOLBOOKS.filter(b=>[b.title,b.author,b.cat,bookType(b),...meta(b).tags.flatMap(id=>(POOL[poolOf(b)].TM.get(id)||[]).slice(1,3))].some(x=>s2tConv(x).toLowerCase().includes(l))), tx=[];
    POOLBOOKS.forEach(b=>b.chapters.forEach((c,ci)=>c.paras.forEach((p,pi)=>{var i=s2tConv(p).toLowerCase().indexOf(l);if(i>=0)tx.push({b,c,ci,pi,p,i});})));
    if(!bl.length&&!tx.length){var st=[...new Set(POOLBOOKS.flatMap(btags))].slice(0,8);out.innerHTML=empty('找不到「'+esc(q)+'」，試試其他關鍵字或這些標籤。')+'<div class="query-chips">'+st.map(t=>'<button type="button" class="btn qchip" data-q="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div>';status.textContent='沒有結果';return;}
    status.textContent=bl.length+' 本書、'+tx.length+' 筆內文結果';
    out.innerHTML=(bl.length?'<h3>書籍 <small>'+bl.length+'</small></h3>'+bl.map(b=>'<a class="result" href="'+bookURL(b.id)+'"><strong>'+highlight(b.title,q)+'</strong><span>'+esc(b.author)+' · '+esc(b.cat)+'</span>'+svg('chev')+'</a>').join(''):'')+(tx.length?'<h3>內文 <small>'+tx.length+'</small></h3><p class="quiet">點選段落可直接閱讀。</p>'+tx.slice(0,20).map(x=>{var start=Math.max(0,x.i-12),end=x.i+q.length+22;return '<a class="text-result" href="'+readerURL(x.b.id,x.ci,x.pi)+'"><strong>'+esc(x.b.title)+' · '+esc(x.c.title.replace('　',' '))+'</strong><span>'+(start?'…':'')+highlight(x.p.slice(start,end),q)+(end<x.p.length?'…':'')+'</span></a>';}).join('')+(tx.length>20?empty('顯示前 20 筆，可再縮小搜尋範圍。'):''):'');
  }
  if(initial)input.value=initial.slice(0,80);
  form.onsubmit=e=>{e.preventDefault();var q=input.value.trim();if(q){remember(q);input.blur();draw();}};
  input.oninput=e=>{if(!e.isComposing)draw();};input.oncompositionend=draw;
  out.onclick=e=>{var t=e.target.closest('[data-q]');if(t){input.value=t.dataset.q;remember(input.value);draw();return;}if(e.target.closest('a')&&input.value.trim())remember(input.value.trim());};
  draw();if(!initial)input.focus({preventScroll:true});
}
var TX=window.NOVEL_TAXONOMY,TXS=window.NOVEL_TAXONOMY_SEA;
var F=TX.facets,T=TX.tags,TM=new Map(T.map(t=>[t[0],t]));
var FS=TXS.facets,TS=TXS.tags,TMS=new Map(TS.map(t=>[t[0],t]));
// Editorial channel memberships are explicit. Public channel names do not imply hidden admission rules.
var SUB={old:['古代言情','古言'],modern:['現代言情','現言'],fantasy:['幻想現言','幻言'],travel:['古代穿越','古穿'],magic:['奇幻言情','奇幻'],future:['未來遊戲懸疑','未懸遊'],dyrom:['衍生言情','衍生言情'],anime:['二次元言情','二次元'],urbanbl:['現代都市純愛','都市純愛'],fantbl:['現代幻想純愛','現代幻想'],oldbl:['古代純愛','古代純愛'],futurebl:['未來幻想純愛','未來幻想'],dybl:['衍生純愛','衍生純愛'],dynocp:['衍生無CP','衍生無CP'],light:['原創輕小說','原輕'],nocp0:['無CP小說','無CP'],nocpm:['男主無CP','男主無CP'],nocpf:['女主無CP','女主無CP'],diverse:['多元小說','多元'],lilies:['百合小說','百合小說']};
var CH={romance:['言情',['old','modern','fantasy','travel','magic','future','dyrom','anime']],bl:['純愛',['urbanbl','fantbl','oldbl','futurebl','dybl']],fan:['衍生',['dynocp','dybl','dyrom','anime','light']],nocp:['無CP+',['nocp0','dynocp','nocpm','nocpf','diverse']],gl:['百合',['lilies']]};
var WORK={
  yuhou:{yc:'1',xx:'1',sd:'1',lx:'1',mainview:'8',c:['modern'],tags:['268','45','47','265']},
  shanhai:{yc:'1',xx:'5',sd:'4',lx:'3',mainview:'8',c:['nocp0'],tags:['144','356','183','263']},
  changye:{yc:'1',xx:'5',sd:'1',lx:'10',mainview:'1',c:['nocp0','nocpm'],tags:['128','263','26']},
  yantian:{yc:'1',xx:'5',sd:'2',lx:'16',mainview:'13',c:['nocp0'],tags:['66','263','356']},
  xingqiao:{yc:'1',xx:'5',sd:'5',lx:'7',mainview:'13',c:['nocp0'],tags:['135','127','356','263']},
  shitang:{yc:'1',xx:'5',sd:'1',lx:'16',mainview:'2',c:['nocp0','nocpf'],tags:['99','268','265','175']},
  ebbstation:{yc:'1',xx:'5',sd:'4',lx:'3',mainview:'2',c:['nocp0','nocpf'],tags:['144','128','265']}
};
var SUBS={};TS.forEach(t=>{SUBS[t[0]]=[t[1],t[1]];});
var CHS={
  daily:['日常系',['L3','L13','L1','L17','L33','L47','L40','L50','L53','L42','L9','L48','L58','L51','L52','L34']],
  fantasy:['幻想系',['L5','L6','L7','L8','L12','L11','L18','L26','L24','L36','L30','L45','L38']],
  dark:['黑深殘',['L22','L31','L19','L49','L39','L41','L28']],
  char:['人物屬性',['L14','L20','L25','L21','L27','L10','L55','L57','L15','L16','L37','L35','L56']],
  special:['特殊屬性',['L2','L4','L46','L29','L54','L23','L43','L32','L44','L60','L59']]
};
var WORKS={
  henkyou:{origin:'1',prog:'2',anime:'2',c:['L5','L6','L34','L47','L42'],tags:['L5','L6','L34','L47','L42']},
  nanakyou:{origin:'1',prog:'5',anime:'2',c:['L3','L13','L48','L53'],tags:['L3','L13','L48','L53']},
  shiniyo:{origin:'1',prog:'2',anime:'2',c:['L1','L9','L20','L54'],tags:['L1','L9','L20','L54']},
  frontier:{origin:'2',prog:'3',anime:'2',c:['L45','L8','L24','L54'],tags:['L45','L8','L24','L54']},
  akuya:{origin:'1',prog:'5',anime:'2',c:['L55','L5','L34','L9','L10'],tags:['L55','L5','L34','L9','L10']}
};
function poolOf(b){return b&&b.pool==='sea'?'sea':'shan';}
var POOL={
  shan:{file:'shan.html',F:F,T:T,TM:TM,FACETS:{yc:'原創性',xx:'性向',mainview:'視角',sd:'時代',lx:'類型',isfinish:'進度'},TYPEKEYS:['yc','xx','sd','lx','mainview'],CH:CH,SUB:SUB,WORK:WORK,LEN:[['short','10 萬字以下',0,10],['medium','10–30 萬字',10,30],['long','30 萬字以上',30,Infinity]]},
  sea:{file:'sea.html',F:FS,T:TS,TM:TMS,FACETS:{origin:'作品來源',prog:'寫作狀態',anime:'是否動畫'},TYPEKEYS:['origin','prog'],CH:CHS,SUB:SUBS,WORK:WORKS,LEN:[['s','30 萬以下',0,30],['m','30–50 萬',30,50],['ml','50–100 萬',50,100],['l','100–200 萬',100,200],['xl','200 萬以上',200,Infinity]]}
};
function meta(b){return POOL[poolOf(b)].WORK[b.id]||{c:[],tags:[]};}
function bookType(b){var cx=POOL[poolOf(b)];return cx.TYPEKEYS.map(k=>cx.F[k][meta(b)[k]]).filter(x=>x&&x!=='不明').join('・');}
function isDone(b){return b.status==='完結';}
function wordsOf(b){return b.chapters.reduce(function(n,c){return n+c.paras.reduce(function(m,p){return m+p.length;},0);},0);}
function wordsText(b){var w=wordsOf(b);return w>=10000?(w/10000).toFixed(1).replace(/\.0$/,'')+' 萬字':w.toLocaleString('en-US')+' 字';}
function channelMatch(b,g,c,cx){return c?meta(b).c.includes(c):!g||cx.CH[g][1].some(id=>meta(b).c.includes(id));}
function seaURL(p,file){var q=new URLSearchParams;for(var [key,value] of Object.entries(p))if(value)q.set(key,value);return (file||'sea.html')+(q.size?'?'+q.toString():'');}
function tileJJ(b,discovery=false){
  discovery=discovery===true;
  var ribbon=isDone(b)?'<span class="ribbon">完結</span>':'';
  return '<a class="tile jj-tile" href="'+bookURL(b.id)+'" aria-label="'+esc(b.title)+'">'+tileFace(b,discovery?ribbon:'')+(discovery?'':ribbon)+'<strong>'+esc(b.title)+'</strong></a>';
}
function bookRow(b){return '<a class="jj-work" href="'+bookURL(b.id)+'">'+tileFace(b)+'<span class="jj-wcopy"><strong>'+esc(b.title)+'</strong><span>'+esc(b.author)+' · '+esc(bookType(b) || b.cat)+'</span><span>'+esc(b.status)+' · '+wordsText(b)+'</span></span>'+svg('chev')+'</a>';}
function jjGallery(bs,label){return bs.length?'<div class="gallery jj-gallery" tabindex="0" aria-label="'+esc(label)+'，可左右滑動">'+bs.map(tileJJ).join('')+'</div>':empty('目前沒有作品');}
function jbox(title,body,side){return '<section class="jj-box"><div class="jj-head"><h2>'+title+'</h2>'+(side||'')+'</div>'+body+'</section>';}
function jlink(label,href){return '<a class="jj-more" href="'+esc(href)+'">'+label+'</a>';}
function jpill(label,href,state){return '<a href="'+esc(href)+'"'+(state?' aria-current="page"':'')+'>'+esc(label)+'</a>';}
function normalize(s){return s2tConv(s).normalize('NFKC').toLowerCase().trim();}
function jjFilters(b,c){var d=meta(b);if(c.isfinish&&c.isfinish!==(isDone(b)?'2':'1'))return false;if(c.length){var spec=POOL[poolOf(b)].LEN.find(x=>x[0]===c.length);if(spec){var wm=wordsOf(b)/10000;if(!(wm>spec[2]&&wm<=spec[3]))return false;}}
  for(var key of Object.keys(c)){if(['isfinish','length','sort','plus','minus','plusAll','minusAll'].includes(key))continue;if(!Array.isArray(c[key])||!c[key].length)continue;var fv=d[key];if(!fv||!c[key].includes(fv))return false;}
  return (!c.plus?.length||c.plus[c.plusAll?'every':'some'](id=>d.tags.includes(id)))&&(!c.minus?.length||!c.minus[c.minusAll?'every':'some'](id=>d.tags.includes(id)));}
function readFilters(u,cx){cx=cx||POOL.shan;var r={};for(var key of Object.keys(cx.FACETS))if(key!=='isfinish')r[key]=(u.get(key)||'').split(',').filter(x=>Object.hasOwn(cx.F[key],x));
  r.isfinish=(cx.F.isfinish&&Object.hasOwn(cx.F.isfinish,u.get('isfinish')))?u.get('isfinish'):'';r.length=cx.LEN.some(x=>x[0]===u.get('length'))?u.get('length'):'';
  r.sort=['new','words','title'].includes(u.get('sort'))?u.get('sort'):'';for(var key of ['plus','minus'])r[key]=[...new Set((u.get(key)||'').split(',').filter(x=>cx.TM.has(x)))];r.plusAll=u.get('plusAll')==='1';r.minusAll=u.get('minusAll')==='1';return r;}
function orderBooks(bs,mode){
  const label=(a,b)=>a.title.localeCompare(b.title,'zh-TW')||a.id.localeCompare(b.id);
  const date=b=>typeof b.updated==='string'?b.updated.trim():'';
  return bs.sort(mode==='words'?(a,b)=>wordsOf(b)-wordsOf(a):mode==='title'?label:(a,b)=>bDateOrder(a,b));
  function bDateOrder(a,b){const da=date(a),db=date(b);return Number(!!db)-Number(!!da)||db.localeCompare(da)||label(a,b);}
}
function filterForm(config,commit,opts,cx,sub){
  cx=cx||POOL.shan;var subVal=sub?sub.current:'';
  var c=JSON.parse(JSON.stringify(config)),books=opts?.books||BOOKS;
  function opt(group,key,label){var v=c[group],on=Array.isArray(v)?v.includes(key):v===key;return '<button class="btn jj-chip" type="button" data-filter="'+group+'" data-value="'+esc(key)+'" aria-pressed="'+on+'">'+esc(label)+'</button>';}
  var sections='<div class="jj-filter-row"><h3>排序</h3><div>'+Object.entries({new:'最近更新',words:'字數',title:'書名'}).map(([k,v])=>opt('sort',k,v)).join('')+'</div></div>';
  sections+=Object.entries(cx.FACETS).map(([k,v])=>'<div class="jj-filter-row"><h3>'+v+'</h3><div>'+Object.entries(cx.F[k]).map(([id,label])=>opt(k,id,label)).join('')+'</div></div>').join('');
  sections+='<div class="jj-filter-row"><h3>篇幅</h3><div>'+cx.LEN.map(([k,v])=>opt('length',k,v)).join('')+'</div></div>';
  if(sub){var subList=cx.CH[sub.group][1];sections='<div class="jj-filter-row"><h3>'+esc(cx.CH[sub.group][0])+' 子分類</h3><div>'+[['','不限子分類'],...subList.map(id=>[id,cx.SUB[id][0]])].map(([id,label])=>'<button class="btn jj-chip" type="button" data-sub="'+esc(id)+'" aria-pressed="'+(subVal===id)+'">'+esc(label)+'</button>').join('')+'</div></div>'+sections;}
  var tagHtml='<div class="jj-filter-row jj-tagarea"><h3>內容標籤 <small>'+cx.T.length+' 個</small></h3><div class="jj-chosen" aria-label="已選標籤"></div><div class="jj-match"><label>包含方式 <select name="plusAll"><option value="0">任一</option><option value="1">全部</option></select></label><label>排除方式 <select name="minusAll"><option value="0">任一</option><option value="1">全部</option></select></label></div><input type="search" id="tagSearch" aria-label="找標籤" placeholder="找標籤（繁體／簡體）" autocomplete="off"><div class="jj-tags" aria-label="可選標籤"></div></div>';
  var d=panel('排序・篩選','<div class="sheetbody jj-filter">'+sections+tagHtml+'</div><div class="sheetfoot jj-foot"><button type="button" class="btn ob" id="resetFilters">重設</button><button type="button" class="btn primary" id="applyFilters">套用</button></div>');d.classList.add('jj-filter-sheet');
  var field=d.querySelector('#tagSearch'),tags=d.querySelector('.jj-tags'),chosen=d.querySelector('.jj-chosen'),apply=d.querySelector('#applyFilters');
  var pm=d.querySelector('[name=plusAll]'),mm=d.querySelector('[name=minusAll]');pm.value=c.plusAll?'1':'0';mm.value=c.minusAll?'1':'0';
  function preview(){c.plusAll=pm.value==='1';c.minusAll=mm.value==='1';apply.textContent='顯示 '+books.filter(b=>jjFilters(b,c)).length+' 本';}
  function drawTags(focus){var q=normalize(field.value),results=q?cx.T.filter(t=>[t[1],t[2]].some(x=>normalize(x).includes(q))):cx.T;
    tags.innerHTML=results.map(([id,label])=>'<div class="jj-tag"><span>'+esc(label)+'</span><button type="button" aria-label="包含 '+esc(label)+'" aria-pressed="'+c.plus.includes(id)+'" data-tag-action="plus" data-tid="'+id+'">+</button><button type="button" aria-label="排除 '+esc(label)+'" aria-pressed="'+c.minus.includes(id)+'" data-tag-action="minus" data-tid="'+id+'">−</button></div>').join('')||empty('沒有符合的標籤');
    chosen.innerHTML=['plus','minus'].flatMap(k=>c[k].map(id=>'<button class="jj-chip" type="button" data-tag-action="'+k+'" data-tid="'+id+'" aria-label="取消'+(k==='plus'?'包含':'排除')+' '+esc(cx.TM.get(id)[1])+'">'+(k==='plus'?'+ ':'− ')+esc(cx.TM.get(id)[1])+' ×</button>')).join('');
    if(focus)tags.querySelector(focus)?.focus({preventScroll:true});preview();
  }
  d.addEventListener('click',e=>{var sb=e.target.closest('[data-sub]');if(sb){subVal=sb.dataset.sub;d.querySelectorAll('[data-sub]').forEach(b=>b.setAttribute('aria-pressed',String(b===sb)));preview();}var ch=e.target.closest('[data-filter]'),ta=e.target.closest('[data-tag-action]');if(ch){var k=ch.dataset.filter,v=ch.dataset.value,on=ch.getAttribute('aria-pressed')==='true';if(Array.isArray(c[k]))c[k]=on?c[k].filter(x=>x!==v):c[k].concat(v);else{d.querySelectorAll('[data-filter="'+k+'"]').forEach(b=>b.setAttribute('aria-pressed','false'));c[k]=on?'':v;}ch.setAttribute('aria-pressed',String(!on));preview();}if(ta){var k=ta.dataset.tagAction,id=ta.dataset.tid,op=k==='plus'?'minus':'plus';c[k]=c[k].includes(id)?c[k].filter(x=>x!==id):c[k].concat(id);c[op]=c[op].filter(x=>x!==id);drawTags('[data-tag-action="'+k+'"][data-tid="'+id+'"]');}});
  pm.onchange=mm.onchange=preview;field.addEventListener('input',e=>{if(!e.isComposing)drawTags();});field.oncompositionend=()=>drawTags();
  d.querySelector('#resetFilters').onclick=()=>{c=readFilters(new URLSearchParams,cx);pm.value=mm.value='0';field.value='';d.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed','false'));drawTags();};
  apply.onclick=()=>{if(sub)c.c=subVal;d.close();commit(c);};drawTags();
}
function jjDiscovery(m,pool){
  var cx=POOL[pool];
  var q=new URLSearchParams(location.search),g=Object.hasOwn(cx.CH,q.get('g'))?q.get('g'):'',c=g&&cx.CH[g][1].includes(q.get('c'))?q.get('c'):'';
  var filters=readFilters(q,cx), all=BOOKS.filter(b=>poolOf(b)===pool&&channelMatch(b,g,c,cx));
  var list=orderBooks(all.filter(b=>jjFilters(b,filters)),filters.sort||'new');
  var encode=state=>Object.fromEntries(Object.entries(state).map(([k,v])=>[k,Array.isArray(v)?v.join(','):typeof v==='boolean'?(v?'1':''):v]));
  var current={g,c};
  var active=[...Object.keys(cx.FACETS),'length','plus','minus','sort'].some(k=>filters[k]?.length);
  var chips=['plus','minus'].flatMap(k=>filters[k].map(id=>(k==='plus'?'+ ':'− ')+cx.TM.get(id)[1]));
  document.querySelector('#gear').insertAdjacentHTML('beforebegin','<button type="button" class="btn ib" id="seaFilter" aria-label="排序・篩選" aria-haspopup="dialog">'+svg('filter')+'</button><button type="button" class="btn ib" id="seaSearch" aria-label="搜尋" aria-haspopup="dialog">'+svg('search')+'</button>');
  document.getElementById('seaSearch').onclick=()=>searchSheet('',pool);
  document.getElementById('seaFilter').onclick=()=>filterForm(filters,state=>{location.href=seaURL({...current,...encode(state)},cx.file);},{books:all},cx,g?{group:g,current:c}:null);
  const browse=(group,sub)=>seaURL({...current,...encode(filters),g:group,c:sub},cx.file);
  const poolAll=BOOKS.filter(b=>poolOf(b)===pool);
  const chCount=id=>poolAll.filter(b=>cx.CH[id][1].some(c=>meta(b).c.includes(c))).length;
  const chVisible=Object.entries(cx.CH).filter(([id])=>chCount(id)>0||id===g);
  const channels='<nav class="categories sea-channels c'+(chVisible.length+1)+'" aria-label="作品分類">'+[['','全部作品',poolAll.length],...chVisible.map(([id,[label]])=>[id,label,chCount(id)])].map(([id,label,n])=>jpill(label+(window.NL_SERVER&&id===''?'':' '+n),browse(id,''),id===g)).join('')+'</nav>';
  m.innerHTML=channels+'<section class="sea-results" aria-labelledby="sea-result-title"><h2 id="sea-result-title" class="sea-result-title">'+list.length+' 本作品</h2>'+(active?'<div class="jj-active"><span>'+esc(chips.join(' · ')||'已套用排序或篩選')+'</span>'+jlink('清除',seaURL(current,cx.file))+'</div>':'')+(list.length?'<div class="tilegrid sea-grid">'+list.map(b=>tileJJ(b,true)).join('')+'</div>':(all.length?empty('沒有符合的作品，可改選分類或調整篩選。'):empty('這裡還沒有收錄作品。')+(pool==='sea'&&BOOKS.some(b=>poolOf(b)==='shan')?'<p class="quiet" style="text-align:center;margin:4px 0 12px"><a class="lk" href="shan.html">到書山逛逛（'+BOOKS.filter(b=>poolOf(b)==='shan').length+' 本作品）›</a></p>':'')))+'</section>';
  repairCovers(m);if(qs('q'))searchSheet(qs('q'),pool);
}
function privateList(key){return [...new Set(arr(ld('rd.'+key,[])).filter(id=>typeof id==='string'&&by(id)))];}
function togglePrivate(key,id){var list=privateList(key);rdStorage.setItem('rd.'+key,JSON.stringify(list.includes(id)?list.filter(x=>x!==id):[id,...list]));}
function jjShelf(m){
  if(qs('t')==='hist'||qs('t')==='bm'){location.replace('me.html?t='+qs('t'));return;}
  var q=new URLSearchParams(location.search),tab=['authors','lists','read'].includes(q.get('tab'))?q.get('tab'):'saved',scope=q.get('s')||'',listView=ld('rd.shelfview','')==='list',filters=readFilters(new URLSearchParams(ld('rd.shelf.filters','')),POOL.shan);
  function href(key,sc){var u=new URLSearchParams;if(key!=='saved')u.set('tab',key);if(sc)u.set('s',sc);return 'index.html'+(u.size?'?'+u.toString():'');}
  var tabs='<nav class="categories shelf-tabs" aria-label="書架分類">'+Object.entries({saved:'收藏',authors:'收藏作者',lists:'書單',read:'已閱列表'}).map(([k,v])=>jpill(v,href(k),tab===k)).join('')+'</nav>';
  function draw(){
    var lib=shelfState(),recent=hist().sort((a,b)=>b.t-a.t).map(x=>x.id),ungrouped=lib.books.filter(id=>!lib.groups.some(g=>g.books.includes(id)));
    var temp=privateList('later').filter(id=>!lib.books.includes(id));
    var group=lib.groups.find(g=>g.id===scope), all=scope==='unsorted'?ungrouped:scope==='recent'?[...new Set(recent)]:scope==='later'?temp:group?group.books:lib.books;
    function sorted(ids){var bs=[...new Set(ids)].map(by).filter(b=>b&&jjFilters(b,filters));var rec=new Map();recent.forEach((id,i)=>{if(!rec.has(id))rec.set(id,i);});return filters.sort?orderBooks(bs,filters.sort):bs.sort((a,b)=>(rec.get(a.id)??1e6)-(rec.get(b.id)??1e6));}
    var tools='<div class="jj-tools"><button type="button" class="jj-more" id="shelfFilter">排序・篩選</button><button type="button" class="btn jj-view" id="shelfView" aria-label="'+(listView?'切換封面檢視':'切換列表檢視')+'">'+(listView?'▦':'☰')+'</button></div>';
    function row(title,ids,id,override){var bs=sorted(ids);return jbox(title+(override?'':' <small>共 '+bs.length+' 本</small>'),bs.length?(scope&&!listView?'<div class="tilegrid jj-grid">'+bs.map(tileJJ).join('')+'</div>':listView?bs.map(bookRow).join(''):jjGallery(bs,title)):empty(ids.length?'篩選後沒有符合的書':'目前沒有書'),scope?'':bs.length?jlink('更多 ›',href('saved',id)):'');}
    if(tab==='read'){var done=privateList('finishedRead');m.innerHTML=jbox('已閱列表 <small>'+done.length+' 本</small>',done.length?done.map(id=>bookRow(by(id))).join(''):empty('讀完後可在書籍頁標為已讀。'));}
    else if(tab==='authors'){var authors=[...new Set(privateList('authorFollows').map(id=>by(id).author))];m.innerHTML=authors.map(name=>jbox(esc(name),BOOKS.filter(b=>b.author===name).map(bookRow).join(''))).join('')||jbox('收藏作者',empty('可在書籍頁收藏作者。'));}
    else if(tab==='lists'){
      m.innerHTML=jbox('我的書單',lib.groups.length?lib.groups.map(g=>'<div class="jj-group-row">'+jlink(esc(g.name)+' <small>'+g.books.length+' 本</small>',href('saved',g.id))+'<button class="jj-more" type="button" data-edit="'+esc(g.id)+'" aria-label="編輯 '+esc(g.name)+'">編輯</button></div>').join(''):empty('建立書單後，同一本書可以放進多個書單。'),'<button type="button" class="jj-more" id="newShelf">＋ 新增書單</button>');
    }else if(scope){var label=group?esc(group.name):{unsorted:'尚未分類',recent:'最近閱讀',later:'臨時書架'}[scope]||'全部藏書';m.innerHTML='<div class="jj-shelf-tools">'+jlink('‹ 收藏',href('saved'))+tools+'</div>'+row(label,all,scope)+(group?'<div class="jj-shelf-tools"><button class="jj-more" type="button" data-edit="'+esc(group.id)+'">編輯書單</button></div>':'');}
    else{
      var hasFilter=Object.keys(POOL.shan.FACETS).concat(['length','plus','minus']).some(k=>filters[k]?.length);
      m.innerHTML='<div class="jj-ann">'+(lib.books.length?jlink(lib.books.length+' 本收藏 ›',href('saved','all')):'<span>0 本收藏</span>'+jlink('到書山找書 ›','shan.html'))+'<button type="button" class="jj-more" id="addBooks">管理收藏</button></div>'+(hasFilter?'<div class="jj-active"><span>已套用篩選</span><button class="jj-more" type="button" id="shelfClear">清除</button></div>':'')+jbox('最近閱讀',recent.length?(listView?(sorted(recent).map(bookRow).join('')||empty('篩選後沒有符合的書')):jjGallery(sorted(recent),'最近閱讀')):empty('有閱讀紀錄後會出現在這裡。'),tools)+row('臨時書架',temp,'later',true)+(ungrouped.length?row('尚未分類',ungrouped,'unsorted'):'')+lib.groups.map(g=>row(esc(g.name),g.books,g.id)).join('')+'<div class="jj-shelf-tools"><button type="button" class="jj-more" id="newShelf">＋ 新增書單</button>'+jlink('查看書單 ›',href('lists'))+'</div>';
    }
    if(tab==='saved' && !scope && !window.NL_SERVER){
      const local=BOOKS.filter(b=>b.id.startsWith('local-'));
      if(!window.NL_SERVER)m.insertAdjacentHTML('afterbegin','<section class="jj-box"><div class="jj-head"><h2>本機書庫</h2><button type="button" class="btn primary" id="addLocal">匯入書籍</button></div><input type="file" id="localFile" accept=".txt,.epub" hidden><p class="quiet" id="localStatus" role="status">'+(local.length?'儲存在這個瀏覽器。':'可從裝置選擇 TXT 或 EPUB。')+'</p>'+local.filter(b=>!lib.books.includes(b.id)).map(bookRow).join('')+'</section>');
      const picker=m.querySelector('#localFile'), button=m.querySelector('#addLocal'), status=m.querySelector('#localStatus');
      button.onclick=()=>picker.click();
      picker.onchange=async()=>{
        const file=picker.files[0]; picker.value=''; if(!file)return;
        button.disabled=true; status.textContent='正在本機解析檔案…';
        try{
          const {book,duplicate}=await NovelLibrary.addFile(file);
          const lib=shelfState(); if(!lib.books.includes(book.id)) {lib.books.push(book.id);saveLibrary(lib);}
          draw();
          const msg=m.querySelector('#localStatus');
          if(msg)msg.textContent=(duplicate?'這本書已在書庫。':'匯入完成。')+(book.skippedImages?' 略過不支援、過大或不在 EPUB 內的圖片。':'');
        }catch(e){status.textContent=e.message||'無法匯入。';}
        finally{button.disabled=false;}
      };
    }
    m.insertAdjacentHTML('afterbegin',tabs);
    m.querySelector('#shelfView')?.addEventListener('click',()=>{listView=!listView;sv('rd.shelfview',listView?'list':'cover');draw();m.querySelector('#shelfView')?.focus();});
    m.querySelector('#shelfFilter')?.addEventListener('click',()=>filterForm(filters,state=>{filters=state;var u=new URLSearchParams;for(var [k,v] of Object.entries(state)){var s=Array.isArray(v)?v.join(','):typeof v==='boolean'?(v?'1':''):v;if(s)u.set(k,s);}sv('rd.shelf.filters',u.toString());draw();m.querySelector('#shelfFilter')?.focus();},{books:(scope?all:[...new Set(lib.books.concat(recent,temp))]).map(by).filter(Boolean)}));
    m.querySelector('#shelfClear')?.addEventListener('click',()=>{rm('rd.shelf.filters');filters=readFilters(new URLSearchParams,POOL.shan);draw();});
    m.querySelector('#newShelf')?.addEventListener('click',()=>editShelf(null,draw));m.querySelector('#addBooks')?.addEventListener('click',()=>addBooks(draw));
    m.querySelectorAll('[data-edit]').forEach(el=>el.onclick=()=>editShelf(shelfState().groups.find(g=>g.id===el.dataset.edit),draw));repairCovers(m);
  }
  window.addEventListener('pageshow',function(e){if(e.persisted)draw();});
  draw();
}

P.shelf=jjShelf;P.shan=function(m){jjDiscovery(m,'shan');};P.sea=function(m){jjDiscovery(m,'sea');};
P.book=function(m){
  window.addEventListener('pageshow',function(e){if(e.persisted)draw();});
  var b=by(qs('id'));if(!b){m.innerHTML=empty('找不到這本書')+'<a class="linkline" href="shan.html">回書山 '+svg('chev')+'</a>';return;}
  var reversed=false;
  function draw(){
    var s=shelfState(),g=s.groups.filter(x=>x.books.includes(b.id)),p=pos(b.id)||hist().find(x=>x.id===b.id);
    m.innerHTML='<div class="bookmast"><div class="tile bookart">'+tileFace(b)+'</div><div><p class="bookname">'+esc(b.title)+'</p><p class="bookmeta">'+esc(b.author)+'<br>'+esc(bookType(b)||b.cat)+'<br>'+esc(b.status)+' · '+wordsText(b)+'</p></div></div><div class="acts book-actions"><a class="btn primary" href="'+readerURL(b.id,p?p.ch:0,p&&p.p!=null?p.p:null)+'">'+(p?'繼續閱讀':'開始閱讀')+'</a><button type="button" class="btn ob" id="membership" aria-haspopup="dialog">'+(s.books.includes(b.id)?'管理收藏':'加入收藏')+'</button></div>'+(g.length?'<p class="book-members">所在書單：'+g.map(x=>esc(x.name)).join('、')+'</p>':'')+'<section class="book-section"><h2>簡介</h2><p>'+esc(b.summary)+'</p><ul class="synopsis-tags" aria-label="內容標籤">'+meta(b).tags.map(id=>'<li><a href="'+seaURL({plus:id},POOL[poolOf(b)].file)+'">'+esc(POOL[poolOf(b)].TM.get(id)[1])+'</a></li>').join('')+'</ul></section><section class="book-section"><div class="toc-head"><h2 id="contents">目錄</h2><div class="toc-order" role="group" aria-label="目錄順序"><button class="btn" type="button" data-reverse="false">正序</button><button class="btn" type="button" data-reverse="true">倒序</button></div></div><div id="chapters"></div></section>';
    var order=m.querySelector('.toc-order'),chapters=m.querySelector('#chapters');
    function drawToc(){
      var rows=b.chapters.map((c,i)=>'<a class="linkline" href="'+readerURL(b.id,i)+'">'+esc(c.title.replace('　',' '))+svg('chev')+'</a>');
      chapters.innerHTML=(reversed?rows.reverse():rows).join('');
      order.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String((btn.dataset.reverse==='true')===reversed)));
    }
    order.onclick=e=>{var btn=e.target.closest('[data-reverse]');if(btn){reversed=btn.dataset.reverse==='true';drawToc();}};drawToc();
    var control=document.createElement('div');control.className='book-local';
    var unFollow=privateList('authorFollows').find(id=>by(id).author===b.author);
    control.innerHTML=[['later','暫放書架','移出臨時書架'],['authorFollows','收藏作者','取消收藏作者'],['finishedRead','標為已讀','取消已讀']].filter(([k])=>k!=='later'||!s.books.includes(b.id)).map(([k,add,undo])=>'<button class="btn jj-chip" type="button" data-book-local="'+k+'">'+((k==='authorFollows'?unFollow:privateList(k).includes(b.id))?undo:add)+'</button>').join('')+'<p class="formissue" role="alert"></p>';
    control.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{var k=btn.dataset.bookLocal;try{togglePrivate(k,k==='authorFollows'&&unFollow?unFollow:b.id);draw();m.querySelector('[data-book-local="'+k+'"]')?.focus();}catch(e){control.querySelector('.formissue').textContent='無法儲存，請檢查瀏覽器的儲存設定。';}});
    if(!window.NL_SERVER&&b.id.startsWith('local-')){
      const remove=document.createElement('button'); remove.type='button'; remove.className='btn lk'; remove.textContent='從本機移除';
      remove.onclick=()=>confirmSheet('移除書籍','這只會移除本瀏覽器的書籍，不會刪除你選取的原始檔。',async()=>{await NovelLibrary.remove(b.id);rm('rd.pos.'+b.id);rm('rd.bm.'+b.id);location.href='index.html';},'移除');
      control.append(remove);
    }
    m.querySelector('.book-actions').after(control);m.querySelector('#membership').onclick=()=>membership(b,draw);repairCovers(m);
  }draw();
};
function settings(){
  var GAP={dense:0,mid:.8,loose:1.7},LS={n:'0',w:'.05em',x:'.1em'};
  var d=panel('設定','<div class="sheetbody" id="settings-body"></div>');
  var body=d.querySelector('.sheetbody');
  function seg(label,key,opts){return '<div class="setrow"><span class="lb">'+label+'</span><div class="seg" data-key="'+key+'">'+opts.map(o=>'<button class="btn opt" type="button" data-v="'+o[0]+'" aria-pressed="'+(String(S[key])===o[0])+'">'+o[1]+'</button>').join('')+'</div></div>';}
  function draw(focus){
    var y=body.scrollTop;
    body.innerHTML='<h3>外觀</h3>'+seg('主題','theme',[['paper','紙白'],['cream','米色'],['dark','深灰']])+seg('整體縮放','zoom',[['100','100'],['85','85'],['75','75'],['50','50']])+'<h3>閱讀偏好</h3>'+seg('頁面','mode',[['scroll','捲軸'],['paged','書頁']])+(S.mode==='paged'?seg('翻頁','turn',[['slide','連續'],['cover','覆蓋'],['curl','翻頁']]):'')+'<div class="setrow"><span class="lb">字級</span><div class="seg fs"><button class="btn opt" type="button" id="fd" aria-label="縮小字級"'+(S.fs===14?' disabled':'')+'>A−</button><span class="val">'+S.fs+'</span><button class="btn opt" type="button" id="fu" aria-label="放大字級"'+(S.fs===28?' disabled':'')+'>A+</button></div></div>'+seg('段距','gap',[['dense','密'],['mid','中'],['loose','鬆']])+seg('字距','ls',[['n','標準'],['w','寬'],['x','更寬']])+seg('字體','font',[['sans','黑體'],['serif','宋體']])+'<div class="prev" style="--fs:'+S.fs+'px;--gap:'+(S.fs*GAP[S.gap]).toFixed(1)+'px;--ls:'+LS[S.ls]+'"><p>這一行用來預覽字體、字級和字距。</p><p>這一行用來預覽段落間距。</p></div><p class="quiet">這些設定與閱讀頁共用。</p><p class="quiet"><a class="lk" href="settings.html">更多設定：文字簡繁、長亮、捲動速度、資料管理</a></p>';
    body.scrollTop=y;
    body.querySelectorAll('[data-v]').forEach(el=>el.onclick=()=>{var k=el.parentNode.dataset.key;S[k]=el.dataset.v;if(k==='theme'&&S.theme!=='dark')S.lastLight=S.theme;saveS();applyTheme();draw('[data-key="'+k+'"] [data-v="'+el.dataset.v+'"]');});
    body.querySelector('#fd').onclick=()=>{if(S.fs>14){S.fs--;saveS();draw(S.fs===14?'#fu':'#fd');}};
    body.querySelector('#fu').onclick=()=>{if(S.fs<28){S.fs++;saveS();draw(S.fs===28?'#fd':'#fu');}};
    if(focus)body.querySelector(focus)?.focus({preventScroll:true});
  }draw();
}
function dataKeys(){return Object.keys(rdStorage).filter(k=>k.startsWith('rd.'));}
function parseBackup(o){if(!o||o.app!=='novel-site'||!o.data||typeof o.data!=='object'||Array.isArray(o.data))throw Error();
  var data=Object.create(null);
  for(var [key,value] of Object.entries(o.data)){
    var k=key.startsWith('rd.')?key:key.startsWith('rdv2.')?'rd.'+key.slice(5):key.startsWith('rd.')?'rd.'+key.slice(3):'';
    if(!k||typeof value!=='string')throw Error();var v=JSON.parse(value);
    if(k==='rd.seed'||k==='rd.banner'||k==='rd.shelf.cfg')continue;
    if(k==='rd.library'){var lib=validLibrary(v);if(!lib)throw Error();value=JSON.stringify(lib);}
    else if(['rd.shelf','rd.q','rd.later','rd.authorFollows','rd.finishedRead'].includes(k)){if(!Array.isArray(v)||v.some(x=>typeof x!=='string'))throw Error();}
    else if(k==='rd.hist'){if(!Array.isArray(v)||v.some(x=>!x||typeof x.id!=='string'||!Number.isInteger(x.ch)||x.ch<0||!Number.isFinite(x.p)||x.p<0||!Number.isFinite(x.t)))throw Error();}
    else if(k==='rd.shelfview'){if(!['list','cover'].includes(v))throw Error();}
    else if(k==='rd.shelf.filters'){if(typeof v!=='string'||v.length>12000)throw Error();}
    else if(k==='rd.settings'){if(!v||typeof v!=='object'||Array.isArray(v))throw Error();value=JSON.stringify(cleanS(v));}
    else if(k==='rd.lastBookBackup'){if(!Number.isSafeInteger(v)||v<0)throw Error();}
    else if(k==='rd.nick'){if(typeof v!=='string')throw Error();value=JSON.stringify(v.trim().slice(0,12));}
    else if(/^rd\.(pos|bm)\.[a-z0-9_-]+$/.test(k)){if(!v||!Number.isInteger(v.ch)||v.ch<0||!Number.isFinite(v.p)||v.p<0)throw Error();}
    else throw Error();
    data[k]=value;
  }
  return data;
}
function confirmSheet(title,description,action,label){
  var d=panel(title,'<div class="sheetbody"><p>'+description+'</p><p class="formissue" role="alert"></p></div><div class="sheetfoot"><button type="button" class="btn primary" id="confirmAction">'+esc(label||title)+'</button></div>');
  d.querySelector('#confirmAction').onclick=async e=>{const btn=e.currentTarget;btn.disabled=true;try{await action();d.close();}catch(e){issue(d,'儲存未完成，請檢查瀏覽器的儲存設定。');}finally{btn.disabled=false;}};
}
P.me=function(m){
  var t=qs('t');
  var reversed=false;
  function draw(){
    var s=shelfState(),h=hist(),marks=BOOKS.filter(b=>bm(b.id)).sort((a,b)=>(bm(b.id).t||0)-(bm(a.id).t||0));
    if(t==='hist'||t==='bm'){
      m.innerHTML='<a class="linkline" href="me.html">'+svg('back')+' 返回書友</a><div class="collection-head"><h2>'+(t==='hist'?'閱讀紀錄':'我的書籤')+'</h2>'+(t==='hist'&&h.length?'<button type="button" class="btn lk" id="clearHistory">清除紀錄</button>':'')+'</div>'+(t==='hist'?(h.map(x=>'<a class="record" href="'+readerURL(x.id,x.ch,x.p)+'"><strong>'+esc(by(x.id).title)+'</strong><span>'+esc(by(x.id).chapters[x.ch].title.replace('　',' '))+' · '+esc(stamp(x.t))+'</span>'+svg('chev')+'</a>').join('')||empty('目前沒有閱讀紀錄')):(marks.map(b=>{var k=bm(b.id);return '<div class="mark-row"><a class="record" href="'+readerURL(b.id,k.ch,k.p)+'"><strong>'+esc(b.title)+'</strong><span>'+esc(b.chapters[k.ch].title.replace('　',' '))+' · 第 '+(k.p+1)+' 段</span></a><button type="button" class="btn lk" data-delete="'+esc(b.id)+'" aria-label="刪除書籤 '+esc(b.title)+'">刪除</button></div>';}).join('')||empty('目前沒有書籤')))+'<p class="quiet">閱讀紀錄與書籤只儲存在這個瀏覽器。</p>';
      var clear=m.querySelector('#clearHistory');if(clear)clear.onclick=()=>confirmSheet('清除閱讀紀錄','會清除這個瀏覽器裡的閱讀紀錄。',()=>{rdStorage.removeItem('rd.hist');draw();});
      m.querySelectorAll('[data-delete]').forEach(el=>el.onclick=()=>confirmSheet('刪除書籤','移除「'+esc(by(el.dataset.delete).title)+'」的書籤。',()=>{rdStorage.removeItem('rd.bm.'+el.dataset.delete);draw();}));return;
    }
    var nick=ld('rd.nick','');nick=typeof nick==='string'&&nick.trim()?nick.trim().slice(0,12):'訪客讀者';
    m.innerHTML='<div class="profile"><div class="avatar" aria-hidden="true">'+svg('me')+'</div><div><strong>'+esc(window.NL_SERVER?(window.NLC&&window.NLC.user?window.NLC.user.username:nick):nick)+'</strong><p>'+(window.NL_SERVER?'雲端書庫帳號 · 進度與設定已加密同步':'本機訪客 · 尚未提供登入或跨裝置同步')+'</p></div>'+(window.NL_SERVER?'<a class="btn lk" href="'+(document.documentElement.dataset.nlAdmin?'admin.html':'login.html')+'">'+(document.documentElement.dataset.nlAdmin?'站務':'帳號')+'</a>':'<button type="button" class="btn lk" id="rename">改名</button>')+'</div><section class="me-group"><h2>閱讀資料</h2><a class="linkline" href="me.html?t=hist"><span>閱讀紀錄</span><small>'+h.length+' 筆</small>'+svg('chev')+'</a><a class="linkline" href="me.html?t=bm"><span>我的書籤</span><small>'+marks.length+' 筆</small>'+svg('chev')+'</a><a class="linkline" href="index.html"><span>我的藏書</span><small>'+s.books.length+' 本</small>'+svg('chev')+'</a></section><section class="me-group"><h2>本機資料</h2><button type="button" class="linkline" id="export"><span>匯出備份</span>'+svg('chev')+'</button><button type="button" class="linkline" id="import"><span>匯入備份</span>'+svg('chev')+'</button><input type="file" id="importFile" accept="application/json,.json" hidden><a class="linkline" href="settings.html"><span>更多設定</span><small>簡繁・長亮・捲動速度</small>'+svg('chev')+'</a><a class="linkline" href="about.html"><span>關於與說明</span>'+svg('chev')+'</a><p class="quiet">書庫與閱讀資料只保存在此瀏覽器。請定期匯出備份，並保留原始檔案。</p></section>';
    if(window.NL_SERVER){
      m.querySelector('#import')?.remove();m.querySelector('#importFile')?.remove();m.querySelector('#export')?.remove();
      const info=m.querySelector('.me-group:last-child .quiet');
      if(info)info.textContent='閱讀資料會加密同步；請保留解鎖密碼與復原碼。登出或清除瀏覽器資料後需要重新解鎖。';
      m.querySelector('.profile div p').textContent='共用書庫帳號 · 閱讀資料加密同步';
      return;
    }
    if(BOOKS.some(b=>b.fingerprint)&&Date.now()-ld('rd.lastBookBackup',0)>14*24*60*60*1000){const note=document.createElement('p');note.className='quiet';note.textContent='請定期匯出書庫。清除瀏覽器資料後，備份可以協助還原。';m.querySelector('#export').before(note);}
    var rename=m.querySelector('#rename');if(rename)rename.onclick=()=>{
      var d=panel('修改暱稱','<form class="sheetform"><div class="sheetbody"><label class="field">暱稱<input required maxlength="12" name="nick" value="'+esc(nick)+'"></label><p class="formissue" role="alert"></p></div><div class="sheetfoot"><button type="submit" class="btn primary">儲存</button></div></form>');
      d.querySelector('form').onsubmit=e=>{e.preventDefault();var v=e.target.elements.nick.value.trim();if(!v)return issue(d,'請輸入暱稱');try{rdStorage.setItem('rd.nick',JSON.stringify(v));}catch(e){return issue(d,'無法儲存');}d.close();draw();};
    };
    m.querySelector('#export').onclick=async()=>{
      try{var data=Object.fromEntries(dataKeys().map(k=>[k,rdStorage.getItem(k)]));var books=await NovelLibrary.list();var a=document.createElement('a');const file=new Blob([JSON.stringify({app:'novel-site',v:4,data,books})],{type:'application/json'});if(file.size>96*1024*1024)throw Error('書庫超過單次備份上限（96 MiB）。');a.href=URL.createObjectURL(file);a.download='novel-site-backup.json';document.body.appendChild(a);a.click();a.remove();sv('rd.lastBookBackup',Date.now());setTimeout(()=>URL.revokeObjectURL(a.href),2000);}catch(e){panel('無法匯出','<div class="sheetbody"><p>'+esc(e.message || '請確認瀏覽器允許存取本機資料。')+'</p></div>');}
    };
    var f=m.querySelector('#importFile');m.querySelector('#import').onclick=()=>f.click();
    f.onchange=async()=>{
      var file=f.files[0];f.value='';if(!file)return;
      var input,books=null,incoming;
      try{
        if(file.size>96*1024*1024)throw Error();
        input=JSON.parse(await file.text());
        if(input.v===4)books=NovelLibrary.validateBackupBooks(input.books);
        else if(input.v!==3)throw Error();
        if(!input?.data)throw Error();
        const saved=BOOKS.slice();
        try{
          if(books)BOOKS.splice(0,BOOKS.length,...saved.filter(b=>!b.fingerprint),...books);
          incoming=parseBackup(input);
        }finally{BOOKS.splice(0,BOOKS.length,...saved);}
      }catch(e){panel('無法匯入','<div class="sheetbody"><p>檔案格式不符或超過 96 MiB。請選擇由小說站匯出的備份檔。</p></div>');return;}
      const desc=books?'這會取代本機書籍和閱讀資料。請先匯出目前資料，以免覆蓋後無法找回。':'這份舊版備份不含書籍，匯入會取代書架和閱讀資料，但保留裝置上的書籍。';
      confirmSheet('匯入備份',desc,async()=>{
        const prior=dataKeys().map(k=>[k,rdStorage.getItem(k)]);
        try{
          prior.forEach(([k])=>rdStorage.removeItem(k));
          Object.entries(incoming).forEach(([k,v])=>rdStorage.setItem(k,v));
          if(books)await NovelLibrary.replaceBooks(books);
        }catch(e){
          dataKeys().forEach(k=>rdStorage.removeItem(k));
          prior.forEach(([k,v])=>rdStorage.setItem(k,v));
          throw e;
        }
        S=cleanS(ld('rd.settings',DEF));applyTheme();draw();
      },'確認匯入');
    };
  }draw();
};
window.V2={shell:function(name){applyTheme(true);document.getElementById('wrap').dataset.page=name;shell(name);document.getElementById('gear').disabled=true;},run:function(name){
  // Cloud pages paint a shell before the account snapshot is decrypted.
  S=cleanS(ld('rd.settings',DEF));
  applyTheme();document.getElementById('wrap').dataset.page=name;var m=shell(name);applyTheme();P[name](m);
}};
})();

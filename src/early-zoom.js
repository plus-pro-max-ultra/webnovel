(function(){
  // A same-tab hint for the first paint only; hydrated account settings win.
  var key='nl.paint.zoom', allowed=['100','85','75','50'];
  function read(){try{var v=sessionStorage.getItem(key);return allowed.indexOf(v)<0?null:v;}catch(_){return null;}}
  function save(v){if(allowed.indexOf(v)>=0)try{sessionStorage.setItem(key,v);}catch(_){} }
  function clear(){try{sessionStorage.removeItem(key);}catch(_){} }
  window.NLZoom={read:read,save:save,clear:clear};
  var v=read();if(!v)return;
  var root=document.documentElement,n=Number(v);
  root.style.zoom=v+'%';
  root.style.setProperty('--zcap',(56000/n)+'px');
  root.style.setProperty('--nl-prompt-zoom',(10000/n)+'%');
  root.style.setProperty('--nl-boot-viewport',(10000/n)+'dvh');
})();

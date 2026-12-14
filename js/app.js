/* News Watch: reads data/index.json and one month file at a time, shows the stories newest day first.
   The daily update only adds items to the JSON files; this page never writes anything back. */
'use strict';
var SECTIONS=[['all','All'],['business','Business'],['health','Health research'],['nuskin','Nu Skin'],['industry','Industry']];
var LABEL={business:'Business',health:'Health research',nuskin:'Nu Skin',industry:'Industry'};
var BLOCK={business:'#e3120b',health:'#2f6b45',nuskin:'#5a4a7a',industry:'#8a5a1c'};
var NONE={
 business:'No business stories yet. They appear when there is news worth bringing up.',
 health:'No health research yet. It appears when a new study is worth your time.',
 nuskin:'No Nu Skin stories yet. They only appear when the company has news.',
 industry:'No industry stories yet. They only appear when there is direct selling news.'};
var KIND={plan:'Plan, not final',study:'Study'};
var DATA_CACHE='news-data',CHIP_KEY='news-chip';
var WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
var MO=['January','February','March','April','May','June','July','August','September','October','November','December'];
var S={index:null,items:[],loaded:0,busy:false,more:false,err:'',errCode:'',note:'',moreErr:'',chip:'all',at:0};/* at: when load() last ran */
var IMG={};/* item id -> 1 when the fallback photo is showing, 2 when only the colour block is left */

/* ---------- small helpers ---------- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function str(v){return v==null?'':String(v).trim()}
function safeUrl(u){u=str(u);if(!/^https?:\/\//i.test(u))return '';try{new URL(u)}catch(e){return ''}return u}
function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
var TT=0;
function toast(m){var t=document.getElementById('toast');t.textContent=m;t.classList.add('on');clearTimeout(TT);TT=setTimeout(function(){t.classList.remove('on')},Math.min(7000,2000+m.length*40))}
function deviceName(){var u=navigator.userAgent;if(/iPad/.test(u)||(/Macintosh/.test(u)&&navigator.maxTouchPoints>1))return 'iPad';if(/iPhone/.test(u))return 'iPhone';return 'device'}

/* ---------- dates: everything is shown in Jakarta time (UTC+7, no daylight saving) ---------- */
function jkt(ms){return new Date(ms+7*3600e3)}/* read it with the getUTC… methods */
function todayJkt(){return jkt(Date.now()).toISOString().slice(0,10)}
function parseDay(d){var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(str(d));return m?new Date(Date.UTC(+m[1],+m[2]-1,+m[3])):null}
function dayDiff(a,b){var x=parseDay(a),y=parseDay(b);return x&&y?Math.round((x-y)/864e5):0}
function shortDay(d){return WD[d.getUTCDay()].slice(0,3)+' '+d.getUTCDate()+' '+MO[d.getUTCMonth()].slice(0,3)}
function dayTitle(day){
 var diff=dayDiff(todayJkt(),day),d=parseDay(day);
 if(diff===0)return 'Today';if(diff===1)return 'Yesterday';
 return WD[d.getUTCDay()]+' '+d.getUTCDate()+' '+MO[d.getUTCMonth()]+(d.getUTCFullYear()!==+todayJkt().slice(0,4)?' '+d.getUTCFullYear():'')}
function updatedLine(iso){
 var t=Date.parse(str(iso));if(isNaN(t))return '';
 var d=jkt(t);return 'Updated '+shortDay(d)+', '+String(d.getUTCHours()).padStart(2,'0')+':'+String(d.getUTCMinutes()).padStart(2,'0')}
function pubDate(p){var d=parseDay(p);return d?d.getUTCDate()+' '+MO[d.getUTCMonth()].slice(0,3):''}

/* ---------- loading: network first, the copy saved on this device when there is no connection ---------- */
function fail(code){var e=new Error(code);e.code=code;return e}
function saveCopy(path,text){if(!window.caches)return;caches.open(DATA_CACHE).then(function(c){return c.put(path,new Response(text,{headers:{'Content-Type':'application/json'}}))}).catch(function(){})}
function readCopy(path){if(!window.caches)return Promise.resolve(null);return caches.open(DATA_CACHE).then(function(c){return c.match(path)}).then(function(r){return r?r.text():null}).catch(function(){return null})}
function parse(text){try{return JSON.parse(text)}catch(e){throw fail('damaged')}}
function fromSaved(path,code){
 return readCopy(path).then(function(t){if(t==null)throw fail(code);return {json:parse(t),cached:true}})}
function getJSON(path){
 return fetch(path,{cache:'no-store'}).then(function(r){
  if(!r.ok)return fromSaved(path,'http');/* server error (404, 5xx): the saved copy if there is one */
  var cached=r.headers.get('X-News-Cache')==='1';/* sw.js marks answers it took from the saved copy */
  return r.text().then(function(t){var j=parse(t);if(!cached)saveCopy(path,t);return {json:j,cached:cached}})
 },function(){
  /* no connection and no service worker to answer: read the saved copy directly */
  return fromSaved(path,navigator.onLine===false?'offline':'net')})}
function why(e){
 var c=e&&e.code;
 if(c==='damaged')return 'The news file is damaged, so nothing could be shown. The next morning update should fix it.';
 if(c==='offline')return "You're offline and there is no copy saved on this "+deviceName()+" yet. Connect to the internet and try Refresh.";
 return "Couldn't load the news. Check your connection and try Refresh."}
function cachedNote(){return navigator.onLine===false?"You're offline. Showing the copy saved on this "+deviceName()+'.':"Couldn't reach the news server. Showing the copy saved on this "+deviceName()+'.'}

function cleanItem(x){
 if(!x||typeof x!=='object')return null;
 var o={id:str(x.id),day:str(x.day),section:str(x.section).toLowerCase(),headline:str(x.headline),summary:str(x.summary),who:str(x.who),line:str(x.line),
  source:str(x.source),url:safeUrl(x.url),published:str(x.published),kind:str(x.kind).toLowerCase(),img:safeUrl(x.img),img_fallback:safeUrl(x.img_fallback),img_credit:str(x.img_credit),added:str(x.added)};
 if(!o.id||!o.headline||!parseDay(o.day)||!LABEL[o.section])return null;
 return o}
function addItems(list){
 var seen={};S.items.forEach(function(x){seen[x.id]=1});
 list.forEach(function(x){var o=cleanItem(x);if(o&&!seen[o.id]){seen[o.id]=1;S.items.push(o)}});
 /* newest day first; within a day in the order the update wrote them (01 is the lead story) */
 S.items.sort(function(a,b){return b.day.localeCompare(a.day)||a.id.localeCompare(b.id)})}
function readMonth(m){
 return getJSON('data/'+m+'.json').then(function(r){
  if(!r.json||!Array.isArray(r.json.items))throw fail('damaged');
  return r})}

function load(){
 if(S.busy)return;
 var again=S.at>0;/* a Refresh or reload after the first try */
 S.busy=true;S.at=Date.now();S.err='';S.errCode='';S.moreErr='';busyIcon(true);
 var cached=false,first=!S.index,want=Math.max(1,S.loaded);/* keep the months already opened with Show earlier */
 if(first)render();
 getJSON('data/index.json').then(function(r){
  var j=r.json;cached=r.cached;
  if(!j||!Array.isArray(j.months))throw fail('damaged');
  var months=j.months.map(str).filter(function(m){return /^\d{4}-\d{2}$/.test(m)});
  months.sort().reverse();
  var idx={updated:str(j.updated),months:months};
  var pick=months.slice(0,want);
  return Promise.all(pick.map(readMonth)).then(function(rs){
   var items=[];rs.forEach(function(m){if(m.cached)cached=true;items=items.concat(m.json.items)});
   return {idx:idx,items:items,n:pick.length}})
 }).then(function(res){
  var hadUpdated=S.index&&S.index.updated;
  S.index=res.idx;S.items=[];S.loaded=res.n;addItems(res.items);
  S.note=cached?cachedNote():'';
  if(!first&&!cached)toast(hadUpdated===res.idx.updated?'Up to date.':'Updated.');
  else if(again&&cached&&navigator.onLine===false)toast('Still offline.');
 }).catch(function(e){
  S.err=why(e);S.errCode=e.code||'';
  if(S.index&&e.code!=='damaged'){S.note='';toast(e.code==='offline'?'Still offline.':S.err)}/* keep showing what is already on screen */
  else if(again&&e.code==='offline')toast('Still offline.');
 }).then(function(){S.busy=false;busyIcon(false);render()})}

function loadMore(){
 if(S.more||!S.index||S.loaded>=S.index.months.length)return;
 S.more=true;S.moreErr='';render();
 readMonth(S.index.months[S.loaded]).then(function(r){
  S.loaded++;addItems(r.json.items);
  if(r.cached&&!S.note)S.note=cachedNote();
 }).catch(function(e){
  S.moreErr=e.code==='damaged'?'The file for that month is damaged, so it could not be shown. The next morning update should fix it.':"Couldn't load the earlier stories. Check your connection and try again.";
 }).then(function(){S.more=false;render()})}

/* ---------- drawing ---------- */
var IC={
 copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="1"/><path d="M15.5 8.5v-3a1 1 0 0 0-1-1h-9a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/>'};
function icon(n){return '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+IC[n]+'</svg>'}
function busyIcon(on){var b=document.getElementById('refresh');b.classList.toggle('busy',on);b.setAttribute('aria-busy',on?'true':'false')}

function photo(x){
 var st=IMG[x.id]||0;
 if(st===0&&!x.img)st=x.img_fallback?1:2;
 if(st===1&&!x.img_fallback)st=2;
 var src=st===0?x.img:st===1?x.img_fallback:'';
 var cls='ph'+(st===1?' fb':'')+(st===2?' solid':'');
 return '<div class="'+cls+'" data-id="'+esc(x.id)+'">'+
  (src?'<img src="'+esc(src)+'" alt="'+esc(x.headline)+'" referrerpolicy="no-referrer" loading="lazy" decoding="async">':'')+
  (KIND[x.kind]?'<span class="badge">'+KIND[x.kind]+'</span>':'')+
  (x.img_credit?'<span class="credit">Photo: '+esc(x.img_credit)+'</span>':'')+
  '<h3>'+esc(x.headline)+'</h3></div>'}
function card(x){
 var h='<article class="card" style="--c:var(--c-'+x.section+');--cb:'+BLOCK[x.section]+'">'+
  '<div class="ctop"><span class="sec">'+LABEL[x.section]+'</span>'+(x.source?'<span class="src">'+esc(x.source)+'</span>':'')+'</div>'+
  photo(x)+'<div class="body">';
 if(x.summary)h+='<p class="sum">'+esc(x.summary)+'</p>';
 if(x.line)h+='<div class="use"><small>Use it with'+(x.who?' <b>'+esc(x.who)+'</b>':'')+'</small><q lang="id">'+esc(x.line)+'</q>'+
  '<div class="use-foot"><button class="copy" data-a="copy" data-id="'+esc(x.id)+'" aria-label="Copy this line">'+icon('copy')+'Copy</button></div></div>';
 h+='</div>';
 var pd=pubDate(x.published);
 if(x.url||pd)h+='<div class="cfoot">'+(x.url?'<a class="read" href="'+esc(x.url)+'" target="_blank" rel="noopener"><span>Read at '+esc(x.source||'the source')+'</span>&nbsp;↗</a>':'<span></span>')+(pd?'<span class="date">'+pd+'</span>':'')+'</div>';
 return h+'</article>'}

function header(){
 var u=document.getElementById('upd'),s=document.getElementById('stale');
 u.textContent=S.index?updatedLine(S.index.updated)||' ':S.busy?'Loading…':' ';
 var newest=S.items.length?S.items[0].day:'';
 if(newest&&dayDiff(todayJkt(),newest)>2){s.textContent='No new stories since '+shortDay(parseDay(newest))+'. The morning update may have stopped.';s.hidden=false}
 else s.hidden=true}
function chips(){
 var n={all:S.items.length};S.items.forEach(function(x){n[x.section]=(n[x.section]||0)+1});
 document.getElementById('chips').innerHTML=SECTIONS.map(function(c){
  return '<button class="chip" data-a="chip" data-v="'+c[0]+'" aria-pressed="'+(S.chip===c[0])+'">'+c[1]+(S.index?' <b>'+(n[c[0]]||0)+'</b>':'')+'</button>'}).join('');
 /* keep the selected chip in view (it can be off to the right after a reload) */
 var bar=document.getElementById('chips'),sel=bar.querySelector('[aria-pressed=true]');
 if(sel){var l=sel.getBoundingClientRect().left-bar.getBoundingClientRect().left+bar.scrollLeft,r=l+sel.offsetWidth;if(l<bar.scrollLeft)bar.scrollLeft=l;else if(r>bar.scrollLeft+bar.clientWidth)bar.scrollLeft=r-bar.clientWidth}}

function feed(){
 if(!S.index){
  if(S.err)return '<div class="msg"><p>'+esc(S.err)+'</p>'+(S.errCode==='damaged'?'':'<button class="btn" data-a="refresh">Refresh</button>')+'</div>';
  return '<div class="skel" role="img" aria-label="Loading the news"></div>'}
 var h='';
 if(S.err)h+='<p class="note bad" role="alert">'+esc(S.err)+'</p>';
 if(S.note)h+='<p class="note">'+esc(S.note)+'</p>';
 if(!S.items.length&&S.loaded>=S.index.months.length)return h+'<div class="msg"><p>No stories yet. The first morning update adds them.</p></div>';
 var list=S.chip==='all'?S.items:S.items.filter(function(x){return x.section===S.chip});
 if(!list.length)h+='<div class="msg"><p>'+esc(S.chip==='all'?'No stories in this month yet.':NONE[S.chip])+'</p></div>';
 var days=[],by={};
 list.forEach(function(x){if(!by[x.day]){by[x.day]=[];days.push(x.day)}by[x.day].push(x)});
 days.forEach(function(d){
  var c=by[d].length;
  h+='<section class="day"><div class="dayh"><h2>'+esc(dayTitle(d))+'</h2><span>'+c+(c===1?' story':' stories')+'</span></div>'+by[d].map(card).join('')+'</section>'});
 h+='<div class="end">';
 if(S.moreErr)h+='<p class="note bad" role="alert" style="text-align:left">'+esc(S.moreErr)+'</p>';
 if(S.loaded<S.index.months.length)h+='<button class="btn wide" data-a="more"'+(S.more?' disabled':'')+'>'+(S.more?'Loading…':S.moreErr?'Try again':'Show earlier')+'</button>';
 else if(list.length)h+="<p>That's everything so far.</p>";
 return h+'</div>'}

function render(){header();chips();document.getElementById('main').innerHTML=feed()}

/* ---------- photos: article photo, then the free fallback photo, then a block in the section colour ---------- */
function onImgError(e){
 var img=e.target;if(!img||img.tagName!=='IMG')return;
 var ph=img.closest('.ph');if(!ph)return;
 var id=ph.getAttribute('data-id'),x=S.items.filter(function(i){return i.id===id})[0];if(!x)return;
 var st=IMG[id]||(ph.classList.contains('fb')?1:0);
 if(st===0&&x.img_fallback&&x.img_fallback!==x.img){IMG[id]=1;ph.classList.add('fb');img.src=x.img_fallback;return}
 IMG[id]=2;ph.classList.remove('fb');ph.classList.add('solid');img.remove()}

/* ---------- copying the Indonesian line ---------- */
function copyText(t){
 if(navigator.clipboard&&navigator.clipboard.writeText)return navigator.clipboard.writeText(t);
 return new Promise(function(ok,no){
  var a=document.createElement('textarea');a.value=t;a.setAttribute('readonly','');a.style.cssText='position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(a);a.select();var done=false;try{done=document.execCommand('copy')}catch(e){}a.remove();done?ok():no()})}

/* ---------- taps ---------- */
function topOfFeed(){
 /* after switching chips, bring the first card up under the sticky chips if the page was scrolled past them */
 var c=document.getElementById('chips'),y=document.querySelector('.mast').offsetHeight+parseFloat(getComputedStyle(c).marginTop||0);
 if(window.scrollY>y)window.scrollTo(0,y)}
document.addEventListener('click',function(e){
 var b=e.target.closest('[data-a]');if(!b)return;
 var a=b.getAttribute('data-a');
 if(a==='refresh')load();
 else if(a==='more')loadMore();
 else if(a==='chip'){S.chip=b.getAttribute('data-v');lsSet(CHIP_KEY,S.chip);render();topOfFeed()}
 else if(a==='copy'){
  var id=b.getAttribute('data-id'),x=S.items.filter(function(i){return i.id===id})[0];if(!x)return;
  copyText(x.line).then(function(){toast('Copied')},function(){toast("Couldn't copy. Press and hold the text to copy it.")})}});
document.addEventListener('error',onImgError,true);
window.addEventListener('online',function(){if(S.note||S.err)load()});
/* the iPhone keeps a Home Screen app alive for hours, so reload when it comes back after 30 minutes (the morning open shows the new day) */
document.addEventListener('visibilitychange',function(){if(!document.hidden&&Date.now()-S.at>30*60e3)load()});

/* ---------- start ---------- */
(function(){
 var c=lsGet(CHIP_KEY);if(c&&SECTIONS.some(function(s){return s[0]===c}))S.chip=c;
 load();
 if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').catch(function(){});
})();

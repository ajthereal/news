/* News Watch offline shell. The app files are kept so it opens without a connection (bump V when any file changes).
   data/*.json: network first; when there is no connection the saved copy is returned, marked with X-News-Cache: 1
   so the page can say it is showing the saved copy. Photos from other sites are never cached here. */
var V='news-v2',DATA='news-data';/* version: bump V together with the ?v= in FILES below and in index.html (css and js) */
var FILES=['./','index.html','css/app.css?v=2','js/app.js?v=2','manifest.webmanifest','icons/icon-192.png','icons/apple-touch-icon.png'];/* version: bump the ?v= together with V above and the ?v= in index.html */
self.addEventListener('install',function(e){e.waitUntil(caches.open(V).then(function(c){return c.addAll(FILES.map(function(f){return new Request(f,{cache:'reload'})}))})/* reload: skip the browser cache so an update never stores old files */.then(function(){return self.skipWaiting()}))});
self.addEventListener('activate',function(e){e.waitUntil(caches.keys().then(function(k){return Promise.all(k.filter(function(x){return x!==V&&x!==DATA}).map(function(x){return caches.delete(x)}))}).then(function(){return self.clients.claim()}))});
function fromCopy(key,orElse){/* orElse: what to answer when there is no saved copy (default: a network error) */
 return caches.open(DATA).then(function(c){return c.match(key)}).then(function(h){
  if(!h)return orElse||Response.error();
  return h.text().then(function(t){return new Response(t,{status:200,headers:{'Content-Type':'application/json','X-News-Cache':'1'}})})})}
self.addEventListener('fetch',function(e){
 var u=new URL(e.request.url);
 if(e.request.method!=='GET'||u.origin!==location.origin)return;
 if(/\/data\/[^/]+\.json$/.test(u.pathname)){
  var key=u.origin+u.pathname;
  e.respondWith(fetch(e.request).then(function(r){
   if(!r.ok)return fromCopy(key,r);/* server error (404, 5xx): the saved copy if there is one, else the error itself */
   var c=r.clone();caches.open(DATA).then(function(x){return x.put(key,c)});
   return r},function(){return fromCopy(key)}));
  return}
 /* the page itself: network first so a new version shows up, the saved one when offline */
 if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).then(function(r){if(r.ok){var c=r.clone();caches.open(V).then(function(x){x.put('index.html',c)})}return r}).catch(function(){return caches.match('index.html')}));return}
 e.respondWith(caches.match(e.request).then(function(h){return h||fetch(e.request)}))});

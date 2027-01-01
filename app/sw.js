const CACHE='boarding-app-v4.11';
const files=['./','./index.html','./style.css','./app.webmanifest','./assets/Onest.ttf','./assets/park.svg','./assets/icon-192.png','./assets/icon-512.png',
 ...['zip','pdf','icons','model','app','heatmap','finance','forms','storage','sync','reports','motion','agenda','range','booking','alerts','picker','cards','actions'].map(n=>'./'+n+'.js')];
const known=new Set(files.map(n=>new URL(n,self.location.href).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(files.map(file=>new Request(file,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('boarding-app-')&&key!==CACHE)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url);url.search='';url.hash='';
 if(!known.has(url.href))return;
 e.respondWith(caches.open(CACHE).then(async c=>(await c.match(url.href))||fetch(e.request)))
});

const V='wird-v4';const PAGES='wird-mushaf-pages-v1';const FILES=["./","index.html","app.js","app.css","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!==PAGES).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==self.location.origin)return;
if(u.pathname.indexOf('/mushaf/')!==-1){e.respondWith(caches.open(PAGES).then(c=>c.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).then(r=>{if(r&&r.ok){c.put(e.request,r.clone()).catch(()=>{})}return r}))));return}
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).catch(()=>caches.match('index.html'))))});

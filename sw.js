const V="wird-v30";const FILES=["./","index.html","app.js","app.css","amiri-quran.woff2","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png"];
const NEED=['./','index.html','app.js','app.css'];
async function grab(c,u,force){for(let i=0;i<3;i++){try{const r=await fetch(new Request(u,force?{cache:'reload'}:{}));if(!r||!r.ok)throw new Error(u);await c.put(u,r);return true}catch(e){}}return false}
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);const need=FILES.filter(u=>NEED.indexOf(u)>=0);const rest=FILES.filter(u=>NEED.indexOf(u)<0);
const got=await Promise.all(need.map(u=>grab(c,u,true)));if(got.indexOf(false)>=0)throw new Error('install');
await Promise.all(rest.map(u=>grab(c,u,false)));await self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==self.location.origin)return;
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).catch(()=>caches.match('index.html'))))});

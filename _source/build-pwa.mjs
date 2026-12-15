// Resolve esbuild locally (npm i esbuild) or from a globally installed copy.
let build;
try { ({ build } = await import('esbuild')); }
catch { ({ build } = await import('/usr/lib/node_modules/tsx/node_modules/esbuild/lib/main.js')); }
import fs from 'fs';
const V = 'wird-v30'; // نسخة الكاش والـ service worker، تتغيّر مع كل نشرة.
const r = await build({
  entryPoints: ['src/main.tsx'], bundle: true, minify: true, write: false, outdir: 'out',
  format: 'iife', target: ['es2020'], jsx: 'automatic',
  alias: { '@instinct/files': './shim/kit.tsx' },
  loader: { '.woff2': 'dataurl', '.jpg': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"' }, nodePaths: ['node_modules'],
});
let js = '', css = '';
for (const f of r.outputFiles) { if (f.path.endsWith('.js')) js = f.text; else if (f.path.endsWith('.css')) css = f.text; }
js += `\n;if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){var hadSW=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',function(){if(hadSW&&!window.__r){window.__r=1;location.reload()}hadSW=true});window.addEventListener('load',function(){navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(function(reg){var check=function(){try{reg.update().catch(function(){})}catch(e){}};check();setTimeout(check,20000);setTimeout(check,120000);document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')check()});window.addEventListener('focus',check);setInterval(check,1800000)}).catch(function(){})})}`;
fs.rmSync('pwa',{recursive:true,force:true}); fs.mkdirSync('pwa');
// Keep the embedded face first. Same-origin backup covers WebViews that reject data: fonts.
const inline = 'data:font/woff2;base64,' + fs.readFileSync('src/fonts/amiri-quran.woff2').toString('base64');
const at = css.indexOf(inline);
if (at < 0) throw new Error('Missing inline Amiri Quran font');
const afterSrc = css.indexOf(';', at + inline.length);
if (afterSrc < 0) throw new Error('Malformed Amiri Quran font declaration');
css = css.slice(0, afterSrc) + ',url(./amiri-quran.woff2) format("woff2")' + css.slice(afterSrc);
fs.copyFileSync('src/fonts/amiri-quran.woff2', 'pwa/amiri-quran.woff2');
fs.writeFileSync('pwa/app.js', js); fs.writeFileSync('pwa/app.css', css);
for (const f of fs.readdirSync('pwa-src')) fs.copyFileSync('pwa-src/'+f, 'pwa/'+f);
fs.writeFileSync('pwa/index.html', `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#1f4d43">
<meta name="app-version" content="${V}">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="وردك اليومي">
<title>وردك اليومي</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="stylesheet" href="app.css?v=${V}"></head>
<body><div id="root"></div><script src="app.js?v=${V}"></script></body></html>`);
fs.writeFileSync('pwa/manifest.webmanifest', JSON.stringify({
  name: 'وردك اليومي', short_name: 'وردك', description: 'قرآن وأذكار وتسبيح، صدقة جارية',
  lang: 'ar', dir: 'rtl', start_url: './index.html', scope: './', id: './index.html',
  display: 'standalone', orientation: 'portrait', background_color: '#ffffff', theme_color: '#1f4d43',
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 1));
const files = ['./','index.html','app.js','app.css','amiri-quran.woff2','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
// نزول النسخة الجديدة ما يتلغيش لو ملف واحد (أيقونة مثلًا) فشل مرة واحدة: بنعيد المحاولة،
// والملفات الأساسية بس هي اللي توقف التنزيل لو فشلت. الأيقونات والخط بنجيبهم من كاش
// المتصفح لو موجود، فالتحديث بيبقى أصغر.
fs.writeFileSync('pwa/sw.js', `const V=${JSON.stringify(V)};const FILES=${JSON.stringify(files)};
const NEED=['./','index.html','app.js','app.css'];
async function grab(c,u,force){for(let i=0;i<3;i++){try{const r=await fetch(new Request(u,force?{cache:'reload'}:{}));if(!r||!r.ok)throw new Error(u);await c.put(u,r);return true}catch(e){}}return false}
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(V);const need=FILES.filter(u=>NEED.indexOf(u)>=0);const rest=FILES.filter(u=>NEED.indexOf(u)<0);
const got=await Promise.all(need.map(u=>grab(c,u,true)));if(got.indexOf(false)>=0)throw new Error('install');
await Promise.all(rest.map(u=>grab(c,u,false)));await self.skipWaiting()})())});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;const u=new URL(e.request.url);if(u.origin!==self.location.origin)return;
e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(h=>h||fetch(e.request).catch(()=>caches.match('index.html'))))});
`);
for (const f of fs.readdirSync('pwa')) console.log(f, fs.statSync('pwa/'+f).size);

/* Service worker — offline support.
   App shell: precached (cache-first, versioned). Fonts + PDFs: runtime cache; KaTeX is self-hosted in vendor/.
   Bump VERSION whenever any app file changes so clients get the update toast. */
const VERSION = 'pl-v2.8.1';
const SHELL = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/app.js', './js/lib.js', './js/lab.js', './js/data.js', './js/solved.js', './js/solve.js', './media/sheets/pendulum.webp', './media/sheets/hooke.webp', './media/sheets/wax.webp', './media/sheets/specific.webp', './media/sheets/cooling.webp', './media/sheets/viscosity.webp', './media/sheets/surface.webp', './media/sheets/sound.webp', './js/tools.js', './js/tools2.js', './js/sfx.js', './js/progress.js', './js/learn.js', './js/viva.js', './js/extras.js', './js/icons.js',
  './js/sims/_kit.js', './js/sims/pendulum.js', './js/sims/hooke.js', './js/sims/wax.js', './js/sims/specific.js', './js/sims/cooling.js', './js/sims/viscosity.js', './js/sims/surface.js', './js/sims/sound.js',
  './vendor/katex/katex.min.js', './vendor/katex/auto-render.min.js', './vendor/katex/katex.min.css',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/maskable-192.png', './icons/maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'
];
const RUNTIME = 'pl-runtime';
const offlinePdf = () => new Response(`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>محتاج نت</title>
<body style="font:16px/1.8 system-ui,sans-serif;background:#0a0c0f;color:#e8eaed;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center">
<div><h1 style="font-size:22px">الملف ده محتاج نت أول مرة</h1><p>ملفات المعمل (PDF) بتتحفظ للأوفلاين بعد أول فتحة.<br>عشان تحفظهم كلهم مرة واحدة: افتح الإعدادات ⚙ ← «نزّل الـ PDFs للاستخدام أوفلاين» وانت متصل.</p><p><a href="./" style="color:#ffb547">ارجع للمعمل</a></p></div>`, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== RUNTIME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  if (e.data === 'skip') self.skipWaiting();
  if (e.data?.type === 'cache-pdfs') e.waitUntil(caches.open(RUNTIME).then(c => Promise.allSettled(e.data.urls.map(u => c.add(u)))).then(r => { const ok = r.filter(x => x.status === 'fulfilled').length; e.source?.postMessage(ok === r.length ? { type: 'pdfs-cached' } : { type: 'pdfs-failed', ok, total: r.length }); }));
});
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    if (req.mode === 'navigate') { e.respondWith(fetch(req).catch(() => caches.match('./index.html'))); return; }
    if (url.pathname.endsWith('.pdf')) { e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => { const cp = res.clone(); caches.open(RUNTIME).then(c => c.put(req, cp)); return res; }).catch(() => offlinePdf()))); return; }
    // network-first for app files so a dev reload always shows the latest; cache is the offline fallback
    e.respondWith(fetch(req).then(res => { if (res.ok) { const cp = res.clone(); caches.open(VERSION).then(c => c.put(req, cp)); } return res; }).catch(() => caches.match(req, { ignoreSearch: true })));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.host)) {
    e.respondWith(caches.open(RUNTIME).then(async c => { const hit = await c.match(req); const net = fetch(req).then(res => { if (res.ok || res.type === 'opaque') c.put(req, res.clone()); return res; }).catch(() => hit); return hit || net; }));
  }
});

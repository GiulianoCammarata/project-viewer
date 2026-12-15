// PROJECT VIEWER - service worker - versione 2.0.0 (14/12/2026)
// Mette in cache tutta l'app alla prima apertura: dopo funziona anche senza rete. I file dei progetti NON passano di qui.
const VERSIONE = 'pv-1ea63a779e';
const FILE = [
"aiuto.html",
"app.css",
"app.js",
"cad/3d.html",
"cad/cad-worker.js",
"cad/cad.js",
"cad/dxf3d.js",
"cad/index.html",
"cad/libredwg-web.js",
"cad/libredwg-web.wasm",
"config.js",
"differenze.js",
"esame.js",
"fonte.js",
"fonts/DejaVuSans.ttf",
"fonts/DejaVuSansCondensed.ttf",
"i18n.js",
"icona-180.png",
"icona-192.png",
"icona-512.png",
"ifc/app.js",
"ifc/index.html",
"ifc/lib/OrbitControls.js",
"ifc/lib/PointerLockControls.js",
"ifc/lib/RoomEnvironment.js",
"ifc/lib/bvh.js",
"ifc/lib/postfx.js",
"ifc/lib/three.module.min.js",
"ifc/lib/web-ifc-api.js",
"ifc/lib/web-ifc-mt.wasm",
"ifc/lib/web-ifc.wasm",
"index.html",
"lib/docx-preview.min.js",
"lib/hyperformula.full.min.js",
"lib/jszip.min.js",
"lib/pdfjs/pdf.min.js",
"lib/pdfjs/pdf.worker.min.js",
"lib/xlsx.full.min.js",
"manifest.webmanifest",
"riassunto.js"
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSIONE).then((c) => c.addAll(['./', ...FILE])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('pv-') && n !== VERSIONE).map((n) => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then((m) => m || fetch(r).then((res) => {
    if (res.ok) { const c = res.clone(); caches.open(VERSIONE).then((cc) => cc.put(r, c)); } return res; })));
});

/* Sousto offline copy. The app's own files are kept in the browser, so it opens without internet.
   Barcode lookups (Open Food Facts) always go to the network and are never cached here;
   products you've scanned are saved by the app itself. Bump V when any file changes. */
const V = "sousto-1.7.0";
const CORE = [
  "./", "index.html", "app.css", "manifest.webmanifest",
  "js/app.js", "js/i18n.js", "js/foods.js", "js/store.js", "js/scan.js",
  "vendor/zxing.min.js", "vendor/qrcode.js",
  "fonts/unbounded-latin-wght-normal.woff2", "fonts/unbounded-latin-ext-wght-normal.woff2",
  "fonts/figtree-latin-400-normal.woff2", "fonts/figtree-latin-ext-400-normal.woff2",
  "fonts/figtree-latin-600-normal.woff2", "fonts/figtree-latin-ext-600-normal.woff2",
  "fonts/figtree-latin-700-normal.woff2", "fonts/figtree-latin-ext-700-normal.woff2",
  "icons/favicon.svg", "icons/hrot-star.svg", "icons/favicon-64.png", "icons/favicon-32.png", "icons/favicon-180.png", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("sousto-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Own files: answer from the copy at once, refresh it in the background.
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(new URL("./", location).pathname)) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === "navigate" ? await c.match("./") : null);
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response("Offline", { status: 503 });
  }));
});

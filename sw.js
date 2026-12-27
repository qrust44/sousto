/* Sousto offline copy. The app's own files are kept in the browser, so it opens without internet.
   Barcode lookups (Open Food Facts) always go to the network and are never cached here;
   products you've scanned are saved by the app itself. Bump V when any file changes. */
const V = "sousto-2.1.1";
const CORE = [
  "./", "index.html", "app.css", "manifest.webmanifest", "manifest.cs.webmanifest",
  "js/app.js", "js/art.js", "js/feel.js", "js/guide.js", "js/i18n.js", "js/foods.js", "js/store.js", "js/scan.js", "js/cloud.js", "js/offline.js", "js/label.js", "js/chains.js", "data/products-cz.json", "data/chains.json",
  "vendor/zxing.min.js", "vendor/qrcode.js",
  "fonts/unbounded-latin-wght-normal.woff2", "fonts/unbounded-latin-ext-wght-normal.woff2",
  "fonts/figtree-latin-400-normal.woff2", "fonts/figtree-latin-ext-400-normal.woff2",
  "fonts/figtree-latin-600-normal.woff2", "fonts/figtree-latin-ext-600-normal.woff2",
  "fonts/figtree-latin-700-normal.woff2", "fonts/figtree-latin-ext-700-normal.woff2",
  "icons/favicon.svg", "icons/hrot-star.svg", "icons/favicon-64.png", "icons/favicon-32.png", "icons/favicon-180.png", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/sc-scan.png", "icons/sc-water.png", "icons/sc-search.png", "icons/sc-quick.png", "icons/icon-512.png", "icons/maskable-512.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("sousto-") && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Own files: answer from the copy at once, refresh it in the background.
// Shared into Sousto from another app (Android, manifest share_target): a photo is kept for the app to pick up,
// text and links travel in the address. Then the app opens as usual.
const SHARED = "./__shared-photo";
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method === "POST" && u.pathname === new URL("./share", location).pathname) {
    e.respondWith((async () => {
      const fd = await e.request.formData().catch(() => null);
      const photo = fd?.getAll("photo").find(f => f && f.size);
      if (photo) { await (await caches.open("share-in")).put(SHARED, new Response(photo, { headers: { "Content-Type": photo.type || "image/jpeg" } })); return Response.redirect("./#share=photo", 303); }
      const txt = ["title", "text", "url"].map(k => fd?.get(k) || "").filter(Boolean).join(" ").slice(0, 2000);
      return Response.redirect("./#share=t." + encodeURIComponent(txt), 303);
    })());
    return;
  }
  // Reading labels (vendor/tesseract, about 6 MB) has its own cache, so an update of the app doesn't fetch it again.
  if (e.request.method === "GET" && u.origin === location.origin && u.pathname.includes("/vendor/tesseract/")) {
    e.respondWith(caches.open("ocr-1").then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  // The "Kolik kalorií" pages (kalorie/) are an ordinary website, not part of the app: straight from the network.
  if (e.request.method !== "GET" || u.origin !== location.origin || !u.pathname.startsWith(new URL("./", location).pathname) || u.pathname.startsWith(new URL("./kalorie/", location).pathname)) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === "navigate" ? await c.match("./") : null);
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || new Response("Offline", { status: 503 });
  }));
});

/* Reminders. The push only says which one it is ({"k":"l"}); the words come from what's on this phone:
   the app keeps a small summary ("push" in IndexedDB) every time its main screen draws. */
const TXT = {
  en: { b: ["Good morning ☀️", "What’s for breakfast? One tap and it’s in.", "Breakfast is in. {n} kcal left for today."],
        l: ["Lunch time 🍽️", "What did you have for lunch? {n} kcal left today.", "Lunch is in, nice. {n} kcal left today."],
        d: ["Dinner 🌙", "What’s for dinner? {n} kcal left today.", "Dinner is in. Have a good evening."],
        w: ["Have a drink 💧", "So far {h} of {g} today.", "You’ve drunk enough today. 👍", "A glass of water would do you good now.", "Drinks 💧"],
        kg: ["Morning weigh-in ⚖️", "Step on the scale and log it. Each weigh-in makes your trend more accurate."],
        wk: ["Your week 📊", "{n} of 7 days logged, {avg} kcal a day on average (goal {goal}).", "Have a look at how your week went.", " Weight {kg}."],
        test: ["Sousto", "This is what your reminders will look like. 👋"], left0: "Breakfast, lunch or dinner, one tap and it’s in." },
  cs: { b: ["Dobré ráno ☀️", "Co si dáš k snídani? Zapíšeš to jedním ťuknutím.", "Snídani máš zapsanou. Dnes ti zbývá {n} kcal."],
        l: ["Čas na oběd 🍽️", "Co bylo k obědu? Dnes ti zbývá {n} kcal.", "Oběd máš zapsaný, paráda. Zbývá {n} kcal."],
        d: ["Večeře 🌙", "Co bude k večeři? Dnes ti zbývá {n} kcal.", "Večeři máš zapsanou. Hezký večer."],
        w: ["Napij se 💧", "Zatím {h} z {g}.", "Dnes máš vypito dost. 👍", "Sklenice vody ti teď udělá dobře.", "Pití 💧"],
        kg: ["Ranní vážení ⚖️", "Stoupni si na váhu a zapiš to. Každé vážení zpřesní tvůj trend."],
        wk: ["Tvůj týden 📊", "Zapsáno {n} ze 7 dní, průměrně {avg} kcal denně (cíl {goal}).", "Podívej se, jak ti šel týden.", " Váha {kg}."],
        test: ["Sousto", "Takhle budou vypadat připomínky. 👋"], left0: "Snídaně, oběd nebo večeře, jedním ťuknutím." }
};
const readSummary = () => new Promise(res => {
  try {
    const r = indexedDB.open("sousto", 1);
    r.onupgradeneeded = () => { r.transaction.abort(); res(null); };
    r.onerror = () => res(null);
    r.onsuccess = () => { try { const g = r.result.transaction("kv").objectStore("kv").get("push"); g.onsuccess = () => { res(g.result || null); r.result.close(); }; g.onerror = () => res(null); } catch (_) { res(null); } };
  } catch (_) { res(null); }
});
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function words(k, s) {
  const lang = s?.lang === "cs" ? "cs" : s?.lang === "en" ? "en" : (/^(cs|sk)/i.test(self.navigator?.language || "") ? "cs" : "en");
  const T = TXT[lang], L = T[k] || T.test, fresh = s && s.day === dayKey(new Date());
  const num = n => new Intl.NumberFormat(lang === "cs" ? "cs-CZ" : "en-US", { maximumFractionDigits: n < 10 ? 2 : 0 }).format(n);
  const left = fresh ? Math.max(0, s.left) : s?.goal || 0;
  let body = L[1];
  if (k === "b" || k === "l" || k === "d") body = fresh && s.meals.includes(k) ? L[2] : left ? L[1] : T.left0;
  if (k === "w") body = !s?.hGoal || !fresh ? L[3] : fresh && s.h >= s.hGoal ? L[2] : L[1];
  // Sunday summary: from the week the app worked out the last time it was open (if that was this week).
  if (k === "wk") {
    const wk = s?.wk, recent = s?.day && (Date.now() - new Date(s.day + "T12:00").getTime()) < 6 * 864e5;
    body = wk && recent && wk.n ? L[1].replace("{n}", wk.n).replace("{avg}", num(wk.avg)).replace("{goal}", num(wk.goal)) : L[2];
    if (wk && recent && wk.n && wk.dkg != null) { const lb = s.u === "uk" || s.u === "us", d = lb ? wk.dkg * 2.20462 : wk.dkg;
      body += L[3].replace("{kg}", (d > 0 ? "+" : d < 0 ? "−" : "±") + new Intl.NumberFormat(lang === "cs" ? "cs-CZ" : "en-US", { maximumFractionDigits: 1 }).format(Math.abs(d)) + (lb ? " lb" : " kg")); }
  }
  const title = k === "w" && body === L[2] ? L[4] : L[0];
  // Drinks in the phone's units: litres, UK pints or US fluid ounces.
  const u = s?.u === "uk" ? [568.261, " pt", 1] : s?.u === "us" ? [29.5735, " fl oz", 0] : [1000, " l", 2];
  const vol = ml => new Intl.NumberFormat(lang === "cs" ? "cs-CZ" : "en-US", { maximumFractionDigits: u[2] }).format(ml / u[0]);
  return { title, body: body.replace("{n}", num(left)).replace("{h}", vol(fresh ? s.h : 0)).replace("{g}", vol(s?.hGoal || 0) + u[1]), lang };
}
self.addEventListener("push", e => {
  let k = "test"; try { k = e.data?.json()?.k || "test"; } catch (_) {}
  e.waitUntil(readSummary().then(s => {
    const w = words(k, s), go = k === "w" ? "drinks" : k === "kg" || k === "wk" ? "weight" : "";
    // Nothing logged today yet: the mark on the app icon (the app clears it once something is in).
    if (/^[bld]$/.test(k) && !(s && s.day === dayKey(new Date()) && s.meals.length) && self.navigator.setAppBadge) self.navigator.setAppBadge(1).catch(() => {});
    return self.registration.showNotification(w.title, { body: w.body, tag: "sousto-" + k, lang: w.lang, icon: "icons/icon-192.png", badge: "icons/favicon-64.png", data: { go } });
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const go = e.notification.data?.go || "", url = new URL("./" + (go ? "#go=" + go : ""), self.location).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    const c = list.find(x => x.url.startsWith(new URL("./", self.location).href));
    if (c) { if (go) c.postMessage({ go }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});

// Barcode reading from the camera. Uses the browser's own BarcodeDetector where it exists
// (Chrome on Android), otherwise ZXing (vendor/zxing.min.js, Apache 2.0), loaded only when needed.
const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e"];

// Check digit of EAN-8, EAN-13 and UPC-A, so a misread is never looked up.
export function validEAN(code) {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const d = code.split("").map(Number), check = d.pop();
  const sum = d.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

let zxingLoading = null;
const loadZXing = () => zxingLoading || (zxingLoading = new Promise((res, rej) => {
  if (window.ZXing) return res(window.ZXing);
  const s = document.createElement("script");
  s.src = "vendor/zxing.min.js";
  s.onload = () => res(window.ZXing);
  s.onerror = rej;
  document.head.appendChild(s);
}));

async function makeDetector() {
  if ("BarcodeDetector" in window) {
    try {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      const f = FORMATS.filter(x => supported.includes(x));
      if (f.length) {
        const bd = new window.BarcodeDetector({ formats: f });
        return async src => { const r = await bd.detect(src); return r[0]?.rawValue || null; };
      }
    } catch (_) {}
  }
  const Z = await loadZXing();
  const hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const reader = new Z.MultiFormatReader();
  reader.setHints(hints);
  const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
  return async video => {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w) return null;
    // Middle band of the picture, where the frame on screen is.
    const cw = Math.round(w * .8), ch = Math.round(h * .45);
    cv.width = cw; cv.height = ch;
    g.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch);
    try {
      const src = new Z.HTMLCanvasElementLuminanceSource(cv);
      return reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(src))).getText();
    } catch (_) { return null; }
  };
}

// A barcode in a photo (from the gallery, or shared into Sousto). The whole picture is searched, also turned
// on its side and smaller, since a photo isn't framed like the live camera. Returns the code or null.
export async function scanImage(file) {
  const bmp = await createImageBitmap(file);
  const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
  const draw = (scale, rot) => {
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    cv.width = rot ? h : w; cv.height = rot ? w : h;
    g.save(); if (rot) { g.translate(h, 0); g.rotate(Math.PI / 2); } g.drawImage(bmp, 0, 0, w, h); g.restore();
    return cv;
  };
  const big = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const tries = [[big, 0], [big, 1], [big / 2, 0], [big / 2, 1]];
  if ("BarcodeDetector" in window) {
    try {
      const bd = new window.BarcodeDetector({ formats: FORMATS.filter(x => x) });
      for (const [sc, rot] of tries) { const r = await bd.detect(draw(sc, rot)); const c = r.map(x => x.rawValue).find(validEAN); if (c) return c; }
    } catch (_) {}
  }
  const Z = await loadZXing();
  const hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const reader = new Z.MultiFormatReader(); reader.setHints(hints);
  for (const [sc, rot] of tries) {
    try { const c = reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(draw(sc, rot))))).getText(); if (validEAN(c)) return c; } catch (_) {}
  }
  return null;
}

// Starts the camera in `video` and calls onCode(code) once with a valid barcode.
// Returns a stop() function. Throws if the camera can't be opened.
export async function startScan(video, onCode) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }
  });
  video.srcObject = stream;
  video.setAttribute("playsinline", "");
  video.muted = true;
  await video.play().catch(() => {});
  const detect = await makeDetector();
  let live = true, last = "", hits = 0;
  const loop = async () => {
    if (!live) return;
    try {
      const code = video.readyState >= 2 ? await detect(video) : null;
      if (code && validEAN(code)) {
        // Two identical reads in a row, so a blurry frame can't win.
        hits = code === last ? hits + 1 : 1; last = code;
        if (hits >= 2) { stop(); navigator.vibrate?.(40); onCode(code); return; }
      }
    } catch (_) {}
    setTimeout(loop, 120);
  };
  const stop = () => { live = false; stream.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  loop();
  return stop;
}

// Open Food Facts lookup. Returns a product in Sousto's shape, null if unknown, or throws when offline.
export async function lookupOFF(code, lang = "en") {
  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,product_name_cs,generic_name,brands,nutriments,serving_quantity`;
  const r = await fetch(url, { headers: { Accept: "application/json" } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  if (j.status !== 1 || !j.product) return null;
  return toProduct(code, j.product, lang);
}

// One Open Food Facts product in Sousto's shape (nutrition per 100 g).
function toProduct(code, p, lang) {
  const n = p.nutriments || {};
  const num = k => { const v = parseFloat(n[k]); return isFinite(v) && v >= 0 ? v : null; };
  let kcal = num("energy-kcal_100g");
  if (kcal == null && num("energy_100g") != null) kcal = num("energy_100g") / 4.184;
  // The name in the app's language if the product has one, else its main name.
  const name = (lang === "cs" ? p.product_name_cs || p.product_name || p.product_name_en : p.product_name_en || p.product_name || p.product_name_cs) || p.generic_name || "";
  const brand = (Array.isArray(p.brands) ? p.brands.join(",") : p.brands || "").split(",")[0].replace(/^xx:/, "").trim().replace(/^\p{Ll}/u, c => c.toUpperCase());
  if (kcal == null || !name) return { code, partial: true, name, brand };
  return {
    code, src: "off", name: name.trim(), brand,
    names: { en: p.product_name_en || "", cs: p.product_name_cs || "" },
    per: { kcal: Math.round(kcal), p: num("proteins_100g"), c: num("carbohydrates_100g"), f: num("fat_100g"), fib: num("fiber_100g"), sug: num("sugars_100g"), salt: num("salt_100g") },
    serving: parseFloat(p.serving_quantity) || null
  };
}

// Search Open Food Facts by name. Czech word endings are cut off so "proteinový" finds "Protein".
// Products sold in the user's country come first; the rest of the world fills up a short list.
const COUNTRY = { cs: "en:czech-republic", uk: "en:united-kingdom", us: "en:united-states" };
const STEM = /(ového|ovému|ových|ovými|ovou|ový|ová|ové|ého|ému|ých|ými|ích|ími|ou|ý|á|é|í|y|a|e|i|o|u|ů)$/;
export function offQuery(text, lang) {
  const words = String(text).toLowerCase().replace(/[^\p{L}\p{N}\s%-]/gu, " ").split(/\s+/).filter(w => w.length > 1).slice(0, 5);
  return words.map(w => { const st = lang === "cs" && w.length > 4 ? w.replace(STEM, "") : w; return st.length >= 3 ? st + "*" : w; }).join(" ");
}
// The fast search service first. If it's down or slow, Open Food Facts' older, slower search instead,
// so a hiccup on their side doesn't leave the list empty.
const FIELDS = "code,product_name,product_name_en,product_name_cs,generic_name,brands,nutriments,serving_quantity";
const withTimeout = (signal, ms) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); signal?.addEventListener("abort", () => c.abort()); c.signal.addEventListener("abort", () => clearTimeout(t)); return c.signal; };
async function offSearch(q, country, lang, signal) {
  try { return await offSearchFast(q, country, lang, withTimeout(signal, 7000)); }
  catch (e) { if (signal?.aborted) throw e; }
  const u = new URL("https://world.openfoodfacts.org/cgi/search.pl");
  u.searchParams.set("search_terms", q.replace(/\*/g, ""));
  u.searchParams.set("json", "1"); u.searchParams.set("page_size", "24"); u.searchParams.set("sort_by", "unique_scans_n");
  if (country) { u.searchParams.set("tagtype_0", "countries"); u.searchParams.set("tag_contains_0", "contains"); u.searchParams.set("tag_0", country); }
  u.searchParams.set("fields", FIELDS);
  const r = await fetch(u, { signal: withTimeout(signal, 12000), headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  return (j.products || []).filter(h => h.code).map(h => toProduct(String(h.code), h, lang)).filter(p => !p.partial);
}
async function offSearchFast(q, country, lang, signal) {
  const u = new URL("https://search.openfoodfacts.org/search");
  u.searchParams.set("q", country ? `${q} countries:"${country}"` : q);
  u.searchParams.set("page_size", "24");
  u.searchParams.set("sort_by", "-popularity_key");
  u.searchParams.set("fields", FIELDS);
  const r = await fetch(u, { signal, headers: { Accept: "application/json" } });
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  return (j.hits || []).filter(h => h.code).map(h => toProduct(String(h.code), h, lang)).filter(p => !p.partial);
}
export async function searchOFF(text, { lang = "en", units = "metric", signal } = {}) {
  const q = offQuery(text, lang);
  if (!q) return [];
  const country = lang === "cs" ? COUNTRY.cs : COUNTRY[units] || "";
  let list = country ? await offSearch(q, country, lang, signal) : [];
  if (list.length < 8) list = list.concat(await offSearch(q, "", lang, signal));
  // The search also looks at fields we don't show, so keep only products whose name has a searched word,
  // and put those that have all of them first. Otherwise the order stays by popularity.
  const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const stems = q.split(" ").map(w => fold(w.replace(/\*$/, "")));
  const seen = new Set(), out = [];
  for (const p of list) {
    if (seen.has(p.code)) continue; seen.add(p.code);
    // Some products have their names mixed up between languages: show the one that matches the search.
    const hits = s => stems.filter(w => fold(s).includes(w)).length;
    const best = [p.name, p.names.cs, p.names.en].filter(Boolean).reduce((a, b) => hits(b) > hits(a) ? b : a);
    const hit = hits(best + " " + p.brand);
    if (hit) out.push({ p: { ...p, name: best.trim() }, all: hit === stems.length });
  }
  return out.filter(x => x.all).concat(out.filter(x => !x.all)).map(x => x.p).slice(0, 24);
}

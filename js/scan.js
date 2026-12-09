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
export async function lookupOFF(code) {
  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,product_name_cs,generic_name,brands,nutriments,serving_quantity`;
  const r = await fetch(url, { headers: { Accept: "application/json" } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  if (j.status !== 1 || !j.product) return null;
  const p = j.product, n = p.nutriments || {};
  const num = k => { const v = parseFloat(n[k]); return isFinite(v) ? v : null; };
  let kcal = num("energy-kcal_100g");
  if (kcal == null && num("energy_100g") != null) kcal = num("energy_100g") / 4.184;
  const name = p.product_name_en || p.product_name || p.product_name_cs || p.generic_name || "";
  if (kcal == null || !name) return { code, partial: true, name, brand: (p.brands || "").split(",")[0].trim() };
  return {
    code, src: "off", name: name.trim(), brand: (p.brands || "").split(",")[0].trim(),
    names: { en: p.product_name_en || "", cs: p.product_name_cs || "" },
    per: { kcal: Math.round(kcal), p: num("proteins_100g"), c: num("carbohydrates_100g"), f: num("fat_100g"), fib: num("fiber_100g"), sug: num("sugars_100g"), salt: num("salt_100g") },
    serving: parseFloat(p.serving_quantity) || null
  };
}

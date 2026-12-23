// Reading a nutrition label from a photo, in the phone: Tesseract.js (vendor/tesseract, Apache 2.0) with the
// Czech model, loaded only the first time someone uses it (about 6 MB, then cached for offline). Nothing leaves
// the phone. readLabel(file) gives the values per 100 g (or 100 ml) it could find, for the product form to show.

let ready = null;
const simd = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (_) { return false; } };
const load = () => ready || (ready = new Promise((res, rej) => {
  if (window.Tesseract) return res(window.Tesseract);
  const s = document.createElement("script");
  s.src = "vendor/tesseract/tesseract.min.js";
  s.onload = () => res(window.Tesseract);
  s.onerror = () => { ready = null; rej(new Error("load")); };
  document.head.appendChild(s);
}));

// A bigger, grey picture with its darkest and lightest parts stretched to black and white reads better than a
// phone photo as it is (dim kitchens, yellow light). mode "bw" goes all the way to black and white (Otsu).
async function prepare(file, mode) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(2.5, 2200 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, cv.width, cv.height);
  const img = g.getImageData(0, 0, cv.width, cv.height), d = img.data, n = d.length / 4, hist = new Array(256).fill(0), y = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) { y[i] = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000; hist[y[i]]++; }
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255 && (acc += hist[lo]) < n * .02; lo++);
  acc = 0; for (; hi > 0 && (acc += hist[hi]) < n * .02; hi--);
  const span = Math.max(1, hi - lo), W = cv.width, H = cv.height;
  if (mode === "bw") {
    // Black where a point is clearly darker than its surroundings (a window about a line of text high), so
    // shadows, a bright table top or a dim corner don't turn the whole label black or white.
    const I = new Float64Array((W + 1) * (H + 1)), r = Math.max(8, Math.round(Math.min(W, H) / 40));
    for (let yy = 0; yy < H; yy++) { let row = 0; for (let x = 0; x < W; x++) { row += y[yy * W + x]; I[(yy + 1) * (W + 1) + x + 1] = I[yy * (W + 1) + x + 1] + row; } }
    for (let yy = 0; yy < H; yy++) for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1), y0 = Math.max(0, yy - r), y1 = Math.min(H, yy + r + 1);
      const mean = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      const v = y[yy * W + x] < mean * .88 ? 0 : 255, o = (yy * W + x) * 4; d[o] = d[o + 1] = d[o + 2] = v;
    }
  } else for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, (y[i] - lo) * 255 / span)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; }
  g.putImageData(img, 0, 0);
  return cv;
}

// onProgress(0…1) while it works. Returns { per: {kcal, p, c, f, fib, sug, salt}, found: n, text }.
export async function readLabel(file, onProgress = () => {}) {
  const T = await load();
  const base = new URL("vendor/tesseract/", location.href).href;
  const w = await T.createWorker("ces", 1, {
    workerPath: base + "worker.min.js", langPath: base, gzip: true,
    corePath: base + (simd() ? "tesseract-core-simd-lstm.wasm.js" : "tesseract-core-lstm.wasm.js"),
    logger: m => { if (m.status === "recognizing text") onProgress(.3 + m.progress * .7); else if (typeof m.progress === "number") onProgress(m.progress * .3); }
  });
  try {
    const { data } = await w.recognize(await prepare(file));
    let r = { ...parseLabel(data.text), text: data.text };
    // Something missing: one more go in black and white, and what that one finds fills the gaps.
    if (r.found < 7) {
      const d2 = (await w.recognize(await prepare(file, "bw"))).data;
      r = { ...parseLabel(data.text + "\n" + d2.text, true), text: data.text + "\n----\n" + d2.text };
    }
    return r;
  } finally { w.terminate(); }
}

// The values from the text of a label. Labels in the EU have the same rows in the same order, and the first
// number on a row is per 100 g (the second column, if any, is per portion). OCR mistakes like O for 0 are fixed.
const ROWS = [
  ["sug", /cukr|sugar|zuck|cukry/],
  ["fib", /vlakn|vlákn|fib(re|er)|ballast/],
  ["salt", /\bs[uů]l\b|\bsul\b|salt|\bsoli\b|\bsalz/],
  ["p", /b[ií]lkovin|protein|eiwei|bielkovin/],
  ["c", /sachar|carbohydr|kohlenhydr|uhlohydr|glycid/],
  ["f", /\btuk|\bfat\b|\bfett|\btuky|lipid/],
];
const SKIP = /nasyc|saturat|gesätt|mastn[eé] kys|mono|poly|\bz toho\b.*(nasyc|mastn)/;
// "1O,5 g", "O,O2g": an O or l that stands for a digit in an amount.
const fix = s => s.replace(/(?<![a-z])[\doOlI]+(?:\s?[.,]\s?[\doOlI]+)?(?=\s*(?:g|mg|ml|kcal|kj)\b)/gi, m => /\d/.test(m) || /[.,]/.test(m) ? m.replace(/[oO]/g, "0").replace(/[lI]/g, "1") : m)
  .replace(/(\d)\s?,\s?(\d)/g, "$1.$2");
const nums = s => [...fix(s).matchAll(/(?<![\d.])(\d{1,4}(?:\.\d{1,3})?)(?![\d.])/g)].map(m => +m[1]);

export function parseLabel(text) {
  // One row per line; a label printed as one paragraph ("Tuky 0 g; Sacharidy 10,6 g; …") is split at the semicolons.
  const lines = String(text || "").split(/\n+|;/).map(l => l.toLowerCase().normalize("NFC").trim()).filter(Boolean);
  const per = {}, cands = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    // Energy: "Energie 1550 kJ / 370 kcal"; sometimes kJ and kcal on separate lines.
    if (per.kcal == null && /energ|kcal|kj\b/.test(l)) {
      const next = lines[i + 1] && !ROWS.some(([, r]) => r.test(lines[i + 1])) ? lines[i + 1] : "";
      const both = fix(l + " " + next);
      const kc = both.match(/(\d{1,4}(?:\.\d)?)\s*k\s*ca[l1i]/);
      const kj = both.match(/(\d{2,4}(?:\.\d)?)\s*k\s*j/);
      if (kc) per.kcal = +kc[1]; else if (kj) per.kcal = Math.round(+kj[1] / 4.184);
      // Every number there that could be the energy, for when the table wrapped "kcal" away from its number.
      for (const m of both.matchAll(/(\d{1,4}(?:\.\d)?)(\s*k\s*j)?/g)) if (+m[1] >= 1) cands.push(m[2] ? Math.round(+m[1] / 4.184) : +m[1]);
      continue;
    }
    if (SKIP.test(l) && !/cukr|sugar/.test(l)) continue;
    for (const [k, re] of ROWS) {
      if (per[k] != null || !re.test(l)) continue;
      // "z toho cukry" belongs to sugar, not carbs; "tuky" not to the saturated row.
      if (k === "c" && /cukr|sugar/.test(l)) continue;
      let n = nums(l.replace(re, " "));
      if (!n.length && lines[i + 1] && !ROWS.some(([, r]) => r.test(lines[i + 1]))) n = nums(lines[i + 1]);
      if (n.length) per[k] = n[0];
      break;
    }
  }
  // Nothing per 100 g is more than 100 g, nor more than about 900 kcal.
  for (const k of Object.keys(per)) if (!(per[k] >= 0) || per[k] > (k === "kcal" ? 950 : 100)) delete per[k];
  if (per.sug != null && per.c != null && per.sug > per.c) delete per.sug;
  // The energy should agree with protein, carbs and fat (4, 4 and 9 kcal a gram). When it doesn't, the number
  // read was most likely the one per portion: take the one per 100 g that does.
  if (per.p != null && per.c != null && per.f != null) {
    const est = 4 * per.p + 4 * per.c + 9 * per.f, off = x => Math.abs(x - est) / Math.max(est, 40);
    const best = cands.filter(x => x <= 950).sort((a, b) => off(a) - off(b))[0];
    if (per.kcal == null || (off(per.kcal) > .3 && best != null && off(best) <= .3)) per.kcal = best != null && off(best) <= .3 ? best : Math.round(est);
  }
  return { per, found: Object.keys(per).length };
}

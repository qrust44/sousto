// Products from shops without internet: the most scanned products sold in Czechia, from Open Food Facts
// (data/products-cz.json, made by tools/offline-products.py; the data is © Open Food Facts contributors,
// under the Open Database License). The file is in the offline copy, so a scan finds these right away,
// even with no signal. Loaded the first time it's needed, not at start.
//
// Row: [code, name (Czech or main), English name or "", brand, kcal, protein, carbs, fat, fibre, sugars, salt, serving g,
//      other barcodes of the same product (other pack sizes)]
let pack = null, loading = null;
const byCode = new Map();

export function loadPack() {
  if (pack) return Promise.resolve(pack);
  if (!loading) loading = fetch("data/products-cz.json").then(r => r.ok ? r.json() : { rows: [] }).catch(() => ({ rows: [] })).then(j => {
    pack = (Array.isArray(j.rows) ? j.rows : []).filter(r => Array.isArray(r) && r.length >= 12 && typeof r[0] === "string" && typeof r[1] === "string");
    for (const r of pack) for (const c of [r[0], ...(Array.isArray(r[12]) ? r[12] : [])]) { byCode.set(c, r); byCode.set(String(c).replace(/^0+/, ""), r); }
    loading = null;
    return pack;
  });
  return loading;
}

const n = v => typeof v === "number" && isFinite(v) && v >= 0 ? v : null;
function toProduct(r, lang) {
  return {
    code: r[0], src: "off", name: (lang === "en" && r[2] ? r[2] : r[1]).slice(0, 120), brand: String(r[3] || "").slice(0, 80),
    names: { en: r[2] || "", cs: r[1] },
    per: { kcal: Math.round(n(r[4]) ?? 0), p: n(r[5]), c: n(r[6]), f: n(r[7]), fib: n(r[8]), sug: n(r[9]), salt: n(r[10]) },
    serving: n(r[11]) || null
  };
}

export async function findCode(code, lang) {
  await loadPack();
  const r = byCode.get(code) || byCode.get(String(code).replace(/^0+/, ""));
  return r ? { ...toProduct(r, lang), code } : null;
}

// Every word (already folded and stemmed by the app) must be in the name or brand.
let folded = null;
export function searchPack(words, lang, fold, limit = 24) {
  if (!pack || !words.length) return [];
  if (!folded) folded = pack.map(r => fold(r[1] + " " + r[2] + " " + r[3]));
  const out = [];
  for (let i = 0; i < pack.length && out.length < limit; i++) if (words.every(w => folded[i].includes(w))) out.push(toProduct(pack[i], lang));
  return out;
}

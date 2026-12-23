// Food and drinks from restaurant chains in Czechia (McDonald's, KFC, Burger King, Pizza Hut, Starbucks, UGO, IKEA),
// only from the chains' own nutrition tables (data/chains.json, made by tools/chains/build.py, which also checks
// every row). In the offline copy, loaded the first time it's needed.
//
// Row: [id, chain index, name, other name (English, from KFC) or "", kcal, protein, carbs, fat, fibre, sugars, salt,
//      portions [[g, label], ...]] — values per 100 g (100 ml for drinks).
let data = null, loading = null;
const byId = new Map();

export function loadChains() {
  if (data) return Promise.resolve(data);
  if (!loading) loading = fetch("data/chains.json").then(r => r.ok ? r.json() : null).catch(() => null).then(j => {
    const chains = Array.isArray(j?.chains) ? j.chains : [];
    const rows = (Array.isArray(j?.rows) ? j.rows : []).filter(r => Array.isArray(r) && r.length >= 12 && typeof r[0] === "string" && chains[r[1]]);
    data = { chains, rows };
    for (const r of rows) byId.set(r[0], r);
    loading = null;
    return data;
  });
  return loading;
}

const n = v => typeof v === "number" && isFinite(v) && v >= 0 ? v : null;
// Size words in the tables are Czech; in English the app shows them in English.
const EN = { "malá": "small", "malý": "small", "malé": "small", "střední": "medium", "velká": "large", "velký": "large", "velké": "large", "½ porce": "½ portion" };
const label = (s, lang) => lang === "en" ? String(s).replace(/^(malá|malý|malé|střední|velká|velký|velké|½ porce)$/i, w => EN[w.toLowerCase()] || w).replace(/(\d) ks$/, "$1 pcs").replace(/,/g, ".") : String(s);

export function chainItem(r, lang, portionWord) {
  const ch = data.chains[r[1]];
  return {
    ref: "c:" + r[0], name: String(r[2]).slice(0, 160), sub: ch.name, chain: ch.id,
    per: { kcal: n(r[4]) ?? 0, p: n(r[5]), c: n(r[6]), f: n(r[7]), fib: n(r[8]), sug: n(r[9]), salt: n(r[10]) },
    portions: (Array.isArray(r[11]) ? r[11] : []).filter(p => Array.isArray(p) && p[0] > 0).map(p => ({ g: p[0], label: p[1] ? label(p[1], lang) : portionWord }))
  };
}

// Sync, for an entry already logged; null until the file is loaded.
export const chainRow = id => byId.get(id) || null;

// What people type for a chain, besides its name.
const ALIAS = { mc: "mcdonalds mekac mekáč", kfc: "kentucky", bk: "burgerking", ph: "pizzahut" };
// Every word (folded and stemmed by the app) must be in the name, the other name or the chain's name.
let folded = null;
export function searchChains(words, fold, limit = 40) {
  if (!data || !words.length) return [];
  if (!folded) folded = data.rows.map(r => fold(r[2] + " " + r[3] + " " + data.chains[r[1]].name + " " + (ALIAS[data.chains[r[1]].id] || "")));
  const out = [];
  for (let i = 0; i < data.rows.length && out.length < limit; i++) if (words.every(w => folded[i].includes(w))) out.push(data.rows[i]);
  return out;
}

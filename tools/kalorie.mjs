// Makes the "Kolik kalorií má…" pages at sousto.hrot.org/kalorie/ from what Sousto itself knows, so the pages and
// the app always agree: the basic foods (js/foods.js), the products from Czech shops (data/products-cz.json, from
// Open Food Facts, ODbL) and the menus of restaurant chains (data/chains.json). One page each, an index per kind,
// sitemap.xml and robots.txt.
//
//   node tools/kalorie.mjs
//
// Run it after changing js/foods.js. The pages are plain HTML (Czech, for Czech searches), with a button
// that opens the food in Sousto ready to log (#food=b:id, handled in js/app.js).
import { FOODS } from "../js/foods.js";
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "kalorie");
const SITE = "https://sousto.hrot.org";
const TODAY = new Date().toISOString().slice(0, 10);

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fold = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const slugOf = s => fold(s).replace(/%/g, "-procent").replace(/°/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Czech numbers: decimal comma, a space between thousands.
const nf0 = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }), nf1 = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 1 });
const k0 = n => nf0.format(Math.round(n)).replace(/\s/g, "\u00a0");
const g1 = n => n == null ? "–" : nf1.format(n < 10 ? Math.round(n * 10) / 10 : Math.round(n)).replace(/\s/g, "\u00a0");
// "Svíčková na smetaně" -> "svíčková na smetaně" inside a sentence; names that start with an abbreviation stay.
const lower = s => /^\p{Lu}\p{Lu}/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);

// The food's group, by the first letter of its kind that says it (see KIND in js/foods.js).
const CATS = [
  ["k", "Hotová jídla a polévky"], ["x", "Nápoje"], ["f", "Ovoce"], ["v", "Zelenina"], ["n", "Ořechy a semínka"],
  ["p", "Luštěniny a tofu"], ["F", "Ryby a mořské plody"], ["M", "Maso a uzeniny"], ["s", "Sladké"], ["D", "Mléčné výrobky"],
  ["E", "Vejce"], ["g", "Pečivo, přílohy a obiloviny"], ["", "Tuky, omáčky a ostatní"]
];
const catOf = f => CATS.find(([k]) => k ? f.kind.includes(k) : true);

// One page per Czech name: a few soups are in the app twice (as a basic and as a canteen plate), the first one counts.
const used = new Map(), foods = FOODS.filter(f => !used.has(slugOf(f.cs)) && used.set(slugOf(f.cs), f)).map(f => ({ ...f, slug: slugOf(f.cs), cat: catOf(f) }));

// Burning it off: walking at 5 km/h is about 3.5 MET, running at 10 km/h about 10 MET, for someone of 70 kg.
const walkMin = kcal => Math.max(1, Math.round(kcal / (3.5 * 70 / 60)));
const runMin = kcal => Math.max(1, Math.round(kcal / (10 * 70 / 60)));

const head = ({ title, desc, path, ld }) => `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${path}">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="theme-color" content="#22351c">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sousto">
<meta property="og:locale" content="cs_CZ">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/kalorie/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/kalorie/k.css">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>` : ""}
</head>
<body>
<header class="top"><a class="logo" href="/kalorie/" aria-label="Kolik kalorií: všechny potraviny"><picture><source srcset="/icons/wordmark-light.svg" media="(prefers-color-scheme: dark)"><img src="/icons/wordmark.svg" alt="Sousto" width="145" height="28"></picture></a><a class="open" href="/">Otevřít Sousto</a></header>
<main>`;

const foot = (note = "Hodnoty jsou průměrné, z běžných nutričních tabulek a typických receptů. Konkrétní výrobek nebo jídlo v jídelně se může lišit; u balených potravin platí údaje na obalu.") => `</main>
<footer>
<p>${note}</p>
<p><a href="/">Sousto</a> je aplikace na počítání kalorií a bílkovin zdarma, bez účtu a bez reklam. Data zůstávají v telefonu. · <a href="/kalorie/">Potraviny</a> · <a href="/kalorie/obchody/">Produkty z obchodů</a> · Made by <a href="https://hrot.org/">Hrot</a> and Claude</p>
</footer>
</body>
</html>
`;

function page(f) {
  const name = f.cs, low = lower(name), P = f.per;
  const portions = f.portions.length ? f.portions : [{ g: 100, cs: "100 g" }];
  const main = portions.find(x => x.g === f.g) || portions[0];
  const mk = P.kcal * main.g / 100;
  const pl = p => `${p.cs}${/\d\s?(g|ml)\b/.test(p.cs) ? "" : ` (${k0(p.g)} g)`}`;
  const desc = `${name} má ${k0(P.kcal)} kcal na 100 g. ${main.cs.replace(/^\p{Ll}/u, c => c.toUpperCase())}${/\d\s?(g|ml)\b/.test(main.cs) ? "" : ` (${k0(main.g)} g)`} má ${k0(mk)} kcal a ${g1(P.p * main.g / 100)} g bílkovin. Živiny, porce a kolik chůze to spálí.`;
  const sim = foods.filter(o => o !== f && o.cat === f.cat).sort((a, b) => Math.abs(a.per.kcal - P.kcal) - Math.abs(b.per.kcal - P.kcal)).slice(0, 8);
  const row = (l, v, u = "g", sub) => `<tr${sub ? ' class="sub"' : ""}><th scope="row">${l}</th><td>${v == null ? "–" : g1(v) + "\u00a0" + u}</td></tr>`;
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `Kolik kalorií má ${low}?`,
      acceptedAnswer: { "@type": "Answer", text: desc } }] },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Kolik kalorií", item: `${SITE}/kalorie/` },
      { "@type": "ListItem", position: 2, name, item: `${SITE}/kalorie/${f.slug}/` }] }
  ];
  return head({ title: `Kolik kalorií má ${low}? ${k0(P.kcal)} kcal na 100 g – Sousto`, desc, path: `/kalorie/${f.slug}/`, ld }) + `
<nav class="crumbs" aria-label="Drobečková navigace"><a href="/kalorie/">Kolik kalorií</a> › <a href="/kalorie/#${slugOf(f.cat[1])}">${esc(f.cat[1])}</a></nav>
<h1>Kolik kalorií má ${esc(low)}</h1>
<div class="big"><b>${k0(P.kcal)}</b><span>kcal<br>na 100 g</span></div>
<p class="lead">${esc(main.cs.replace(/^\p{Ll}/u, c => c.toUpperCase()))}${/\d\s?(g|ml)\b/.test(main.cs) ? "" : ` (${k0(main.g)}\u00a0g)`} má <strong>${k0(mk)}\u00a0kcal</strong>, ${g1(P.p * main.g / 100)}\u00a0g bílkovin, ${g1(P.c * main.g / 100)}\u00a0g sacharidů a ${g1(P.f * main.g / 100)}\u00a0g tuků.</p>
<a class="cta" href="/#food=${encodeURIComponent(f.id)}">Zapsat v Soustu</a>
<h2>Porce</h2>
<table class="por"><thead><tr><th scope="col">Porce</th><th scope="col">kcal</th><th scope="col">Bílkoviny</th></tr></thead><tbody>
${portions.map(p => `<tr><th scope="row">${esc(pl(p))}</th><td>${k0(P.kcal * p.g / 100)}</td><td>${g1(P.p * p.g / 100)}\u00a0g</td></tr>`).join("\n")}
<tr><th scope="row">100 g</th><td>${k0(P.kcal)}</td><td>${g1(P.p)}\u00a0g</td></tr>
</tbody></table>
<h2>Živiny ve 100 g</h2>
<table class="nut"><tbody>
${row("Energie", P.kcal, "kcal")}
${row("Bílkoviny", P.p)}
${row("Sacharidy", P.c)}
${row("z toho cukry", P.sug, "g", true)}
${row("Tuky", P.f)}
${row("Vláknina", P.fib)}
${row("Sůl", P.salt)}
</tbody></table>
<h2>Kolik to spálí</h2>
<p>${esc(main.cs.replace(/^\p{Ll}/u, c => c.toUpperCase()))} (${k0(mk)} kcal) spálí člověk se 70 kg zhruba za <strong>${walkMin(mk)} minut chůze</strong> nebo <strong>${runMin(mk)} minut běhu</strong>.</p>
${sim.length ? `<h2>Podobné potraviny</h2>
<ul class="sim">${sim.map(o => `<li><a href="/kalorie/${o.slug}/"><span>${esc(o.cs)}</span><small>${k0(o.per.kcal)} kcal</small></a></li>`).join("")}</ul>` : ""}
${APP}
` + foot();
}

function index() {
  const groups = CATS.map(([, label]) => [label, foods.filter(f => f.cat[1] === label).sort((a, b) => a.cs.localeCompare(b.cs, "cs"))]).filter(([, l]) => l.length);
  const desc = `Tabulka kalorií ${foods.length} potravin a českých jídel: rohlík, svíčková, guláš, pivo, ovoce, zelenina i jídla z jídelny. Kalorie, bílkoviny, sacharidy a tuky na 100 g i na porci.`;
  return head({ title: "Kolik kalorií má… Tabulka kalorií potravin a jídel – Sousto", desc, path: "/kalorie/" }) + `
<h1>Kolik kalorií má…</h1>
<p class="lead">${foods.length} potravin a českých jídel s kaloriemi, bílkovinami, sacharidy a tuky. Hodnoty na 100 g i na běžnou porci.</p>
<p class="more"><a href="/kalorie/obchody/">${prods.length} produktů z obchodů</a> (Kofola, Nutella, Activia…)${chains.length ? ` · <a href="/kalorie/restaurace/">${chainItems.length} jídel z řetězců</a> (McDonald's, KFC…)` : ""}</p>
<label class="find"><span>Hledat</span><input id="q" type="search" placeholder="třeba svíčková, rohlík, pivo…" autocomplete="off"></label>
<p id="none" class="none" hidden>Nic takového tu není. Zkus jiné slovo.</p>
${groups.map(([label, list]) => `<section class="grp" id="${slugOf(label)}"><h2>${esc(label)}</h2><ul class="all">
${list.map(f => `<li data-s="${esc(fold(f.cs + " " + f.en))}"><a href="/kalorie/${f.slug}/"><span>${esc(f.cs)}</span><small>${k0(f.per.kcal)} kcal</small></a></li>`).join("\n")}
</ul></section>`).join("\n")}
<script src="/kalorie/k.js"></script>
` + foot();
}

const CSS = `@font-face{font-family:Unbounded;src:url(/fonts/unbounded-latin-wght-normal.woff2) format("woff2");font-weight:200 900;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Unbounded;src:url(/fonts/unbounded-latin-ext-wght-normal.woff2) format("woff2");font-weight:200 900;font-display:swap;unicode-range:U+0100-02AF}
@font-face{font-family:Figtree;src:url(/fonts/figtree-latin-400-normal.woff2) format("woff2");font-weight:400;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Figtree;src:url(/fonts/figtree-latin-ext-400-normal.woff2) format("woff2");font-weight:400;font-display:swap;unicode-range:U+0100-02AF}
@font-face{font-family:Figtree;src:url(/fonts/figtree-latin-700-normal.woff2) format("woff2");font-weight:700;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F}
@font-face{font-family:Figtree;src:url(/fonts/figtree-latin-ext-700-normal.woff2) format("woff2");font-weight:700;font-display:swap;unicode-range:U+0100-02AF}
:root{--bg:#fff;--ink:#1f3119;--mut:#55654c;--line:#dfe5cf;--soft:#eef3e2;--pis:#b5d06a;--pick:#22351c;--ras:#d6335a;color-scheme:light}
@media (prefers-color-scheme:dark){:root{--bg:#22351c;--ink:#f1f5e6;--mut:#c8d4bc;--line:#3e5836;--soft:#314b2a;--ras:#ff86a1;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.55 Figtree,system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}
main,footer,.top{max-width:720px;margin:0 auto;padding:0 20px}
.top{display:flex;align-items:center;justify-content:space-between;padding-top:16px;padding-bottom:8px}
.logo img{display:block;height:28px;width:auto}
.open{font-weight:700;color:var(--ink);text-decoration:none;border:2px solid var(--line);border-radius:999px;padding:8px 14px;font-size:15px}
h1,h2{font-family:Unbounded,Figtree,sans-serif;letter-spacing:-.02em;line-height:1.15;font-weight:700}
h1{font-size:clamp(26px,6vw,38px);margin:18px 0 14px;text-wrap:balance}
h2{font-size:20px;margin:34px 0 12px}
a{color:inherit}
.crumbs{font-size:14px;color:var(--mut);margin-top:8px}.crumbs a{color:var(--mut)}
.big{display:flex;align-items:center;gap:14px;margin:8px 0 14px}
.big b{font-family:Unbounded,sans-serif;font-size:64px;line-height:1;letter-spacing:-.04em}
.big span{color:var(--mut);font-weight:700;line-height:1.2}
.lead{font-size:19px;margin:0 0 18px}
.cta{display:inline-block;background:var(--pick);color:var(--pis);font:700 16px Unbounded,sans-serif;text-decoration:none;border-radius:18px;padding:16px 22px}
@media (prefers-color-scheme:dark){.cta{background:var(--pis);color:var(--pick)}}
table{border-collapse:collapse;width:100%;max-width:480px}
th,td{padding:10px 8px;border-bottom:1px solid var(--line);text-align:left;font-variant-numeric:tabular-nums}
td{text-align:right;font-weight:700}
thead th{font-size:14px;color:var(--mut);font-weight:700}
thead th:not(:first-child){text-align:right}
tbody th{font-weight:400}
tr.sub th{padding-left:22px;color:var(--mut)}
ul.sim,ul.all{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:8px}
ul.sim a,ul.all a{display:flex;justify-content:space-between;gap:10px;background:var(--soft);border-radius:14px;padding:12px 14px;text-decoration:none}
ul.sim small,ul.all small{color:var(--mut);white-space:nowrap;font-weight:700}
.app{background:var(--soft);border-radius:22px;padding:6px 20px 22px;margin:40px 0 10px}
.app h2{margin-top:18px}
.find{display:grid;gap:6px;margin:10px 0 6px;font-weight:700}
.find input{font:inherit;color:inherit;background:var(--bg);border:2px solid var(--line);border-radius:14px;padding:12px 14px;width:100%;max-width:480px}
.none{color:var(--mut)}
.more{font-weight:700}
.small{font-size:14px;color:var(--mut)}
footer{color:var(--mut);font-size:14px;margin-top:40px;padding-bottom:40px;border-top:1px solid var(--line);padding-top:16px}
:focus-visible{outline:3px solid var(--ras);outline-offset:2px}
`;

// The index's search box: every typed word must be in the name (Czech or English), accents don't matter.
const JS = `(() => {
  const q = document.getElementById("q"), none = document.getElementById("none");
  const fold = s => s.toLowerCase().normalize("NFD").replace(/[\\u0300-\\u036f]/g, "");
  const items = [...document.querySelectorAll("li[data-s]")], groups = [...document.querySelectorAll(".grp")];
  q.addEventListener("input", () => {
    const words = fold(q.value).split(/\\s+/).filter(Boolean);
    let shown = 0;
    for (const li of items) { const ok = words.every(w => li.dataset.s.includes(w)); li.hidden = !ok; if (ok) shown++; }
    for (const g of groups) g.hidden = !g.querySelector("li:not([hidden])");
    none.hidden = shown > 0;
  });
})();
`;

// The box at the end of each page: what Sousto is.
const APP = `<aside class="app"><h2>Počítej kalorie bez stresu</h2><p>Sousto ti spočítá kalorie, bílkoviny i pití. Naskenuješ čárový kód, vyfotíš etiketu nebo vybereš z ${foods.length} potravin a jídel z jídelny. Zdarma, bez účtu, data zůstávají v telefonu.</p><a class="cta" href="/">Otevřít Sousto</a></aside>`;

/* ---------- products from Czech shops (data/products-cz.json, Open Food Facts) ---------- */
const PK = JSON.parse(readFileSync(join(ROOT, "data/products-cz.json"), "utf8"));
const title1 = s => s && s === s.toLowerCase() ? s.replace(/(^|[\s-])\p{Ll}/gu, c => c.toUpperCase()) : s;
// "COCA-COLA SERVICES SA/NV" -> "Coca-Cola": no company forms, and shouting brands said normally.
const brandOf = s => { s = (s || "").split(",")[0].replace(/\b(services|sa\/nv|s\.\s?r\.\s?o\.?|spol\.?|a\.\s?s\.?|gmbh|ltd\.?|inc\.?|ag|sa|nv|bv|plc|co\.?\s?kg|kg)\b\.?/gi, " ").replace(/\s+/g, " ").trim();
  return s.length > 3 && s === s.toUpperCase() && /\p{Lu}{4}/u.test(s) ? title1(s.toLowerCase()) : title1(s); };
const DRINK = /\b(kola|cola|coca|pepsi|fanta|sprite|kofola|d[žz]us|juice|n[áa]poj|drink|pivo|le[žz][áa]k|nealko|lager|beer|limon[áa]d|voda|water|minerál|m[ée]ko|mléko|milk|kef[ií]r|sirup|[čc]aj\b|tea\b|energy|v[ií]no|wine|smoothie|shake|ice tea|tonic|cider|mošt)/i;
const OFFNOTE = `Údaje o produktu jsou z databáze <a href="https://world.openfoodfacts.org">Open Food Facts</a> (licence ODbL, © přispěvatelé Open Food Facts), jak je opsali lidé z obalu. Recepty se mění, platí údaje na obalu výrobku, který držíš v ruce.`;
const usedP = new Set(used.keys()), BR = new Map();
const prods = PK.rows.filter(r => /[a-zà-ž]{3}/i.test(r[1] || "") && !/[\u0400-\u04ff]/.test(r[1]) && r[4] >= 0 && r[4] <= 900 && !(r[4] === 0 && !(r[5] || r[6] || r[7]) && !/zero|light|bez cukru|0\s?%|voda|water|max/i.test(r[1] + " " + r[3])))
  .map(([code, name, en, brand, kcal, p, c, f, fib, sug, salt, serving, more]) => {
    brand = brandOf(brand); name = title1(name.trim());
    // One spelling per brand ("Billa bio", "Billa Bio"; "Bob Snail", "Bob-snail"): the first one met.
    const bk = slugOf(brand); if (bk) { if (!BR.has(bk)) BR.set(bk, brand); brand = BR.get(bk); }
    const withB = brand && !fold(name).includes(fold(brand)) ? `${name} (${brand})` : name;
    let slug = slugOf(brand && !fold(name).includes(fold(brand)) ? `${name} ${brand}` : name) || code;
    if (usedP.has(slug)) slug += "-" + code.slice(-4);
    if (usedP.has(slug)) return null;
    usedP.add(slug);
    return { code, name, en, brand, full: withB, slug, per: { kcal, p, c, f, fib, sug, salt }, serving: +serving || 0, ml: DRINK.test(name + " " + en), more: more || [] };
  }).filter(Boolean);

/* ---------- restaurant chains (data/chains.json, from the chains' own tables) ---------- */
const CJ = JSON.parse(readFileSync(join(ROOT, "data/chains.json"), "utf8"));
const chains = CJ.chains.map(c => ({ ...c, slug: slugOf(c.name.replace(/'/g, "")) }));
const chainItems = CJ.rows.map(([id, ci, name, alt, kcal, p, c, f, fib, sug, salt, portions]) => {
  const ch = chains[ci];
  let slug = fold(name).includes(fold(ch.name)) ? slugOf(name.replace(/'/g, "")) : ch.slug + "-" + slugOf(name.replace(/'/g, ""));
  if (usedP.has(slug)) slug += "-" + ci;
  if (usedP.has(slug)) return null;
  usedP.add(slug);
  const cup = ch.id === "sb" && portions.some(q => /^(Short|Tall|Grande|Venti|Trenta|Solo|Doppio)$/.test(q[1]));
  return { id, ch, name, alt, slug, cup, per: { kcal, p, c, f, fib, sug, salt }, portions, ml: cup || portions.some(q => /\d\s?(ml|l)$/.test(q[1])) };
}).filter(Boolean);
const CHNOTE = c => `Hodnoty jsou z oficiální tabulky výživových hodnot ${esc(c.name)} (<a href="${esc(c.url)}">zdroj</a>, ${esc(c.date)}), opsané beze změn. Sousto každý řádek kontroluje (energie musí sedět s bílkovinami, sacharidy a tuky; porce s hodnotami na 100 g) a položky s chybou v tabulce vynechává. Skutečná porce v restauraci se může trochu lišit.`;

const zOf = n => (/^[sszšžSZŠŽ]/.test(n) ? "ze " : "z ") + n;
function chainPage(x) {
  const P = x.per, u = x.ml ? "ml" : "g", c = x.ch, pts = x.portions.filter(q => q[0] > 0), p0 = pts[0];
  const plab = q => q[1] ? `${esc(q[1])} (${k0(q[0])}\u00a0${u})` : `Porce ${k0(q[0])}\u00a0${u}`;
  const pk = q => P.kcal * q[0] / 100;
  const full = `${x.name} (${c.name})`;
  const desc = `${x.name} ${zOf(c.name)} má ${p0 ? `${k0(pk(p0))} kcal (${p0[1] ? p0[1] + ", " : ""}${k0(p0[0])} ${u})` : `${k0(P.kcal)} kcal na 100 ${u}`}${pts.length > 1 ? `, ${pts.slice(1).map(q => `${q[1] || k0(q[0]) + " " + u} ${k0(pk(q))} kcal`).join(", ")}` : ""}. Na 100 ${u}: ${k0(P.kcal)} kcal, bílkoviny ${g1(P.p)} g, sacharidy ${g1(P.c)} g, tuky ${g1(P.f)} g. Podle oficiální tabulky ${c.name}.`;
  const same = chainItems.filter(o => o !== x && o.ch === c).sort((a, b) => Math.abs(a.per.kcal - P.kcal) - Math.abs(b.per.kcal - P.kcal)).slice(0, 8);
  const row = (l, v, unit = "g", sub) => `<tr${sub ? ' class="sub"' : ""}><th scope="row">${l}</th><td>${v == null ? "–" : g1(v) + "\u00a0" + unit}</td>${p0 ? `<td>${v == null ? "–" : g1(v * p0[0] / 100) + "\u00a0" + unit}</td>` : ""}</tr>`;
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `Kolik kalorií má ${full}?`, acceptedAnswer: { "@type": "Answer", text: desc } }] },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Kolik kalorií", item: `${SITE}/kalorie/` },
      { "@type": "ListItem", position: 2, name: "Restaurace a kavárny", item: `${SITE}/kalorie/restaurace/` },
      { "@type": "ListItem", position: 3, name: full, item: `${SITE}/kalorie/${x.slug}/` }] }
  ];
  return head({ title: `Kolik kalorií má ${full}? ${p0 ? k0(pk(p0)) + " kcal" : k0(P.kcal) + " kcal na 100 " + u} – Sousto`, desc, path: `/kalorie/${x.slug}/`, ld }) + `
<nav class="crumbs" aria-label="Drobečková navigace"><a href="/kalorie/">Kolik kalorií</a> › <a href="/kalorie/restaurace/">Restaurace a kavárny</a> › <a href="/kalorie/restaurace/#${c.slug}">${esc(c.name)}</a></nav>
<h1>Kolik kalorií má ${esc(x.name)} ${esc(zOf(c.name))}</h1>
<div class="big"><b>${k0(p0 ? pk(p0) : P.kcal)}</b><span>kcal<br>${p0 ? (p0[1] ? esc(p0[1]) : "porce") : "na 100 " + u}</span></div>
${pts.length > 1 ? `<table class="nut"><thead><tr><th scope="col">Velikost</th><th scope="col">Energie</th></tr></thead><tbody>${pts.map(q => `<tr><th scope="row">${plab(q)}</th><td>${k0(pk(q))}\u00a0kcal</td></tr>`).join("")}</tbody></table>` : `<p class="lead">${p0 ? `${plab(p0)} má <strong>${k0(pk(p0))}\u00a0kcal</strong>, ${g1(P.p * p0[0] / 100)}\u00a0g bílkovin, ${g1(P.c * p0[0] / 100)}\u00a0g sacharidů a ${g1(P.f * p0[0] / 100)}\u00a0g tuků.` : `100\u00a0${u} má <strong>${k0(P.kcal)}\u00a0kcal</strong>.`}</p>`}
<a class="cta" href="/#food=c:${x.id}">Zapsat v Soustu</a>
<h2>Výživové hodnoty</h2>
<table class="nut"><thead><tr><th scope="col">Živina</th><th scope="col">100\u00a0${u}</th>${p0 ? `<th scope="col">${plab(p0)}</th>` : ""}</tr></thead><tbody>
${row("Energie", P.kcal, "kcal")}
${row("Bílkoviny", P.p)}
${row("Sacharidy", P.c)}
${row("z toho cukry", P.sug, "g", true)}
${row("Tuky", P.f)}
${row("Vláknina", P.fib)}
${row("Sůl", P.salt)}
</tbody></table>
${x.cup ? `<p class="small">Starbucks uvádí nápoje jen na velikost kelímku; 100 ml je přepočteno z velikosti kelímku (Short 236 ml, Tall 354, Grande 473, Venti 591, studená Venti 709). Kalorie každé velikosti sedí přesně s tabulkou.</p>` : ""}
<h2>Kolik to spálí</h2>
<p>${p0 ? `${p0[1] ? esc(p0[1]) : "Porce"} (${k0(pk(p0))} kcal)` : `100 ${u} (${k0(P.kcal)} kcal)`} spálí člověk se 70 kg zhruba za <strong>${walkMin(p0 ? pk(p0) : P.kcal)} minut chůze</strong> nebo <strong>${runMin(p0 ? pk(p0) : P.kcal)} minut běhu</strong>.</p>
${same.length ? `<h2>Další ${esc(zOf(c.name))}</h2><ul class="sim">${same.map(o => `<li><a href="/kalorie/${o.slug}/"><span>${esc(o.name)}</span><small>${k0(o.per.kcal)} kcal / 100 ${o.ml ? "ml" : "g"}</small></a></li>`).join("")}</ul>` : ""}
${APP}
` + foot(CHNOTE(c));
}

function chainIndex() {
  const desc = `Kalorie a výživové hodnoty ${chainItems.length} jídel a nápojů z ${chains.map(c => c.name).join(", ")}. Na porci i na 100 g, podle oficiálních tabulek řetězců.`;
  return head({ title: "Kalorie jídel z restaurací a kaváren – Sousto", desc, path: "/kalorie/restaurace/" }) + `
<nav class="crumbs" aria-label="Drobečková navigace"><a href="/kalorie/">Kolik kalorií</a></nav>
<h1>Kalorie z restaurací a kaváren</h1>
<p class="lead">${chainItems.length} jídel a nápojů z řetězců v Česku, jen z jejich vlastních tabulek výživových hodnot. U každého porce, kterou dostaneš, i hodnoty na 100 g.</p>
<label class="find"><span>Hledat</span><input id="q" type="search" placeholder="třeba big mac, zinger, latte…" autocomplete="off"></label>
<p id="none" class="none" hidden>Nic takového tu není. Zkus jiné slovo.</p>
${chains.map(c => { const l = chainItems.filter(x => x.ch === c).sort((a, b) => a.name.localeCompare(b.name, "cs")); return l.length ? `<section class="grp" id="${c.slug}"><h2>${esc(c.name)}</h2><p class="small">Zdroj: <a href="${esc(c.url)}">oficiální tabulka ${esc(c.name)}</a>, ${esc(c.date)}.</p><ul class="all">
${l.map(x => { const q = x.portions[0]; return `<li data-s="${esc(fold(x.name + " " + x.alt + " " + c.name))}"><a href="/kalorie/${x.slug}/"><span>${esc(x.name)}</span><small>${q ? k0(x.per.kcal * q[0] / 100) + " kcal" : k0(x.per.kcal) + " kcal / 100 " + (x.ml ? "ml" : "g")}</small></a></li>`; }).join("\n")}
</ul></section>` : ""; }).join("\n")}
<script src="/kalorie/k.js"></script>
` + foot("Hodnoty jsou z oficiálních tabulek výživových hodnot řetězců (odkazy u každého řetězce), opsané beze změn. Položky, u kterých tabulka obsahuje zjevnou chybu, Sousto vynechává. Skutečná porce v restauraci se může trochu lišit.");
}

function prodPage(x) {
  const P = x.per, u = x.ml ? "ml" : "g", sv = x.serving, sk = sv ? P.kcal * sv / 100 : P.kcal;
  const low = x.full;
  const desc = `${x.full} má ${k0(P.kcal)} kcal na 100 ${u}${sv ? `, jedna porce (${k0(sv)} ${u}) ${k0(sk)} kcal` : ""}. Bílkoviny ${g1(P.p)} g, sacharidy ${g1(P.c)} g, tuky ${g1(P.f)} g na 100 ${u}. Údaje z obalu (Open Food Facts).`;
  const sameB = x.brand ? prods.filter(o => o !== x && o.brand === x.brand).sort((a, b) => Math.abs(a.per.kcal - P.kcal) - Math.abs(b.per.kcal - P.kcal)).slice(0, 6) : [];
  const words = fold(x.name).split(/[^a-z0-9]+/).filter(w => w.length > 3);
  const like = prods.filter(o => o !== x && o.brand !== x.brand && words.some(w => fold(o.name).includes(w))).slice(0, 6);
  const row = (l, v, unit = "g", sub) => `<tr${sub ? ' class="sub"' : ""}><th scope="row">${l}</th><td>${v == null ? "–" : g1(v) + "\u00a0" + unit}</td>${sv ? `<td>${v == null ? "–" : g1(v * sv / 100) + "\u00a0" + unit}</td>` : ""}</tr>`;
  const ld = [
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: [{ "@type": "Question", name: `Kolik kalorií má ${low}?`, acceptedAnswer: { "@type": "Answer", text: desc } }] },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Kolik kalorií", item: `${SITE}/kalorie/` },
      { "@type": "ListItem", position: 2, name: "Produkty z obchodů", item: `${SITE}/kalorie/obchody/` },
      { "@type": "ListItem", position: 3, name: x.full, item: `${SITE}/kalorie/${x.slug}/` }] }
  ];
  const list = l => `<ul class="sim">${l.map(o => `<li><a href="/kalorie/${o.slug}/"><span>${esc(o.full)}</span><small>${k0(o.per.kcal)} kcal</small></a></li>`).join("")}</ul>`;
  return head({ title: `Kolik kalorií má ${x.full}? ${k0(P.kcal)} kcal na 100 ${u} – Sousto`, desc, path: `/kalorie/${x.slug}/`, ld }) + `
<nav class="crumbs" aria-label="Drobečková navigace"><a href="/kalorie/">Kolik kalorií</a> › <a href="/kalorie/obchody/">Produkty z obchodů</a>${x.brand ? ` › <a href="/kalorie/obchody/#${slugOf(x.brand)}">${esc(x.brand)}</a>` : ""}</nav>
<h1>Kolik kalorií má ${esc(low)}</h1>
<div class="big"><b>${k0(P.kcal)}</b><span>kcal<br>na 100 ${u}</span></div>
<p class="lead">${sv ? `Jedna porce (${k0(sv)}\u00a0${u}) má <strong>${k0(sk)}\u00a0kcal</strong>, ${g1(P.p * sv / 100)}\u00a0g bílkovin, ${g1(P.c * sv / 100)}\u00a0g sacharidů a ${g1(P.f * sv / 100)}\u00a0g tuků.` : `100\u00a0${u} má <strong>${k0(P.kcal)}\u00a0kcal</strong>, ${g1(P.p)}\u00a0g bílkovin, ${g1(P.c)}\u00a0g sacharidů a ${g1(P.f)}\u00a0g tuků.`}</p>
<a class="cta" href="/#code=${x.code}">Zapsat v Soustu</a>
<h2>Výživové hodnoty</h2>
<table class="nut"><thead><tr><th scope="col">Živina</th><th scope="col">100\u00a0${u}</th>${sv ? `<th scope="col">Porce ${k0(sv)}\u00a0${u}</th>` : ""}</tr></thead><tbody>
${row("Energie", P.kcal, "kcal")}
${row("Bílkoviny", P.p)}
${row("Sacharidy", P.c)}
${row("z toho cukry", P.sug, "g", true)}
${row("Tuky", P.f)}
${row("Vláknina", P.fib)}
${row("Sůl", P.salt)}
</tbody></table>
<p class="small">Čárový kód ${esc(x.code)}${x.more.length ? ` (i ${x.more.map(esc).join(", ")})` : ""} · <a href="https://world.openfoodfacts.org/product/${x.code}">v Open Food Facts</a></p>
<h2>Kolik to spálí</h2>
<p>${sv ? `Jedna porce (${k0(sk)} kcal)` : `100 ${u} (${k0(sk)} kcal)`} spálí člověk se 70 kg zhruba za <strong>${walkMin(sk)} minut chůze</strong> nebo <strong>${runMin(sk)} minut běhu</strong>.</p>
${sameB.length ? `<h2>Další od ${esc(x.brand)}</h2>${list(sameB)}` : ""}
${like.length ? `<h2>Podobné produkty</h2>${list(like)}` : ""}
${APP}
` + foot(OFFNOTE);
}

function prodIndex() {
  const byB = new Map();
  for (const x of [...prods].sort((a, b) => (a.brand || "~").localeCompare(b.brand || "~", "cs") || a.name.localeCompare(b.name, "cs"))) {
    const b = x.brand || "Bez značky"; if (!byB.has(b)) byB.set(b, []); byB.get(b).push(x);
  }
  const desc = `Kalorie a výživové hodnoty ${prods.length} produktů z českých obchodů: Kofola, Nutella, Activia, Budvar, Lindt, Milbona a další. Na 100 g i na porci, podle údajů z obalu.`;
  return head({ title: "Kalorie produktů z obchodů – Sousto", desc, path: "/kalorie/obchody/" }) + `
<nav class="crumbs" aria-label="Drobečková navigace"><a href="/kalorie/">Kolik kalorií</a></nav>
<h1>Kalorie produktů z obchodů</h1>
<p class="lead">${prods.length} nejskenovanějších produktů z českých obchodů, podle značek. Hodnoty z obalu na 100 g a na porci.</p>
<label class="find"><span>Hledat</span><input id="q" type="search" placeholder="třeba kofola, activia, lindt…" autocomplete="off"></label>
<p id="none" class="none" hidden>Nic takového tu není. Zkus jiné slovo, nebo naskenuj čárový kód v Soustu.</p>
${[...byB].map(([b, l]) => `<section class="grp" id="${slugOf(b)}"><h2>${esc(b)}</h2><ul class="all">
${l.map(x => `<li data-s="${esc(fold(x.name + " " + x.en + " " + x.brand))}"><a href="/kalorie/${x.slug}/"><span>${esc(x.name)}</span><small>${k0(x.per.kcal)} kcal</small></a></li>`).join("\n")}
</ul></section>`).join("\n")}
<script src="/kalorie/k.js"></script>
` + foot(OFFNOTE);
}

// Start clean, so a renamed or removed food leaves no page behind.
if (existsSync(OUT)) for (const d of readdirSync(OUT, { withFileTypes: true })) if (d.isDirectory()) rmSync(join(OUT, d.name), { recursive: true });
mkdirSync(OUT, { recursive: true });
for (const f of foods) { mkdirSync(join(OUT, f.slug), { recursive: true }); writeFileSync(join(OUT, f.slug, "index.html"), page(f)); }
writeFileSync(join(OUT, "index.html"), index());
for (const x of prods) { mkdirSync(join(OUT, x.slug), { recursive: true }); writeFileSync(join(OUT, x.slug, "index.html"), prodPage(x)); }
mkdirSync(join(OUT, "obchody"), { recursive: true }); writeFileSync(join(OUT, "obchody", "index.html"), prodIndex());
for (const x of chainItems) { mkdirSync(join(OUT, x.slug), { recursive: true }); writeFileSync(join(OUT, x.slug, "index.html"), chainPage(x)); }
mkdirSync(join(OUT, "restaurace"), { recursive: true }); writeFileSync(join(OUT, "restaurace", "index.html"), chainIndex());
writeFileSync(join(OUT, "k.css"), CSS);
writeFileSync(join(OUT, "k.js"), JS);
writeFileSync(join(ROOT, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/</loc><lastmod>${TODAY}</lastmod></url>
<url><loc>${SITE}/kalorie/</loc><lastmod>${TODAY}</lastmod></url>
<url><loc>${SITE}/kalorie/obchody/</loc><lastmod>${TODAY}</lastmod></url>
<url><loc>${SITE}/kalorie/restaurace/</loc><lastmod>${TODAY}</lastmod></url>
${[...foods, ...prods, ...chainItems].map(f => `<url><loc>${SITE}/kalorie/${f.slug}/</loc><lastmod>${TODAY}</lastmod></url>`).join("\n")}
</urlset>
`);
writeFileSync(join(ROOT, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`${foods.length} foods + ${prods.length} products + ${chainItems.length} chain items + indexes -> kalorie/, sitemap.xml, robots.txt`);

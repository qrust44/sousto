import { STR, t, setLang, getLang, fmt, fmt1, detectLang } from "./i18n.js";
import { FOODS, norm, DIETS, fits, isFV, fvKind, IDEAS, ideaFits } from "./foods.js";
import * as S from "./store.js";
import { startScan, lookupOFF, searchOFF, validEAN, scanImage } from "./scan.js";
import { readLabel } from "./label.js";
import * as C from "./cloud.js";
import { loadPack, findCode, searchPack } from "./offline.js";
import { loadChains, chainItem, chainRow, searchChains } from "./chains.js";
import { makeGuide } from "./guide.js";
import { G, tile, bigRing } from "./art.js";
import { initFeel, crumbs } from "./feel.js";

const VERSION = "2.2.0";
const $ = s => document.querySelector(s);
const app = $("#app");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r5 = v => Math.round(v / 5) * 5, r10 = v => Math.round(v / 10) * 10, r50 = v => Math.round(v / 50) * 50;

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const isMobile = isIOS || isAndroid || /Mobile|Mobi/.test(ua);
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
let installEvt = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; });

const P = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  bell: P('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>'),
  scan: P('<path d="M3 7V4h3M18 4h3v3M21 17v3h-3M6 20H3v-3M7 8v8M10 8v8M13 8v8M16 8v8"/>'),
  search: P('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>'),
  quick: P('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  recent: P('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  left: P('<path d="m15 18-6-6 6-6"/>'), right: P('<path d="m9 18 6-6-6-6"/>'),
  x: P('<path d="M18 6 6 18M6 6l12 12"/>'),
  star: P('<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>'),
  starOn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
  share: P('<path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/>'),
  dots: P('<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>'),
  menu: P('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  target: P('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/>'),
  bars: P('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
  phone: P('<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M11 18.5h2"/>'),
  lock: P('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>'),
  dotsH: P('<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>'),
  back: P('<path d="m15 18-6-6 6-6"/>'), book: P('<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/>'),
  tabs: P('<rect x="4" y="7" width="13" height="13" rx="2"/><path d="M8 4h10a2 2 0 0 1 2 2v10"/>'),
  plus: P('<path d="M12 5v14M5 12h14"/>'), minus: P('<path d="M5 12h14"/>'),
  drop: P('<path d="M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0C6 9.9 12 3.5 12 3.5z"/>'),
  cart: P('<path d="M3 4h2.2l2.3 11h10.3L20 8H6.3"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="16.5" cy="19.5" r="1.4"/>'),
  check: P('<path d="m5 12.5 4.5 4.5L19 7.5"/>'), copy: P('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
  photo: P('<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/>'),
  trash: P('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13"/>'), edit: P('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
};
// The bitten ring. Bites are cut out with a mask, so it works in one colour on anything.
const LOGO = (cls = "") => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><mask id="lb${cls}" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="#fff"/><circle cx="67.1" cy="11.6" r="13.5"/><circle cx="79.7" cy="20.3" r="13.5"/><circle cx="88.4" cy="32.9" r="13.5"/></mask><circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" stroke-width="16" mask="url(#lb${cls})"/></svg>`;
// The wordmark: "soust" and the bitten ring as the last o. D = ring height, S = ring thickness, both in em.
// The letter o in Unbounded 800 is .605em tall and about .17em thick at the top.
const RING = { D: .68, S: .168 };
let wmN = 0;
function ringO(D = RING.D, S = RING.S) {
  const H = D / .84, sw = S / H * 100, r = 42 - sw / 2, id = "wm" + (wmN++);
  return `<svg class="wo" viewBox="0 0 100 100" aria-hidden="true" style="width:${H.toFixed(3)}em;height:${H.toFixed(3)}em;vertical-align:${(.2875 - H / 2).toFixed(3)}em"><mask id="${id}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120"><rect x="-10" y="-10" width="120" height="120" fill="#fff"/><circle cx="67.1" cy="11.6" r="13.5"/><circle cx="79.7" cy="20.3" r="13.5"/><circle cx="88.4" cy="32.9" r="13.5"/></mask><circle cx="50" cy="50" r="${r.toFixed(2)}" fill="none" stroke="currentColor" stroke-width="${sw.toFixed(2)}" mask="url(#${id})"/></svg>`;
}
const WORD = (cls = "") => `<span class="wm ${cls}" role="img" aria-label="sousto">soust${ringO()}</span>`;
const bites = (deg, R = 98, r = 15) => [-15, 0, 15].map(o => { const a = (deg + o) * Math.PI / 180; return `<circle cx="${(100 + R * Math.cos(a)).toFixed(1)}" cy="${(100 + R * Math.sin(a)).toFixed(1)}" r="${r}" fill="#000"/>`; }).join("");

/* ---------- settings and targets ---------- */
const NUTS = [["p", "protein"], ["c", "carbs"], ["f", "fat"], ["fib", "fiber"], ["sug", "sugar"], ["salt", "salt"]];
// What's shown for a tracking choice. Carnivore leaves out fibre: there's nothing to get it from.
const tracked = (tr, diet = ST.diet) => ({ kcal: [], protein: ["p"], macros: ["p", "c", "f"], all: ["p", "c", "f", "fib", "sug", "salt"] }[tr] || ["p"]).filter(k => !(diet === "carni" && k === "fib"));
const THEMES = ["light", "dark", "auto"];
const DEF = { lang: null, track: "protein", goal: "keep", diet: "omni", emph: [], auto: true, body: { sex: "m", age: 30, height: 175, weight: 75, act: 2, wk: 1, type: "gym", dur: 60 }, kcal: { rest: 2200, train: 2550 }, tg: { p: 120, c: 260, f: 75, fib: 30, sug: 55, salt: 5 }, onboarded: false, waterMode: "auto", water: 2000, adj: 0, snooze: null, rem: { on: false, list: [] }, units: "metric", theme: "auto", badge: true };
// Reminders: meals, three for drinks, weighing on one day of the week.
const REM_DEF = [{ k: "b", on: false, t: "08:00" }, { k: "l", on: true, t: "12:30" }, { k: "d", on: true, t: "18:30" }, { k: "w", on: true, t: "10:00" }, { k: "w", on: true, t: "15:00" }, { k: "w", on: false, t: "19:00" }, { k: "kg", on: false, t: "07:30", d: 1 }, { k: "wk", on: true, t: "19:00", d: 0 }];
const EMPH = ["fv", "fruit", "veg", "prot", "fib", "sug", "salt"];
// A number from anywhere (a field, a backup, an old version), kept within sane bounds; d if it isn't one.
const num = (v, a, b, d) => { v = typeof v === "string" ? parseFloat(v.replace(",", ".")) : +v; return Number.isFinite(v) ? clamp(v, a, b) : d; };
const oneOf = (v, list, d) => list.includes(v) ? v : d;
const UNITS = ["metric", "uk", "us"];
// A first guess from the phone's language: US English gets pounds and ounces, British English stone and pints.
const guessUnits = () => { const l = (navigator.languages?.[0] || navigator.language || "").toLowerCase(); return /^en-(us|lr|mm)$/.test(l) ? "us" : l === "en-gb" ? "uk" : "metric"; };
const isObj = v => !!v && typeof v === "object" && !Array.isArray(v);
// Settings are read through this, so a broken backup or an old version can't break the app.
function cleanST(raw) {
  const s = isObj(raw) ? raw : {}, D = DEF, b = isObj(s.body) ? s.body : {}, k = isObj(s.kcal) ? s.kcal : {}, tg = isObj(s.tg) ? s.tg : {};
  const rest = Math.round(num(k.rest, 500, 10000, D.kcal.rest));
  const out = {
    lang: oneOf(s.lang, ["en", "cs"], null), track: oneOf(s.track, ["kcal", "protein", "macros", "all"], D.track),
    goal: oneOf(s.goal, ["lose", "keep", "gain"], D.goal), diet: oneOf(s.diet, DIETS, D.diet),
    emph: Array.isArray(s.emph) ? [...new Set(s.emph.filter(v => EMPH.includes(v)))] : [], auto: s.auto !== false, onboarded: s.onboarded === true,
    body: { sex: oneOf(b.sex, ["m", "f", "x"], D.body.sex), age: num(b.age, 13, 100, D.body.age), height: num(b.height, 100, 230, D.body.height),
      weight: num(b.weight, 30, 300, D.body.weight), act: Math.round(num(b.act, 1, 4, D.body.act)), wk: Math.round(num(b.wk, 0, 3, D.body.wk)),
      type: oneOf(b.type, ["gym", "cardio", "mixed", "sport"], D.body.type), dur: oneOf(+b.dur, [30, 45, 60, 90], D.body.dur) },
    kcal: { rest, train: Math.round(num(k.train, rest, 15000, Math.max(rest, D.kcal.train))) }, tg: {},
    rem: { on: isObj(s.rem) && s.rem.on === true, list: REM_DEF.map((x, i) => { const r = isObj(s.rem) && Array.isArray(s.rem.list) && isObj(s.rem.list[i]) && s.rem.list[i].k === x.k ? s.rem.list[i] : {};
      return { k: x.k, on: typeof r.on === "boolean" ? r.on : x.on, t: typeof r.t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(r.t) ? r.t : x.t, ...("d" in x ? { d: Number.isInteger(r.d) && r.d >= 0 && r.d <= 6 ? r.d : x.d } : {}) }; }) },
    waterMode: oneOf(s.waterMode, ["auto", "custom", "off"], s.water === 0 ? "off" : "auto"), water: r50(num(s.water, 500, 6000, D.water)) || D.water, adj: r10(num(s.adj, -800, 800, 0)), snooze: typeof s.snooze === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.snooze) ? s.snooze : null,
    units: oneOf(s.units, UNITS, s.onboarded ? "metric" : guessUnits()),
    theme: oneOf(s.theme, THEMES, "auto"),
    badge: typeof s.badge === "boolean" ? s.badge : true,
    leftN: s.leftN === true,
    // Recipes from Panev: the "Paste from Panev" button. Off until a recipe from Panev arrives, or switched on here.
    panev: typeof s.panev === "boolean" ? s.panev : !!S.get("panevSeen")
  };
  for (const n of Object.keys(D.tg)) out.tg[n] = num(tg[n], 0, 2000, D.tg[n]);
  if (out.emph.includes("fv")) out.emph = out.emph.filter(v => v !== "fruit" && v !== "veg");
  return out;
}
const loadST = () => cleanST(S.get("settings", {}));
let ST = loadST();

// Net calories a workout burns per kg and hour on top of resting (MET minus 1).
const NET_MET = { gym: 4, cardio: 6.5, mixed: 5, sport: 6 };
// Never suggest less than this on a rest day.
const floorK = sex => sex === "f" ? 1200 : sex === "m" ? 1500 : 1350;
// Daily target from the person's details: Mifflin–St Jeor resting burn, times everyday movement,
// plus the goal. Training days add the workout itself, so it's never counted twice.
function estimate(body, goal, diet = "omni", emph = [], tune = 0) {
  const { sex, age, height, weight, act, wk, type, dur } = body;
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === "m" ? 5 : sex === "f" ? -161 : -78);
  const daily = bmr * [1.2, 1.35, 1.5, 1.65][clamp(act, 1, 4) - 1];
  const ex = clamp(r10((NET_MET[type] || 5) * weight * dur / 60), 150, 900);
  const adj = goal === "lose" ? -Math.min(500, r10(daily * .2)) : goal === "gain" ? 300 : 0;
  const rest = Math.max(floorK(sex), r10(daily + adj + tune));
  // Protein per kg; for higher BMI it's counted from a healthy reference weight, not the full weight.
  const h = height / 100, ref = weight / (h * h) > 27 ? 25 * h * h : weight;
  const p = r5(ref * Math.min(2, (goal !== "keep" || wk >= 2 ? 1.8 : wk === 1 ? 1.6 : 1.3) + (emph.includes("prot") ? .2 : 0)));
  let f = r5(rest * .3 / 9), c = Math.max(50, r5((rest - p * 4 - f * 9) / 4));
  // Low-carb and carnivore keep carbs down and let fat fill the rest of the calories.
  const cap = diet === "lowcarb" ? 100 : diet === "carni" ? 25 : 0;
  if (cap && c > cap) { c = cap; f = r5((rest - p * 4 - c * 4) / 9); }
  const sug = r5(rest * (emph.includes("sug") ? .05 : .1) / 4);
  return { daily: r10(daily), ex, adj, cap, tune, kcal: { rest, train: rest + ex }, tg: { p, c, f, fib: r5(rest / 1000 * (emph.includes("fib") ? 18 : 14)), sug, salt: emph.includes("salt") ? 4 : 5 } };
}
const applyAuto = () => { if (ST.auto) { const e = estimate(ST.body, ST.goal, ST.diet, ST.emph, ST.adj); ST.kcal = e.kcal; ST.tg = e.tg; } };
function resultHTML(e, track, body, goal, diet = "omni", emph = []) {
  const n = tracked(track, diet), shows = k => n.includes(k);
  const why = [t("ex_daily", { n: fmt(e.daily) }), body.wk ? t("ex_train", { n: fmt(e.ex) }) : t("ex_train0", { n: fmt(e.ex) }),
    goal === "lose" ? t("ex_lose", { n: fmt(-e.adj) }) : goal === "gain" ? t("ex_gain", { n: fmt(e.adj) }) : t("ex_keep")];
  if (e.tune) why.push(t("ex_tune", { n: (e.tune > 0 ? "+" : "−") + fmt(Math.abs(e.tune)) }));
  if (e.cap && shows("c")) why.push(t(diet === "carni" ? "ex_carni" : "ex_lowcarb", { n: fmt(e.tg.c) }));
  if (emph.includes("prot") && shows("p")) why.push(t("ex_prot"));
  if (emph.includes("sug") && shows("sug")) why.push(t("ex_sug", { n: fmt(e.tg.sug) }));
  if (emph.includes("fib") && shows("fib")) why.push(t("ex_fib", { n: fmt(e.tg.fib) }));
  if (emph.includes("salt") && shows("salt")) why.push(t("ex_salt", { n: fmt1(e.tg.salt) }));
  return `<div class="res"><div class="rc"><span>${t("kcalRest")}</span><b>${fmt(e.kcal.rest)}</b><em>kcal</em></div><div class="rc tr"><span>${t("kcalTrain")}</span><b>${fmt(e.kcal.train)}</b><em>kcal</em></div></div>
    ${n.length ? `<div class="mini">${n.map(k => `<div class="${k}"><b>${k === "salt" ? fmt1(e.tg[k]) : fmt(e.tg[k])} g</b>${t(NUTS.find(x => x[0] === k)[1])}</div>`).join("")}</div>` : ""}
    <ul class="why">${why.map(w => `<li>${esc(w)}</li>`).join("")}</ul><p class="small">${t("ex_note")}</p>`;
}
const saveST = () => S.set("settings", ST);

/* ---------- days ---------- */
let cur = S.dayKey(new Date());
const NK = ["kcal", "p", "c", "f", "fib", "sug", "salt"];
const cleanN = n => { const o = {}; for (const k of NK) o[k] = isObj(n) && n[k] != null && n[k] !== "" ? num(n[k], 0, k === "kcal" ? 50000 : 5000, null) : null; if (o.kcal == null) o.kcal = 0; return o; };
const cleanE = e => isObj(e) ? { ...e, id: String(e.id || uid()), meal: oneOf(e.meal, ["b", "l", "d", "s"], "s"), name: String(e.name ?? "").slice(0, 200) || "?",
  sub: typeof e.sub === "string" ? e.sub : "", ref: typeof e.ref === "string" ? e.ref : null, g: e.g == null ? null : num(e.g, 0, 20000, null),
  per: isObj(e.per) ? cleanN(e.per) : null, n: cleanN(e.n), ts: num(e.ts, 0, 1e14, 0),
  fvp: isObj(e.fvp) ? { fruit: num(e.fvp.fruit, 0, 100, 0), veg: num(e.fvp.veg, 0, 100, 0) } : null } : null;
// One day's log, read defensively: whatever is stored, you get a mode and a list of good entries.
const day = k => { const d = S.get("d:" + k, null); return { mode: isObj(d) ? oneOf(d.mode, ["rest", "train"], null) : null, water: isObj(d) ? Math.round(num(d.water, 0, 10000, 0)) : 0, drinks: isObj(d) && Array.isArray(d.drinks) ? d.drinks.filter(isObj).map(x => ({ id: String(x.id || uid()), k: DRINK[x.k] ? x.k : "water", ml: Math.round(num(x.ml, 0, 5000, 0)), ts: num(x.ts, 0, 1e14, 0), eid: typeof x.eid === "string" ? x.eid : null })).filter(x => x.ml > 0) : [], items: isObj(d) && Array.isArray(d.items) ? d.items.map(cleanE).filter(Boolean) : [] }; };
const saveDay = (k, d) => S.set("d:" + k, d);
const modeOf = k => day(k).mode || "rest";
const goalKcal = k => ST.kcal[modeOf(k)] || ST.kcal.rest;
// Carbs follow the training-day extra calories.
const goalOf = (k, n) => n === "c" && modeOf(k) === "train" ? ST.tg.c + Math.round((ST.kcal.train - ST.kcal.rest) / 4) : ST.tg[n];
const FOOD = Object.fromEntries(FOODS.map(f => [f.id, f]));
// Totals for a day, plus grams of fruit and vegetables from the basics.
const sumDay = k => day(k).items.reduce((s, e) => { for (const n of ["kcal", ...NUTS.map(x => x[0])]) s[n] += e.n[n] || 0; if (e.g && FOOD[e.ref]) { const w = fvKind(FOOD[e.ref]); if (w) { s.fv += e.g; s[w] += e.g; } } else if (e.g && e.fvp) { for (const w of ["fruit", "veg"]) { const g = e.fvp[w] * e.g / 100; s[w] += g; s.fv += g; } } return s; }, { kcal: 0, p: 0, c: 0, f: 0, fib: 0, sug: 0, salt: 0, fv: 0, fruit: 0, veg: 0 });
// The meal new food goes to: the one whose + was tapped, otherwise the one for this time of day.
let slotPick = null;
const mealNow = () => slotPick || mealByHour();
const mealByHour = () => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 10.5 ? "b" : h < 14.5 ? "l" : h < 17 ? "s" : h < 21.5 ? "d" : "s"; };
const calcN = (per, g) => { const n = {}; for (const k of ["kcal", "p", "c", "f", "fib", "sug", "salt"]) n[k] = per[k] == null ? null : per[k] * g / 100; return n; };

/* ---------- products and favourites ---------- */
const products = () => { const p = S.get("products", {}); return isObj(p) ? Object.fromEntries(Object.entries(p).filter(([, v]) => isObj(v) && isObj(v.per)).map(([k, v]) => [k, { ...v, code: String(v.code ?? k), name: String(v.name ?? "").slice(0, 200) || "?", brand: typeof v.brand === "string" ? v.brand : "", per: cleanN(v.per), serving: v.serving ? num(v.serving, 0, 5000, null) : null }])) : {}; };
const saveProduct = p => { const all = products(); all[p.code] = p; S.set("products", all); };
const favs = () => { const f = S.get("favs", []); return Array.isArray(f) ? f.filter(x => isObj(x) && typeof x.ref === "string" && isObj(x.per)).map(x => ({ ...x, name: String(x.name ?? "").slice(0, 200) || "?", per: cleanN(x.per), portions: Array.isArray(x.portions) ? x.portions.filter(p => isObj(p) && p.g > 0) : [], g: num(x.g, 1, 5000, 100) })) : []; };
const isFav = ref => favs().some(f => f.ref === ref);
const favsLive = () => favs().map(f => { if (!f.ref.startsWith("r:")) return f; const r = recipeById(f.ref); return r ? { ...f, ...recipeItem(r), g: f.g } : f; });
const toggleFav = item => {
  const f = favs(), i = f.findIndex(x => x.ref === item.ref);
  if (i >= 0) f.splice(i, 1); else f.unshift({ ref: item.ref, name: item.name, sub: item.sub || "", per: item.per, portions: item.portions || [], g: item.g || 100 });
  S.set("favs", f);
};
const foodItem = f => ({ ref: f.id, ...(f.g ? { g: f.g } : {}), name: getLang() === "cs" ? f.cs : f.en, sub: "", per: f.per, portions: f.portions.map(p => ({ g: p.g, label: getLang() === "cs" ? p.cs : p.en })) });
// Search words without Czech endings (and an English plural s), so "jogurty" finds "jogurt".
const searchWords = text => norm(text).split(/[\s,]+/).filter(Boolean).map(w => {
  const st = w.replace(/(oveho|ovemu|ovych|ovymi|ovou|ovy|ova|ove|eho|emu|ych|ymi|ich|imi|ou|y|a|e|i|o|u|s)$/, "");
  return st.length >= 4 ? st : w;
});
// Foods other people saved in Sousto (Sousto's server). Barcode ones keep their barcode, the rest get "s:<id>".
const fromSousto = f => ({ code: f.code || "s:" + f.id, src: "sousto", sid: Number.isInteger(f.id) ? f.id : null, name: String(f.name || "").slice(0, 120), brand: String(f.brand || "").slice(0, 80),
  per: cleanN(f.per || {}), serving: num(f.serving, 0, 5000, null) || null });
// The server checks what it stores, but the app doesn't take numbers no label could have either.
const saneFood = f => isObj(f) && f.name && isObj(f.per) && Number.isFinite(+f.per.kcal) && +f.per.kcal >= 0 && +f.per.kcal <= 900
  && ["p", "c", "f", "fib", "sug", "salt"].every(k => f.per[k] == null || (+f.per[k] >= 0 && +f.per[k] <= 100));
async function searchSousto(text, signal) {
  const r = await fetch(PUSH_URL + "/foods?q=" + encodeURIComponent(String(text).slice(0, 80)), { signal });
  if (!r.ok) throw new Error("http " + r.status);
  const j = await r.json();
  return (Array.isArray(j) ? j : []).filter(saneFood).map(fromSousto);
}
const prodItem = p => ({ ref: "p:" + p.code, name: p.name, sub: p.brand || "", per: p.per, portions: p.serving ? [{ g: p.serving, label: t("serving") }] : [], sid: p.src === "sousto" && Number.isInteger(p.sid) ? p.sid : null });
// A food someone else saved for everyone can be wrong: "Report a mistake" tells Sousto's server. After a few
// reports from different people it hides until it's checked (the moderation page, mod.html).
function openReport(item) {
  const R = ["kcal", "name", "dup", "spam", "other"];
  const sh = openSheet(t("repT"), `<p class="sub" style="margin:-8px 0 0">${esc(item.name)}${item.sub ? " · " + esc(item.sub) : ""}</p><p class="small">${t("repS")}</p>
    <div class="list" role="radiogroup">${R.map((r, i) => `<label class="chk"><input type="radio" name="rep" value="${r}" ${i ? "" : "checked"}> ${t("rep_" + r)}</label>`).join("")}</div>`,
    `<button class="btn" id="rp-ok">${t("repSend")}</button>`);
  sh.querySelector("#rp-ok").onclick = async () => {
    const why = sh.querySelector("input[name=rep]:checked")?.value || "other";
    try {
      const r = await fetch(PUSH_URL + "/report", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.sid, why }) });
      if (!r.ok) throw new Error(r.status);
      const rep = S.get("reported", []); S.set("reported", [...(Array.isArray(rep) ? rep : []), item.sid].slice(-500));
      closeSheet(); toast(t("repDone"));
    } catch (_) { toast(t("offline")); }
  };
}

/* ---------- toast ---------- */
let toastT = 0, toastAt = 0;
function toast(msg, undo) {
  let el = $(".toast");
  if (!el) { el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
  const shown = el.classList.contains("on"); toastAt = performance.now();
  el.className = "toast" + (undo ? "" : " solo") + (sheetEl ? " up" : "");
  el.innerHTML = `<span>${esc(msg)}</span>${undo ? `<button type="button">${t("undo")}</button>` : ""}`;
  // Undo works once, however fast it's tapped.
  if (undo) { let used = false; el.querySelector("button").onclick = () => { if (used) return; used = true; undo(); el.classList.remove("on"); }; }
  // A new one starts from its own edge, not from where the last one was hidden.
  if (!shown) { el.style.transition = "none"; void el.offsetWidth; el.style.transition = ""; }
  requestAnimationFrame(() => el.classList.add("on"));
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 4000);
}

// When a window opens: a message that came with it, or one with Undo, moves above it. An older plain one goes away,
// and a hidden one stays hidden (it used to fly across the screen with its old text).
function toastForSheet() {
  const el = $(".toast"); if (!el) return;
  const fresh = performance.now() - toastAt < 100, undo = !!el.querySelector("button");
  if (fresh || (undo && el.classList.contains("on"))) el.classList.add("up"); else { clearTimeout(toastT); el.classList.remove("on"); }
}

/* ---------- sheets and screens ---------- */
// A sheet slides up over what's there (adding food, one entry). A page is a whole screen under the tab bar (ideas,
// overview, settings); a sheet can open over it and closing it leads back to the page. Each takes one step in the
// browser's history, so the phone's back gesture closes them in order.
let sheetEl = null, scrimEl = null, sheetCleanup = null, pageEl = null, pageTab = "", pageLeave = null;
function openSheet(title, body, foot = "", head = "") {
  const slot = slotPick; closeSheet(true); slotPick = slot;
  scrimEl = document.createElement("div"); scrimEl.className = "scrim";
  sheetEl = document.createElement("div"); sheetEl.className = "sheet"; sheetEl.setAttribute("role", "dialog"); sheetEl.setAttribute("aria-modal", "true"); sheetEl.setAttribute("aria-label", String(title));
  sheetEl.innerHTML = `<div class="sh-h"><h2>${esc(title)}</h2>${head}<button class="icon" data-close aria-label="${t("close")}">${IC.x}</button></div><div class="sh-b">${body}</div>${foot ? `<div class="sh-f">${foot}</div>` : ""}`;
  // A sheet on its way out takes no more taps, however fast they come.
  const me = sheetEl; me.addEventListener("click", e => { if (sheetEl !== me) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  document.body.append(scrimEl, sheetEl);
  toastForSheet();
  scrimEl.onclick = () => closeSheet();
  sheetEl.querySelector("[data-close]").onclick = () => closeSheet();
  requestAnimationFrame(() => { me.previousElementSibling?.classList.add("on"); me.classList.add("on"); });
  const st = { sheet: 1, over: !!pageEl };
  if (!history.state?.sheet) { if (history.state?.page && !pageEl) history.replaceState(st, ""); else history.pushState(st, ""); }
  return sheetEl;
}
function closeSheet(silent) {
  slotPick = null;
  if (sheetCleanup) { sheetCleanup(); sheetCleanup = null; }
  if (!sheetEl) return;
  const s = sheetEl, c = scrimEl; sheetEl = scrimEl = null;
  s.inert = true; s.style.pointerEvents = c.style.pointerEvents = "none";
  $(".toast.on")?.classList.remove("up");
  s.classList.remove("on"); c.classList.remove("on");
  setTimeout(() => { s.remove(); c.remove(); }, 300);
  if (!silent && history.state?.sheet) history.back();
}
function openPage(tab, { title, sub = "", icon, color = "pis", fill = .86, head = "" }, body) {
  closeSheet(true);
  const same = pageEl && pageTab === tab; dropPage();
  pageEl = document.createElement("section"); pageTab = tab; pageEl.className = "page on" + (same ? "" : " in"); pageEl.setAttribute("aria-label", title);
  pageEl.innerHTML = `<header class="pgh noir"><h1>${esc(title)}</h1>${sub ? `<p>${sub}</p>` : ""}${bigRing(icon, fill, color)}${head ? `<div class="hb">${head}</div>` : ""}</header><div class="pgb">${body}</div>`;
  // Like a sheet: a page that's gone takes no more taps, so a double tap logs an idea once.
  const me = pageEl; me.addEventListener("click", e => { if (pageEl !== me) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  document.body.append(pageEl); app.inert = true;
  if (history.state?.sheet || history.state?.page) history.replaceState({ page: 1 }, ""); else history.pushState({ page: 1 }, "");
  drawTabs();
  return pageEl;
}
// Takes the page away; what's typed in it is saved first (pageLeave), unless the data under it was just replaced.
function dropPage(save = true) {
  if (!pageEl) return;
  const p = pageEl, leave = pageLeave; pageEl = pageLeave = null; pageTab = "";
  if (save && leave) leave(p);
  GD.stop(); p.remove(); app.inert = false;
}
function closePage(silent, save = true) {
  if (!pageEl) return;
  dropPage(save); drawTabs(); renderMain();
  if (!silent && history.state?.page) history.back();
}
// Everything closed, for when the data was replaced (a backup, deleting everything).
function closeAll() {
  const st = history.state, n = st?.sheet && st.over ? 2 : st?.sheet || st?.page ? 1 : 0;
  closeSheet(true); dropPage(false);
  if (n) history.go(-n);
}
addEventListener("popstate", e => {
  const st = e.state;
  if (sheetEl && !st?.sheet) closeSheet(true);
  if (pageEl && !st?.sheet && !st?.page) closePage(true);
});
// The tab bar: today, ideas, adding food, overview, settings.
function drawTabs() {
  let el = $(".tabs");
  if (!ST.onboarded || document.body.classList.contains("deskmode") || ob) { el?.remove(); return; }
  if (!el) { el = document.createElement("nav"); el.className = "tabs noir"; document.body.append(el); }
  el.setAttribute("aria-label", t("tabs"));
  const tab = (id, k, icon, mark) => `<button class="tab" id="${id}" ${pageTab === k ? 'aria-current="page"' : ""}>${G(icon)}<span>${t("tab_" + (k || "today"))}</span>${mark ? '<i class="badge"></i>' : ""}</button>`;
  el.innerHTML = tab("home", "", "today") + tab("tideas", "ideas", "idea")
    + `<button class="fab" id="add" aria-label="${t("addFood")}"><svg class="fb" viewBox="0 0 100 100" aria-hidden="true"><mask id="fbm"><rect width="100" height="100" fill="#fff"/><circle cx="69" cy="5" r="12"/><circle cx="83" cy="15" r="12"/><circle cx="94" cy="29" r="12"/></mask><circle cx="50" cy="50" r="46" fill="currentColor" mask="url(#fbm)"/></svg><svg class="fp" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg></button>`
    + tab("prog", "prog", "chart", tuneNow()) + tab("set", "set", "sliders");
  el.querySelector("#home").onclick = () => { if (pageEl) closePage(); else { cur = todayKey(); renderMain(); scrollTo({ top: 0, behavior: "smooth" }); } };
  el.querySelector("#tideas").onclick = () => openIdeas();
  el.querySelector("#prog").onclick = () => openProgress();
  el.querySelector("#set").onclick = () => openSettings();
  el.querySelector("#add").onclick = () => { if (pageEl) closePage(true); openSearch(); };
}

/* ---------- credits and support ---------- */
// Voluntary support, same as hrot.org/contact.html. Buy Me a Coffee always first, then Liberapay, then crypto.
const SUPPORT = {
  bmc: "https://buymeacoffee.com/hrot",
  liberapay: "https://liberapay.com/qRust44/",
  btc: "bc1q2ad3wgwvg7n7gvlhqsx9dcuwp743g20n052qwy",
  ln: "lno1zrxq8pjw7qjlm68mtp7e3yvxee4y5xrgjhhyf2fxhlphpckrvevh50u0qf8wf4dr6hkqmts2jhgcpwdnfqpcraqlqqwqqjk7s42kkpkn8n5jyqsrgzxysd2hzugpf3n3v3vj4zccx5nl9xp54lshmfzvna29kjn2gx5sqvchwf4kwq4lnlh5cn5zmdhherp30zje34wzvhm3252aty7mv6ly3sslpwxmreafwe9sgcw8uq2wy66mereeqtlxwj92lucxztn8hpph78mg3mka9cevx8ghneelfws8vq7c20qlkqqstprv3gz5ewcy5sage5cc05n9yq",
  xmr: "88o72i7Kh4nXmn4V6BA5sFc8zXgGzRp5CGmpEByrwvv6Dcmt3yEtfYXfVssFcgQpZRZvhoqNBDXdkYFj7MGzhfnjHdg49Rv"
};
// Version, state and code: under "Made by" everywhere it shows. The state shows only before a release (Hrot's rule).
const STATE = ""; // empty = released, nothing is shown; otherwise an i18n key, e.g. "in preparation"
const verHTML = () => `<span class="ver">${t("version")} ${VERSION}${STATE ? ` · <i class="st"></i>${t(STATE)}` : ""} · <a href="https://github.com/qrust44/sousto" target="_blank" rel="noopener">${t("srcGh")}</a></span>`;
const creditsHTML = () => `<div class="credits"><a class="made" href="https://hrot.org/" target="_blank" rel="noopener">${t("madeBy")} <img src="icons/hrot-star.svg" width="17" height="23" alt=""> Hrot ${t("and")} Claude</a><button class="supbtn" data-support>${t("support")}</button></div>`;
function openSupport() {
  const pay = [["bmc", "Buy Me a Coffee", "☕ " + t("supBmc")], ["liberapay", "Liberapay", "♥ " + t("supLp")]];
  const coins = [["btc", "Bitcoin"], ["ln", "Lightning (BOLT12)"], ["xmr", "Monero"]];
  const sh = openSheet(t("supT"), `<p class="sub" style="margin:-4px 0 0">${t("supIntro")}</p>
    ${pay.map(([k, name, cta]) => `<div class="coin"><b>${name}</b><span class="small">${t("sup_" + k)}</span><a class="btn small ${k === "bmc" ? "bmc" : ""}" href="${SUPPORT[k]}" target="_blank" rel="noopener">${cta}</a></div>`).join("")}
    ${coins.map(([k, name]) => `<div class="coin"><div class="crow"><b>${name}</b><button class="pill" data-copy="${k}">${t("copy")}</button></div><code>${esc(SUPPORT[k])}</code><span class="small">${t("sup_" + k)}</span></div>`).join("")}`);
  sh.querySelectorAll("[data-copy]").forEach(b => b.onclick = async () => {
    try { await navigator.clipboard.writeText(SUPPORT[b.dataset.copy]); b.textContent = t("copied"); setTimeout(() => { b.textContent = t("copy"); }, 1500); }
    catch (_) { const c = b.closest(".coin").querySelector("code"); const r = document.createRange(); r.selectNodeContents(c); getSelection().removeAllRanges(); getSelection().addRange(r); }
  });
}
const bindSupport = root => root.querySelectorAll("[data-support]").forEach(b => b.onclick = openSupport);

/* ---------- views ---------- */
let ob = null;
function render() {
  GD.stop();
  document.body.classList.remove("noir"); requestAnimationFrame(drawTabs);
  if (!isMobile && !standalone() && !sessionStorage.getItem("sousto-desk")) return renderDesk();
  if (!ST.onboarded) return renderOb();
  renderMain();
  showPendingRecipe();
}

// On a computer: what Sousto is, and a big QR code to open it on the phone.
function renderDesk() {
  const url = location.origin + location.pathname;
  document.body.classList.add("deskmode");
  const FI = [["scan", "ras"], ["target", "pis"], ["macros", "man"], ["idea", "blu"], ["phone", "wat"], ["lock", "blk"]];
  const shot = `img/app-${getLang() === "cs" ? "cs" : "en"}-${document.documentElement.classList.contains("dark") ? "dark" : "light"}.webp`;
  app.innerHTML = `<div class="dk"><div class="dk-top noir">
    <header class="dk-h"><div class="brand">${WORD()}</div>
      <div class="seg" role="group" aria-label="${t("language")}"><button data-l="en" aria-pressed="${getLang() === "en"}">EN</button><button data-l="cs" aria-pressed="${getLang() === "cs"}">CS</button></div></header>
    <section class="dk-hero">
      <div class="dk-txt">
        <h1>${t("deskH").replace(/([.!?]) /, "$1<br>")}</h1>
        <p class="lead">${t("deskLead")}</p>
        <ul class="chips">${["chipNoAcc", "chipNoAds", "chipOffline"].map(k => `<li>${t(k)}</li>`).join("")}</ul>
        <div class="dk-qr bit">
          <div class="qrbox"><canvas id="qr" width="560" height="560" aria-label="QR"></canvas><div class="qrlogo">${LOGO("ql")}</div></div>
          <div><h2>${t("qrT")}</h2><p>${t("qrS")}</p><div class="url">${esc(url.replace(/^https?:\/\//, ""))}</div></div>
        </div>
        <button class="link" id="anyway">${t("desktopAnyway")} →</button>
      </div>
      <div class="dk-ph">${bigRing("", .8)}<div class="phone"><img src="${shot}" width="310" height="671" alt="${esc(t("deskShotAlt"))}"></div></div>
    </section></div>
    <section class="dk-more">
      <h2>${t("deskFreeT")}</h2>
      <p class="lead">${t("deskFreeS")}</p>
      <div class="feats">${[1, 2, 3, 4, 5, 6].map(i => `<div class="ft">${tile(...FI[i - 1])}<h3>${t("f" + i + "t")}</h3><p>${t("f" + i + "d")}</p></div>`).join("")}</div>
    </section>
    <footer class="dk-f">${creditsHTML()}<span class="f-ver">${verHTML()}</span><span class="f-x">${t("deskFoot")} · <a href="./kalorie/">${t("calPages")}</a></span></footer></div>`;
  app.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { setLang(b.dataset.l); ST.lang = b.dataset.l; saveST(); render(); });
  bindSupport(app);
  $("#anyway").onclick = () => { sessionStorage.setItem("sousto-desk", "1"); document.body.classList.remove("deskmode"); render(); };
  const draw = () => {
    // High error correction, so the logo in the middle doesn't stop it scanning.
    const q = window.qrcode(0, "H"); q.addData(url); q.make();
    const cv = $("#qr"); if (!cv) return;
    const g = cv.getContext("2d"), n = q.getModuleCount(), cell = Math.floor(cv.width / n), off = Math.floor((cv.width - cell * n) / 2);
    g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.fillStyle = "#181917";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(off + c * cell, off + r * cell, cell, cell);
  };
  if (window.qrcode) draw();
  else { const s = document.createElement("script"); s.src = "vendor/qrcode.js"; s.onload = draw; document.head.appendChild(s); }
}

/* onboarding */
const OB_LAST = () => standalone() ? 7 : 8;
// The pictogram and colour of every choice, the same in the first steps and in Settings.
const PIC = {
  track: { kcal: ["flame", "pis"], protein: ["protein", "ras"], macros: ["macros", "man"], all: ["all", "blu"] },
  goal: { lose: ["lose", "wat"], keep: ["keep", "pis"], gain: ["gain", "ras"] },
  diet: { omni: ["omni", "man"], veg: ["veg", "pis"], vegan: ["vegan", "pis"], pesc: ["pesc", "wat"], lowcarb: ["lowcarb", "man"], carni: ["carni", "ras"] },
  act: { 1: ["sit", "blu"], 2: ["shoe", "pis"], 3: ["walk", "man"], 4: ["job", "ras"] },
  wk: { 0: ["0", "wht"], 1: ["1–2", "pis"], 2: ["3–4", "man"], 3: ["5+", "ras"] }
};
const MC = { b: "man", l: "pis", d: "blu", s: "ras" }, mealTile = (m, c = MC[m]) => tile("m_" + m, c);
const mealPick = (cur, at = "data-m") => `<div class="mpick">${["b", "l", "d", "s"].map(m => `<button class="pill" ${at}="${m}" aria-pressed="${m === cur}">${mealTile(m)}${t("meal_" + m)}</button>`).join("")}</div>`;
const STEP = { hello: 0, track: 1, goal: 2, diet: 3, body: 4, move: 5, train: 6, result: 7, install: 8 };
function renderOb() {
  if (!ob) ob = { step: 0, track: ST.track, goal: ST.goal, diet: ST.diet, emph: [...ST.emph], body: { ...ST.body }, kcal: { ...ST.kcal }, tg: { ...ST.tg }, manual: false };
  const s = ob.step, b = ob.body;
  // The head of a step: the question and a ring that is eaten a little further with every answer.
  const OBI = [["", ""], ["all", "pis"], ["target", "ras"], ["omni", "man"], ["person", "blu"], ["shoe", "wat"], ["protein", "ras"], ["bolt", "pis"], ["phone", "blu"]][s];
  const head = (title, sub) => `<div class="obh"><div><button class="icon" data-ob="back" aria-label="${t("back")}">${IC.left}</button><h1>${title}</h1></div>${bigRing(OBI[0], s / OB_LAST() * .97, OBI[1])}</div>${sub ? `<p class="sub">${sub}</p>` : ""}`;
  const opt = (name, val, cur, title, desc) => { const [k, c] = PIC[name][val]; return `<button class="opt bit" role="radio" aria-checked="${val == cur}" data-pick="${name}" data-v="${val}">${tile(k, c)}<b>${title}</b>${desc ? `<small>${desc}</small>` : ""}</button>`; };
  let body = "", foot = `<button class="btn" data-ob="next">${t("next")}</button>`;
  if (s === 0) {
    body = `<div class="hello">${bigRing("", .8)}<div class="word" role="heading" aria-level="1">${WORD()}</div><div class="tag">${t("tagline")}</div>
      <div class="seg" role="group" aria-label="${t("language")}"><button data-l="en" aria-pressed="${getLang() === "en"}">English</button><button data-l="cs" aria-pressed="${getLang() === "cs"}">Čeština</button></div></div>`;
    foot = `<button class="btn" data-ob="next">${t("start")}</button><p class="sub" style="text-align:center;font-size:14px;margin:4px 0 0">${t("noAccount")}</p><button class="link" id="ob-bk" style="justify-self:center">${t("bkHave")}</button>`;
  } else if (s === 1) {
    body = `${head(t("obTrackT"), t("obTrackS"))}<div class="opts" role="radiogroup">${["kcal", "protein", "macros", "all"].map(v => opt("track", v, ob.track, t("trk_" + v), t("trk_" + v + "_d"))).join("")}</div>`;
  } else if (s === 2) {
    body = `${head(t("obGoalT"))}<div class="opts" role="radiogroup">${["lose", "keep", "gain"].map(v => opt("goal", v, ob.goal, t("goal_" + v), t("goal_" + v + "_d"))).join("")}</div>`;
  } else if (s === STEP.diet) {
    body = `${head(t("obDietT"), t("obDietS"))}<div class="opts" role="radiogroup">${DIETS.map(v => opt("diet", v, ob.diet, t("diet_" + v), t("diet_" + v + "_d"))).join("")}</div>
      ${emphHTML(ob.emph)}`;
  } else if (s === STEP.body) {
    body = `${head(t("obBodyT"), t("obBodyS"))}
      <div class="fld"><span>${t("sex")}</span><div class="pills">${["m", "f", "x"].map(v => `<button class="pill" data-set="sex" data-v="${v}" aria-pressed="${b.sex === v}">${t("sex_" + v)}</button>`).join("")}</div></div>
      ${unitsSeg()}${bodyFields(b)}`;
  } else if (s === STEP.move) {
    body = `${head(t("obMoveT"), t("obMoveS"))}<div class="opts" role="radiogroup">${[1, 2, 3, 4].map(v => opt("act", v, b.act, t("act_" + v), t("act_" + v + "_d"))).join("")}</div>`;
  } else if (s === STEP.train) {
    body = `${head(t("obTrainT"), t("obTrainS"))}
      <div class="opts" role="radiogroup">${[0, 1, 2, 3].map(v => opt("wk", v, b.wk, t("wk_" + v))).join("")}</div>
      ${b.wk ? `<div class="fld"><span>${t("ttype")}</span><div class="pills">${["gym", "cardio", "mixed", "sport"].map(v => `<button class="pill" data-set="type" data-v="${v}" aria-pressed="${b.type === v}">${t("type_" + v)}</button>`).join("")}</div></div>
      <div class="fld"><span>${t("tdur")}</span><div class="pills">${[30, 45, 60, 90].map(v => `<button class="pill" data-set="dur" data-v="${v}" aria-pressed="${b.dur === v}">${v} ${t("min")}</button>`).join("")}</div></div>` : ""}`;
  } else if (s === STEP.result) {
    const e = estimate(b, ob.goal, ob.diet, ob.emph);
    if (!ob.manual) { ob.kcal = e.kcal; ob.tg = e.tg; }
    body = `${head(t("obTargetsT"))}${ob.manual ? targetFields(ob, ob.track, ob.diet) + `<button class="link" data-ob="auto">${t("autoBack")}</button>` : resultHTML(e, ob.track, b, ob.goal, ob.diet, ob.emph) + `<button class="link" data-ob="adjust" style="justify-self:start">${t("adjust")}</button>`}`;
    foot = `<button class="btn" data-ob="next">${standalone() ? t("done") : t("next")}</button>`;
  } else {
    body = `${head(t("obInstallT"), t("obInstallS"))}<div class="guide" id="guide"></div>`;
    foot = `${installEvt ? `<button class="btn ras" data-ob="install">${t("installNow")}</button>` : ""}<button class="btn ${installEvt ? "ghost" : ""}" data-ob="finish">${installEvt ? t("later") : t("done")}</button>`;
  }
  document.body.classList.add("noir");
  app.innerHTML = `<div class="ob noir"><div class="grow">${body}</div><div class="foot">${foot}</div></div>`;
  if (s === STEP.install) mountGuide(app);
  bindOb();
}
const emphHTML = cur => `<div class="fld"><span>${t("emphT")} <small class="small">${t("emphS")}</small></span><div class="pills">${EMPH.map(v => `<button class="pill" data-emph="${v}" aria-pressed="${cur.includes(v)}">${t("emph_" + v)}</button>`).join("")}</div></div>`;
// "Fruit & veg" counts both together, so it doesn't sit next to "fruit" or "veg" on their own.
const toggleEmph = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) return arr.splice(i, 1);
  arr.push(v); const drop = v === "fv" ? ["fruit", "veg"] : v === "fruit" || v === "veg" ? ["fv"] : [];
  for (const d of drop) { const j = arr.indexOf(d); if (j >= 0) arr.splice(j, 1); } };
const syncEmph = (root, arr) => root.querySelectorAll("[data-emph]").forEach(b => b.setAttribute("aria-pressed", arr.includes(b.dataset.emph)));
const bodyFields = b => `<div class="fields ${imp() ? "imp" : ""}"><label class="fld"><span>${t("age")}</span><div class="inp"><input id="b-age" type="number" inputmode="numeric" value="${b.age}" min="13" max="100"><em>${t("years")}</em></div></label>
  <div class="fld"><span>${t("height")}</span>${uIn("h", "height", b.height)}</div><div class="fld"><span>${t("weight")}</span>${uIn("w", "weight", b.weight)}</div></div>`;
/* ---------- light and dark ---------- */
const darkQ = matchMedia("(prefers-color-scheme: dark)");
function applyTheme() {
  const m = ST?.theme || "auto", dark = m === "dark" || (m === "auto" && darkQ.matches);
  document.documentElement.classList.toggle("dark", dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#181917");
  try { localStorage.setItem("sousto-theme", m); } catch (_) {}
}
darkQ.addEventListener?.("change", applyTheme);
const unitsSeg = () => `<div class="fld"><span>${t("units")}</span><div class="seg wide" role="group" aria-label="${t("units")}">${UNITS.map(u => `<button data-un="${u}" aria-pressed="${ST.units === u}">${t("u_" + u)}</button>`).join("")}</div></div>`;
function targetFields(src, track, diet = ST.diet) {
  const n = tracked(track, diet);
  return `<div class="tg"><label class="fld"><span>${t("kcalRest")}</span><div class="inp"><input data-tk="rest" type="number" inputmode="numeric" value="${src.kcal.rest}"><em>kcal</em></div></label>
    <label class="fld"><span>${t("kcalTrain")}</span><div class="inp"><input data-tk="train" type="number" inputmode="numeric" value="${src.kcal.train}"><em>kcal</em></div></label>
    ${n.map(k => `<label class="fld"><span>${t(NUTS.find(x => x[0] === k)[1])}</span><div class="inp"><input data-tn="${k}" type="text" inputmode="decimal" autocomplete="off" value="${src.tg[k]}"><em>g</em></div></label>`).join("")}</div>`;
}
function readTargets(root, dst) {
  root.querySelectorAll("[data-tk]").forEach(i => { const v = num(i.value, 500, 15000, NaN); if (Number.isFinite(v)) dst.kcal[i.dataset.tk] = Math.round(v); });
  if (dst.kcal.train < dst.kcal.rest) dst.kcal.train = dst.kcal.rest;
  root.querySelectorAll("[data-tn]").forEach(i => { const v = num(i.value, 0, 2000, NaN); if (Number.isFinite(v)) dst.tg[i.dataset.tn] = v; });
}
function readBody(root, body) {
  const a = parseFloat(String(root.querySelector("#b-age")?.value).replace(",", ".")); if (a > 0 && Number.isFinite(a)) body.age = clamp(Math.round(a), 13, 100);
  const h = readU(root, "height"); if (h > 0) body.height = clamp(Math.round(h * 10) / 10, 100, 230);
  const w = readU(root, "weight"); if (w > 0) body.weight = clamp(Math.round(w * 100) / 100, 30, 300);
}
function bindOb() {
  app.querySelectorAll("[data-l]").forEach(b => b.onclick = () => { setLang(b.dataset.l); ST.lang = b.dataset.l; saveST(); renderOb(); });
  const obk = $("#ob-bk"); if (obk) obk.onclick = () => openRestore();
  app.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => {
    const k = b.dataset.pick, v = b.dataset.v;
    if (k === "track" || k === "goal" || k === "diet") ob[k] = v; else { const w = ob.body.wk; ob.body[k] = +v; if (k === "wk" && !w !== !+v) return renderOb(); }
    // The picked card gets its bite in place, without drawing the step again.
    app.querySelectorAll(`[data-pick="${k}"]`).forEach(x => x.setAttribute("aria-checked", x === b));
  });
  app.querySelectorAll("[data-emph]").forEach(b => b.onclick = () => { toggleEmph(ob.emph, b.dataset.emph); syncEmph(app, ob.emph); });
  app.querySelectorAll("[data-un]").forEach(b => b.onclick = () => { readBody(app, ob.body); ST.units = b.dataset.un; saveST(); renderOb(); });
  app.querySelectorAll("[data-set]").forEach(b => b.onclick = () => { readBody(app, ob.body); const k = b.dataset.set; ob.body[k] = k === "dur" ? +b.dataset.v : b.dataset.v; renderOb(); });
  app.querySelectorAll("[data-ob]").forEach(b => b.onclick = async () => {
    const a = b.dataset.ob;
    if (ob.step === STEP.body) readBody(app, ob.body);
    if (ob.step === STEP.result && ob.manual) readTargets(app, ob);
    if (a === "back") ob.step--;
    else if (a === "adjust") ob.manual = true;
    else if (a === "auto") ob.manual = false;
    else if (a === "next") { if (ob.step === STEP.result && standalone()) return finishOb(); ob.step++; }
    else if (a === "install") { installEvt.prompt(); await installEvt.userChoice.catch(() => null); installEvt = null; return finishOb(); }
    else if (a === "finish") return finishOb();
    renderOb(); if (a !== "adjust" && a !== "auto") scrollTo(0, 0);
  });
}
function finishOb() {
  Object.assign(ST, { track: ob.track, goal: ob.goal, diet: ob.diet, emph: ob.emph, body: ob.body, kcal: ob.kcal, tg: ob.tg, auto: !ob.manual, onboarded: true, lang: getLang() });
  if (!wList().length) logWeight(ST.body.weight);
  saveST(); ob = null; GD.stop(); render(); scrollTo(0, 0); setTimeout(() => crumbs($(".ringc"), 16), 500);
}

/* install guide: the animated phone lives in guide.js (same file as in Panev) */
const GD = makeGuide({ name: "Sousto", host: "sousto.hrot.org", logo: () => LOGO(), t, getLang, esc, toast: (...a) => toast(...a), isIOS, isAndroid });
const mountGuide = root => GD.mount(root);

/* main screen */
let lastF = 0;
function dayLabel(k) {
  const d = S.parseDay(k), today = S.dayKey(new Date()), y = new Date(); y.setDate(y.getDate() - 1);
  if (k === today) return t("today");
  if (k === S.dayKey(y)) return t("yesterday");
  return d.toLocaleDateString(getLang() === "cs" ? "cs-CZ" : "en-GB", { weekday: "short", day: "numeric", month: "short" });
}
// The week around the day shown: every day is a small bitten ring of how much of its target was eaten.
function weekHTML() {
  const d0 = S.parseDay(cur), mon = addDays(cur, -((d0.getDay() + 6) % 7)), tk = todayKey(), lc = getLang() === "cs" ? "cs-CZ" : "en-GB";
  return Array.from({ length: 7 }, (_, i) => {
    const k = addDays(mon, i), dt = S.parseDay(k), kc = k <= tk ? sumDay(k).kcal : 0, f = clamp(kc / goalKcal(k), 0, 1), over = kc > goalKcal(k) * 1.1, L = 2 * Math.PI * 44;
    return `<button class="wd" data-go="${k}" ${k === cur ? 'aria-current="date"' : ""} ${k > tk ? "disabled" : ""} aria-label="${esc(dt.toLocaleDateString(lc, { weekday: "long", day: "numeric", month: "long" }))}${kc ? `, ${fmt(kc)} kcal` : ""}">${dt.toLocaleDateString(lc, { weekday: "short" }).slice(0, 2)}<span class="wr">${k === cur ? "" : `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--line)" stroke-width="9"/>${f > 0 ? `<circle cx="50" cy="50" r="44" fill="none" stroke="var(--${over ? "ras" : "pis"})" stroke-width="9" stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray="${(L * f).toFixed(1)} ${L.toFixed(1)}"/>` : ""}</svg>`}${dt.getDate()}</span></button>`;
  }).join("");
}
function renderMain() {
  updBadge();
  const d = day(cur), sum = sumDay(cur), goal = goalKcal(cur), left = goal - sum.kcal, over = left < 0;
  const f = clamp(sum.kcal / goal, 0, 1), C = 2 * Math.PI * 80, isToday = cur === S.dayKey(new Date());
  const n = tracked(ST.track);
  const nb = k => { const g = goalOf(cur, k), v = sum[k], pc = g ? clamp(v / g * 100, 0, 100) : 0, lim = k === "sug" || k === "salt";
    return `<div class="nb ${k} ${lim && v > g ? "full" : ""}"><div class="l"><span>${t(NUTS.find(x => x[0] === k)[1])}</span><span>${k === "salt" ? fmt1(v) : fmt(v)} / ${k === "salt" ? fmt1(g) : fmt(g)} g</span></div><div class="bar"><i style="width:${pc}%"></i></div></div>`; };
  // Meals with food are cards; the ones still empty wait in one card, each with its + (food goes straight there).
  const by = m => d.items.filter(e => e.meal === m), none = ["b", "l", "d", "s"].filter(m => !by(m).length);
  const meals = ["b", "l", "d", "s"].map(m => {
    const it = by(m); if (!it.length) return "";
    const tot = it.reduce((s, e) => s + (e.n.kcal || 0), 0);
    return `<div class="meal"><h3>${mealTile(m)}<span class="mt">${t("meal_" + m)}<small>${fmt(tot)} kcal</small></span><button class="icon sm" data-mm="${m}" aria-label="${t("mealMenu")}: ${t("meal_" + m)}">${IC.dotsH}</button><button class="icon sm" data-add="${m}" aria-label="${t("addTo", { meal: t("macc_" + m) })}">${IC.plus}</button></h3><div class="ents">${it.map(e => `<button class="ent" data-ent="${e.id}">${photoOf(e.id) ? `<img class="eph" src="${photoOf(e.id)}" alt="">` : ""}<span class="nm"><span>${esc(e.name)}</span><small>${esc([e.g ? fmt(e.g) + " g" : "", e.sub].filter(Boolean).join(" · "))}</small></span><b>${fmt(e.n.kcal || 0)} kcal</b></button>`).join("")}</div></div>`;
  }).join("");
  // What's left is shared out among the meals still ahead, with the same sums as the "What should I eat?" card.
  const order = ["b", "l", "s", "d"], next = ideaSlot(), ahead = order.filter((m, i) => m === next || (i > order.indexOf(next) && none.includes(m)) || m === "s"), share = ahead.reduce((a, m) => a + SHARE[m], 0);
  const slots = none.length ? `<div class="meal mslots">${none.map(m => { const bd = isToday && left >= 120 && ahead.includes(m) ? r10(Math.min(left * SHARE[m] / share, goal * SHARE[m] * 1.25)) : 0; return `<button class="mslot" data-add="${m}" aria-label="${t("addTo", { meal: t("macc_" + m) })}">${mealTile(m)}<span class="mt">${t("meal_" + m)}${bd >= 50 ? `<small>${t("slotAbout", { n: fmt(bd) })}</small>` : ""}</span><span class="pl">${IC.plus}</span></button>`; }).join("")}</div>` : "";
  drawTabs();
  app.innerHTML = `
  <div class="hero noir">
  <div class="brandbar"><div class="brand" role="heading" aria-level="1">${WORD()}</div><div class="bbr"><button class="icon" id="ntf" aria-label="${t(badgeLit() ? "notifTLit" : "notifT")}">${IC.bell}${badgeLit() ? '<i class="badge"></i>' : ""}</button></div></div>
  <div class="dayrow"><button class="day" data-day="0">${esc(dayLabel(cur))}</button><button class="chip ${modeOf(cur) === "train" ? "tr" : ""}" id="mode">${G(modeOf(cur) === "train" ? "protein" : "m_d")}${t(modeOf(cur))}</button></div>
  <div class="weekr"><button class="icon" data-day="-1" aria-label="−1">${IC.left}</button><div class="week">${weekHTML()}</div><button class="icon" data-day="1" aria-label="+1" ${isToday ? "disabled" : ""}>${IC.right}</button></div>
  <div class="ringw"><svg viewBox="0 0 200 200" role="img" aria-label="${fmt(Math.abs(left))} ${over ? t("over") : t("left")}">
    <defs><mask id="ab" maskUnits="userSpaceOnUse" x="-20" y="-20" width="240" height="240"><rect x="-20" y="-20" width="240" height="240" fill="#fff"/><g id="bm">${f > 0 ? bites(-90 + 360 * Math.min(lastF, .999)) : ""}</g></mask></defs>
    <circle cx="100" cy="100" r="80" fill="none" stroke="var(--line)" stroke-width="25"/>
    <g mask="url(#ab)"><circle id="arc" cx="100" cy="100" r="80" fill="none" stroke="${over ? "var(--ras)" : "var(--pis)"}" stroke-width="25" stroke-linecap="round" transform="rotate(-90 100 100)" stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${(C * (1 - lastF)).toFixed(2)}" ${f > 0 ? "" : 'opacity="0"'}/></g></svg>
    <div class="ringc ${over ? "over" : ""}"><b>${fmt(Math.abs(left))}</b><span>${over ? t("over") : t("left")}</span><span>${t("of")} ${fmt(goal)}</span></div></div>
  ${over ? `<p class="overmsg">${t("overMsg")}</p>` : ""}
  ${n.length ? `<div class="nut ${n.length >= 3 ? "cols" : ""}">${n.map(nb).join("")}</div>` : ""}
  ${FVC.filter(c => ST.emph.includes(c.k)).map(c => fvHTML(c, sum[c.k])).join("")}
  </div>
  ${meals ? "" : `<div class="emptyst"><b>${t("empty")}</b>${t("emptyHint")}</div>`}
  ${isToday ? ideaCard(left, sum) : ""}
  ${waterHTML(d, cur)}
  ${meals}${slots}
  ${!isToday && d.items.length ? `<button class="btn ghost small cpday" id="cpday">${IC.copy} ${t("copyDay")}</button>` : ""}`;
  // Animate the arc (and its bite) from where it was.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const arc = $("#arc"); if (!arc) return;
    arc.style.strokeDashoffset = (C * (1 - f)).toFixed(2);
    $("#bm").innerHTML = f > 0 ? bites(-90 + 360 * Math.min(f, .999)) : "";
    lastF = f;
  }));
  app.querySelectorAll("[data-day]").forEach(b => b.onclick = () => {
    const v = +b.dataset.day; if (!v) cur = S.dayKey(new Date());
    else { const x = S.parseDay(cur); x.setDate(x.getDate() + v); if (S.dayKey(x) <= S.dayKey(new Date())) cur = S.dayKey(x); }
    renderMain();
  });
  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { cur = b.dataset.go; renderMain(); });
  app.querySelectorAll("[data-add]").forEach(b => b.onclick = () => { slotPick = b.dataset.add; openSearch(); });
  $("#mode").onclick = () => { const dd = day(cur); dd.mode = modeOf(cur) === "train" ? "rest" : "train"; saveDay(cur, dd); renderMain(); };
  $("#ntf").onclick = openNotif;
  try { pushSummary(); } catch (_) {}
  const wo = $("#wopen"); if (wo) { wo.onclick = () => openDrinks(); $("#wplus").onclick = () => addDrink("water", imp() ? defMl("water") : GLASS); }
  app.querySelectorAll("[data-mm]").forEach(b => b.onclick = () => openMealMenu(b.dataset.mm));
  const cpd = $("#cpday"); if (cpd) cpd.onclick = () => copyTo(day(cur).items, t("copied2"));
  const ib = $("#idea"); if (ib) ib.onclick = () => openIdeas(ideaSlot());
  app.querySelectorAll("[data-ent]").forEach(b => b.onclick = () => { const e = day(cur).items.find(x => x.id === b.dataset.ent); if (e) openEntry(e); });
}

/* ---------- logging ---------- */
const MAX_G = 5000;
// A photo of the food can go with an entry. It's made small here (the long side 640 px, JPEG) and kept
// under its own key "ph:<entry id>", so a day stays light. It goes into the backup file, never to a server.
const photoOf = id => { const v = S.get("ph:" + id, null); return typeof v === "string" && v.startsWith("data:image/") ? v : null; };
function shrinkPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, 640 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
      c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", .72)); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); };
    im.src = url;
  });
}
// The photo row in an entry's sheet: add, see it big, change or remove.
function photoRow(sh, e) {
  const box = sh.querySelector("#e-ph"); if (!box) return;
  const draw = () => {
    const ph = photoOf(e.id);
    box.innerHTML = ph ? `<button class="ephb" id="e-big" aria-label="${t("phSee")}"><img src="${ph}" alt="${esc(e.name)}"></button><div class="row2 wrap"><button class="btn ghost small" id="e-pc">${IC.photo}${t("phChange")}</button><button class="link small" id="e-pd">${t("phDel")}</button></div>`
      : `<button class="btn ghost small" id="e-pc" style="justify-self:start">${IC.photo}${t("phAdd")}</button>`;
    box.insertAdjacentHTML("beforeend", `<input id="e-pf" type="file" accept="image/*" capture="environment" class="hide">`);
    const f = box.querySelector("#e-pf");
    box.querySelector("#e-pc").onclick = () => f.click();
    f.onchange = async () => { const file = f.files[0]; if (!file) return; try { S.set("ph:" + e.id, await shrinkPhoto(file)); draw(); renderMain(); } catch (_) { toast(t("phFail")); } };
    const pd = box.querySelector("#e-pd"); if (pd) pd.onclick = () => { const old = photoOf(e.id); S.del("ph:" + e.id); draw(); renderMain(); toast(t("deleted"), () => { S.set("ph:" + e.id, old); draw(); renderMain(); }); };
    const big = box.querySelector("#e-big"); if (big) big.onclick = () => { const w = document.createElement("div"); w.className = "phview"; w.innerHTML = `<img src="${photoOf(e.id)}" alt="${esc(e.name)}">`; w.onclick = () => w.remove(); document.body.append(w); };
  };
  draw();
}
function addEntry(item, g, meal) {
  const e = { id: uid(), ts: Date.now(), meal, name: item.name, sub: item.sub || "", ref: item.ref || null, g: g ?? null, per: item.per || null, n: item.per ? calcN(item.per, g) : item.n };
  if (item.fvp) e.fvp = item.fvp;
  const d = day(cur), first = !d.items.length && cur === S.dayKey(new Date()); d.items.push(e); saveDay(cur, d);
  renderMain();
  const sk = first ? streak() : 0;
  crumbs($(".fab"));
  toast(t("added", { name: item.name }) + (sk >= 2 ? " · " + plural(sk, "days") + " " + t("inRow") : ""), () => { const dd = day(cur); dd.items = dd.items.filter(x => x.id !== e.id); saveDay(cur, dd); renderMain(); });
}

// One sheet for choosing an amount: new food, or editing an entry (opts.entry).
function openAmount(item, opts = {}) {
  const e = opts.entry, n = tracked(ST.track);
  let g = e?.g ?? item.g ?? item.portions?.[0]?.g ?? 100, meal = e?.meal || mealNow();
  const maxG = Math.max(500, ...(item.portions || []).map(p => p.g * 3), g * 2);
  const pick = opts.pick, rec = !pick && item.ref?.startsWith("r:") && recipeById(item.ref);
  const head = item.ref && !pick ? `<button class="icon" id="fav" aria-label="${t("fav")}" style="color:var(--rast)">${isFav(item.ref) ? IC.starOn : IC.star}</button>` : "";
  const sh = openSheet(item.name, `
    ${item.sub ? `<p class="sub" style="margin:-8px 0 0">${esc(item.sub)}</p>` : ""}
    <div class="big"><b id="a-k">0</b><span>kcal</span></div>
    ${item.portions?.length ? `<div class="pills">${item.portions.map(p => `<button class="pill" data-pg="${p.g}">${esc(p.label)} · ${fmt(p.g)} g</button>`).join("")}</div>` : ""}
    <div class="row2"><label class="fld" style="flex:1"><span>${t("gramsLabel")}</span><div class="inp"><input id="a-g" type="text" inputmode="decimal" autocomplete="off" min="0" max="${MAX_G}" value="${g}"><em>g</em></div></label></div>
    <input id="a-r" type="range" min="0" max="${maxG}" step="1" value="${g}" aria-label="${t("gramsLabel")}">
    ${n.length ? `<div class="mini" id="a-n"></div>` : ""}
    ${pick ? "" : `<div class="fld"><span>${t("meal")}</span>${mealPick(meal)}</div>`}
    ${e ? `<div class="fld"><span>${t("phT")}</span><div id="e-ph" class="eph-box"></div></div>` : ""}
    ${rec ? `<button class="link" id="a-rec" style="justify-self:start">${t("editOwn")}</button>` : ""}
    ${item.sid && !pick && !e ? (S.get("reported", []).includes?.(item.sid) ? `<p class="small" style="margin:0">${t("repAlready")}</p>` : `<button class="link small" id="a-rep" style="justify-self:start">${t("repBtn")}</button>`) : ""}`,
    e ? `<div class="row2"><button class="btn ghost small" id="a-del" style="flex:none">${t("del")}</button><button class="btn" id="a-ok">${t("save")}</button></div>` : `<button class="btn" id="a-ok">${pick ? t("addToRecipe") : t("add")}</button>`, head);
  const ar = sh.querySelector("#a-rec"); if (ar) ar.onclick = () => openRecipe(structuredClone(rec));
  if (e) photoRow(sh, e);
  const rp = sh.querySelector("#a-rep"); if (rp) rp.onclick = () => openReport(item);
  const gi = sh.querySelector("#a-g"), ri = sh.querySelector("#a-r");
  const upd = (from) => {
    g = num(from === "r" ? ri.value : gi.value, 0, MAX_G, 0);
    if (from === "r") gi.value = g; else ri.value = Math.min(g, maxG);
    ri.style.setProperty("--v", (Math.min(g, maxG) / maxG * 100) + "%");
    const nn = calcN(item.per, g);
    sh.querySelector("#a-k").textContent = fmt(nn.kcal || 0);
    const box = sh.querySelector("#a-n");
    if (box) box.innerHTML = n.map(k => `<div class="${k}"><b>${nn[k] == null ? "–" : (k === "salt" ? fmt1(nn[k]) : fmt1(nn[k])) + " g"}</b>${t(NUTS.find(x => x[0] === k)[1])}</div>`).join("");
    sh.querySelectorAll("[data-pg]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.pg === g));
  };
  gi.oninput = () => upd("g"); ri.oninput = () => upd("r");
  sh.querySelectorAll("[data-pg]").forEach(b => b.onclick = () => { gi.value = b.dataset.pg; upd("g"); });
  sh.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { meal = b.dataset.m; sh.querySelectorAll("[data-m]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
  const fb = sh.querySelector("#fav");
  if (fb) fb.onclick = () => { toggleFav({ ...item, g }); fb.innerHTML = isFav(item.ref) ? IC.starOn : IC.star; };
  sh.querySelector("#a-ok").onclick = () => {
    if (!(g > 0)) { gi.focus(); return; }
    if (pick) return pick(item, g);
    if (e) { const d = day(cur), x = d.items.find(y => y.id === e.id); if (x) { x.g = g; x.meal = meal; x.n = calcN(x.per, g); const dr = d.drinks.find(y => y.eid === x.id); if (dr) { dr.ml = Math.round(g); if (/ (ml|fl oz)$/.test(x.name)) x.name = `${drinkName(dr.k)} ${fmtV(dr.ml)}`; } } saveDay(cur, d); closeSheet(); renderMain(); }
    else { closeSheet(); addEntry(item, g, meal); }
  };
  const del = sh.querySelector("#a-del");
  if (del) del.onclick = () => deleteEntry(e);
  upd("g");
}
function deleteEntry(e) {
  const d = day(cur), i = d.items.findIndex(x => x.id === e.id); if (i < 0) return;
  const [rm] = d.items.splice(i, 1), dj = d.drinks.findIndex(x => x.eid === rm.id), [rd] = dj >= 0 ? d.drinks.splice(dj, 1) : [];
  saveDay(cur, d); closeSheet(); renderMain();
  toast(t("deleted"), () => { const dd = day(cur); dd.items.splice(i, 0, rm); if (rd) dd.drinks.push(rd); saveDay(cur, dd); renderMain(); });
}
function openEntry(e) {
  if (e.per) return openAmount({ ref: e.ref, name: e.name, sub: e.sub, per: e.per, portions: portionsFor(e.ref) }, { entry: e });
  // Quick-add entries are edited as numbers.
  openQuick(e);
}
function portionsFor(ref) {
  if (!ref) return [];
  if (ref.startsWith("b:")) { const f = FOODS.find(x => x.id === ref); return f ? foodItem(f).portions : []; }
  if (ref.startsWith("p:")) { const p = products()[ref.slice(2)]; return p ? prodItem(p).portions : []; }
  if (ref.startsWith("r:")) { const r = recipeById(ref); return r ? recipeItem(r).portions : []; }
  if (ref.startsWith("c:")) { const r = chainRow(ref.slice(2)); return r ? chainItem(r, getLang(), t("portionWord")).portions : []; }
  return [];
}

/* ---------- ideas: what to eat next ---------- */
// How the rest of the day splits between meals that haven't happened yet.
const SHARE = { b: .25, l: .35, s: .1, d: .3 };
// Portions a day: 5 of fruit and veg together, or 2 of fruit and 3 of veg on their own (a portion is about 80 g).
const FV_G = 80, FVC = [{ k: "fv", n: 5 }, { k: "fruit", n: 2 }, { k: "veg", n: 3 }];
const fvTodo = sum => FVC.filter(c => ST.emph.includes(c.k)).map(c => ({ ...c, left: Math.max(0, c.n - sum[c.k] / FV_G) })).filter(c => c.left > 0);
const fvHTML = (c, g) => { const n = Math.min(c.n, Math.floor(g / FV_G)); return `<div class="fv" title="${t("fvHint")}"><span>${t("fvT_" + c.k)}</span><span class="dots5">${Array.from({ length: c.n }, (_, i) => `<i class="${i < n ? "on" : ""}"></i>`).join("")}</span><b>${n} / ${c.n}</b></div>`; };
// Calories meant for one meal: what's left today, shared out among meals not eaten yet.
function slotBudget(slot, left, k = cur) {
  const eaten = new Set(day(k).items.map(e => e.meal)), order = ["b", "l", "s", "d"], from = order.indexOf(slot);
  const open = order.filter((m, i) => m === slot || (i > from && !eaten.has(m)) || (m === "s" && slot !== "s"));
  const w = open.reduce((a, m) => a + SHARE[m], 0) || 1;
  // A skipped meal doesn't make the next one huge: at most a quarter more than its usual share.
  return Math.max(0, Math.min(left * SHARE[slot] / w, goalKcal(k) * SHARE[slot] * 1.25));
}
// The meal to suggest: the one for this time of day, or the next one if it's already logged.
function ideaSlot() {
  const order = ["b", "l", "s", "d"], eaten = new Set(day(cur).items.map(e => e.meal)), now = mealNow();
  if (now === "s" || !eaten.has(now)) return now;
  return order.slice(order.indexOf(now) + 1).find(m => m === "s" || !eaten.has(m)) || "s";
}
function ideaCard(left, sum) {
  const slot = ideaSlot(), budget = r10(slotBudget(slot, left)), fvTo = fvTodo(sum).map(c => t("fvLeft_" + c.k, { n: Math.ceil(c.left - 1e-9) })).join(" · ");
  const sub = left < 120 ? t("ideaDone") : t("ideaSub", { n: fmt(budget), meal: t("macc_" + slot) });
  return `<button class="idea" id="idea">${tile("idea", "blk")}<span class="it"><b>${t("ideaBtn")}</b><small>${esc(sub)}${fvTo && left >= 120 ? " · " + esc(fvTo) : ""}</small></span>${IC.right}</button>`;
}
// A stable random number per day, so ideas don't jump around every time the screen redraws.
const seeded = (str) => { let h = 2166136261; for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
function rankIdeas(slot, left, round = 0) {
  const sum = sumDay(cur), light = left < 120, budget = light ? 150 : slotBudget(slot, left);
  const pLeft = Math.max(0, goalOf(cur, "p") - sum.p), wantP = tracked(ST.track).includes("p") || ST.emph.includes("prot");
  const fvTo = fvTodo(sum), has = k => ST.emph.includes(k);
  const todayRefs = new Set(day(cur).items.map(e => e.ref));
  const recent = new Set(); for (let i = 0; i < 3; i++) { const x = S.parseDay(cur); x.setDate(x.getDate() - i); day(S.dayKey(x)).items.forEach(e => e.idea && recent.add(e.idea)); }
  const out = [];
  for (const idea of IDEAS) {
    if (!idea.slots.includes(slot) || !ideaFits(idea, ST.diet)) continue;
    const base = idea.parts.reduce((a, x) => a + x.food.per.kcal * x.g / 100, 0);
    // Scale the plate in quarter steps towards the budget, within reason.
    const k = light ? Math.min(1, Math.max(.5, Math.floor(budget / base * 4) / 4)) : clamp(Math.round(budget / base * 4) / 4, .75, 1.5);
    const parts = idea.parts.map(x => ({ food: x.food, g: Math.round(x.g * k / 5) * 5 || 5 }));
    const n = parts.reduce((a, x) => { const c = calcN(x.food.per, x.g); for (const q in c) a[q] = (a[q] || 0) + (c[q] || 0); return a; }, {});
    if (light && n.kcal > 200) continue;
    let score = Math.abs(n.kcal - budget) / Math.max(budget, 100);
    if (!light && n.kcal > left + 60) score += 1;
    if (wantP && pLeft > 0) score -= (ST.emph.includes("prot") ? .9 : .5) * Math.min(.4, n.p * 4 / n.kcal);
    for (const c of fvTo) { const g = parts.reduce((a, x) => a + (c.k === "fv" ? isFV(x.food) : fvKind(x.food) === c.k) * x.g, 0); score -= (c.k === "fv" ? .12 : .16) * Math.min(2, g / FV_G); }
    if (has("fib") && ST.diet !== "carni") score -= .4 * Math.min(.5, (n.fib || 0) * 100 / Math.max(n.kcal, 1) / 3);
    if (has("sug")) score += n.sug / 40;
    if (has("salt")) score += (n.salt || 0) / 2.5;
    score += parts.filter(x => todayRefs.has(x.food.id)).length * .12 + (recent.has(idea.id) ? .35 : 0);
    score += (seeded(S.dayKey(new Date()) + idea.id + round) - .5) * .3;
    out.push({ idea, parts, n, score });
  }
  return out.sort((a, b) => a.score - b.score);
}
function openIdeas(slot = mealNow(), round = 0) {
  const left = goalKcal(cur) - sumDay(cur).kcal, light = left < 120;
  const list = rankIdeas(slot, left, round).slice(0, 4), n = tracked(ST.track);
  const nm = x => getLang() === "cs" ? x.cs : x.en;
  const sh = openPage("ideas", { title: t("ideasT"), sub: light ? t("ideasDoneLead") : t("ideasLead", { n: fmt(r10(slotBudget(slot, left))), meal: t("macc_" + slot) }), icon: "m_" + slot, color: MC[slot], fill: clamp(1 - left / goalKcal(cur), .08, .97) }, `
    ${mealPick(slot, "data-im")}
    ${list.length ? list.map((r, i) => `<div class="ic"><div class="ic-h">${tile("m_" + slot, MC[slot])}<b>${esc(nm(r.idea))}</b><span>${fmt(r.n.kcal)} kcal</span></div>
      <p class="small">${r.parts.map(x => `${esc(nm(x.food))} ${fmt(x.g)} g`).join(" · ")}</p>
      ${n.length ? `<div class="ic-n">${n.slice(0, 3).map(k => `<span class="${k}">${fmt(r.n[k])} g ${t(NUTS.find(x => x[0] === k)[1]).toLowerCase()}</span>`).join("")}</div>` : ""}
      <div class="ic-b"><button class="btn small" data-log="${i}">${IC.plus} ${t("logIt")}</button><button class="btn ghost small" data-shop="${i}">${IC.cart} ${t("toShop")}</button></div></div>`).join("") : `<div class="msg">${t("ideasNone")}</div>`}
    <div class="row2 wrap" style="align-items:center"><button class="btn ghost small" id="more">${t("moreIdeas")}</button><button class="btn ghost small" id="shopl">${IC.cart} ${t("shopT")}</button></div>
    <p class="small">${t("ideasNote")}</p>`);
  const shopB = () => { sh.querySelector("#shopl").innerHTML = `${IC.cart} ${t("shopT")}${shop().some(x => !x.done) ? ` (${shop().filter(x => !x.done).length})` : ""}`; };
  shopB(); sh.querySelector("#shopl").onclick = () => { openShop(); sheetCleanup = shopB; };
  sh.querySelectorAll("[data-shop]").forEach(b => b.onclick = () => {
    const r = list[+b.dataset.shop], have = new Set(shop().filter(x => !x.done).map(x => norm(x.name))), all = shop();
    for (const x of r.parts) { const name = nm(x.food); if (!have.has(norm(name))) { all.push({ id: uid(), name, done: false }); have.add(norm(name)); } }
    S.set("shop", all); shopB(); toast(t("shopAdded"));
  });
  sh.querySelectorAll("[data-im]").forEach(b => b.onclick = () => openIdeas(b.dataset.im, 0));
  sh.querySelector("#more").onclick = () => openIdeas(slot, round + 1);
  sh.querySelectorAll("[data-log]").forEach(b => b.onclick = () => {
    const r = list[+b.dataset.log], ids = [], d = day(cur), label = nm(r.idea);
    for (const x of r.parts) {
      const it = foodItem(x.food), e = { id: uid(), ts: Date.now(), meal: slot, name: it.name, sub: label, ref: it.ref, idea: r.idea.id, g: x.g, per: it.per, n: calcN(it.per, x.g) };
      d.items.push(e); ids.push(e.id);
    }
    saveDay(cur, d); closePage(); crumbs($(".fab"));
    toast(t("added", { name: label }), () => { const dd = day(cur); dd.items = dd.items.filter(x => !ids.includes(x.id)); saveDay(cur, dd); renderMain(); });
  });
}

/* search */
function openSearch(opts = {}) {
  const pick = opts.pick;
  const slot = slotPick;
  const sh = openSheet(pick ? t("pickIngr") : slot ? t("addTo", { meal: t("macc_" + slot) }) : t("addFood"), `${pick ? "" : `<div class="how">${[["scan", "ras"], ["recent", "man"], ["quick", "pis"], ["drink", "wat"]].map(([k, c]) => `<button data-how="${k}"><span class="tile t-${c}">${k === "drink" ? G("water") : IC[k].replace("<svg", '<svg class="g"')}</span>${t(k === "drink" ? "drinksT" : k)}</button>`).join("")}</div>`}<div class="inp">${IC.search.replace("<svg", '<svg class="g"')}<input id="q" type="search" placeholder="${t("searchPh")}" autocomplete="off" enterkeyhint="search"></div>${!pick && ST.panev && !isAndroid ? `<button class="btn ghost small pvp" id="pv-paste">${IC.copy} ${t("panevPaste")}</button>` : ""}<div id="res" class="list"></div>${pick ? "" : `<div class="row2 wrap"><button class="btn ghost small" id="mk">${IC.plus} ${t("createFood")}</button><button class="btn ghost small" id="mkr">${IC.book} ${t("newRecipe")}</button></div>`}`);
  const q = sh.querySelector("#q"), res = sh.querySelector("#res");
  const row = (it, i) => `<button class="li" data-i="${i}"><span class="nm"><span>${esc(it.name)}</span><small>${esc([it.sub, it.ref?.startsWith("r:") ? t("recipePortion", { n: fmt(it.per.kcal * it.g / 100) }) : fmt(it.per.kcal) + " kcal / 100 g",
    it.chain && it.portions[0] ? t("chainPortion", { n: fmt(it.per.kcal * it.portions[0].g / 100), l: it.portions[0].label }) : ""].filter(Boolean).join(" · "))}</small></span><span class="plus">+</span></button>`;
  let items = [];
  // Products from shops come from Open Food Facts while you type (3+ letters, after a short pause).
  // Foods other Sousto users saved come from Sousto's server at the same time.
  const shops = { key: "", list: [], state: "", comm: [] };
  loadPack().then(() => { if (sheetEl && q.value.trim().length >= 3) draw(); });
  loadChains().then(() => { if (sheetEl && q.value.trim().length >= 2) draw(); });
  let shopT = 0, shopAbort = null;
  const askShops = s => {
    if (s.length >= 3 && shops.key === s) return;
    clearTimeout(shopT); shopAbort?.abort();
    if (s.length < 3) { Object.assign(shops, { key: "", list: [], state: "", comm: [] }); return; }
    Object.assign(shops, { key: s, list: [], state: "wait", comm: [] });
    shopT = setTimeout(() => {
      const ctl = shopAbort = new AbortController(), text = q.value.trim();
      searchSousto(text, ctl.signal).then(comm => { if (shops.key === s) { shops.comm = comm; if (sheetEl) draw(); } }).catch(() => {});
      searchOFF(text, { lang: getLang(), units: ST.units, signal: ctl.signal })
        .then(list => { if (shops.key === s) Object.assign(shops, { list, state: "ok" }); })
        .catch(() => { if (!ctl.signal.aborted && shops.key === s) shops.state = "err"; })
        .finally(() => { if (!ctl.signal.aborted && sheetEl && shops.key === s) draw(); });
    }, 450);
  };
  const draw = () => {
    const raw = q.value.trim(), s = norm(raw), words = searchWords(raw);
    const fv = (pick ? favs().filter(f => !f.ref.startsWith("r:")) : favsLive()).map(f => ({ ...f, grp: "favs" }));
    const rc = pick ? [] : recipes().map(r => ({ ...recipeItem(r), grp: "recipes" })).filter(r => !isFav(r.ref));
    const mine = products(), pr = Object.values(mine).filter(p => p.per).map(p => ({ ...prodItem(p), grp: "yours" }));
    // Basics that don't fit how you eat are left out of the list, but still found when you type them.
    const bs = FOODS.map(f => ({ ...foodItem(f), grp: fits(f, ST.diet) ? "basics" : "otherDiet", alt: norm(f.en + " " + f.cs) }));
    // Before typing: what's eaten most often lately is right there.
    const rec = !s && !pick ? recentItems().filter(e => e.per && e.ref && !isFav(e.ref) && !e.ref.startsWith("r:")).slice(0, 6).map(e => ({ ref: e.ref, name: e.name, sub: e.sub, per: e.per, g: e.g, fvp: e.fvp || null, portions: portionsFor(e.ref), grp: "recent" })) : [];
    let all = [...fv, ...rec, ...rc, ...pr.filter(p => !isFav(p.ref)), ...bs.filter(b => !isFav(b.ref) && (s || b.grp === "basics"))];
    if (s) {
      // Every word has to be there, in any order and any Czech ending ("jogurty proteinové" finds "Proteinový jogurt").
      all = all.filter(it => { const h = it.alt || norm(it.name + " " + it.sub); return words.every(w => h.includes(w)); })
        .sort((a, b) => ((a.grp === "otherDiet") - (b.grp === "otherDiet")) || (norm(b.name).startsWith(s) - norm(a.name).startsWith(s)));
    }
    all = all.slice(0, 80);
    // Restaurant chains, from their own tables: in the app, so found right away and offline too.
    const chs = s.length >= 2 ? searchChains(words, norm).map(r => ({ ...chainItem(r, getLang(), t("portionWord")), grp: "chains" })).filter(it => !isFav(it.ref)) : [];
    all = [...all, ...chs];
    askShops(s);
    const cm = shops.key === s ? shops.comm.filter(p => !mine[p.code]).map(p => ({ ...prodItem(p), grp: "community", off: p })) : [];
    // Shop products in the app come first and right away; what Open Food Facts finds online is added after.
    const packed = s.length >= 3 ? searchPack(words, getLang(), norm) : [];
    const seen = new Set();
    const online = shops.key === s ? [...packed, ...shops.list].filter(p => !mine[p.code] && !cm.some(c => c.off.code === p.code) && !seen.has(p.code) && seen.add(p.code)).slice(0, 40).map(p => ({ ...prodItem(p), grp: "shops", off: p })) : [];
    items = [...all, ...cm, ...online];
    let html = "", last = "";
    all.forEach((it, i) => { if ((!s || it.grp === "otherDiet" || it.grp === "chains") && it.grp !== last) { html += `<div class="grp">${t(it.grp)}</div>`; last = it.grp; } html += row(it, i); });
    if (shops.key && shops.key === s) {
      if (cm.length) { html += `<div class="grp">${t("community")}</div>`; cm.forEach((it, j) => html += row(it, all.length + j)); }
      html += `<div class="grp">${t("shops")}</div>`;
      if (online.length) online.forEach((it, j) => html += row(it, all.length + cm.length + j));
      else html += `<p class="small">${t(shops.state === "wait" ? "shopsWait" : shops.state === "err" ? "shopsErr" : "shopsNone")}</p>`;
      html += `<p class="small">${t("shopsNote")}</p>`;
      if (chs.length) html += `<p class="small">${t("chainsNote")}</p>`;
    } else if (!all.length) html = `<p class="sub">${t("noResults")}</p><p class="small"><a href="./kalorie/" target="_blank" rel="noopener">${t("calPages")}</a></p>`;
    res.innerHTML = html;
    res.querySelectorAll("[data-i]").forEach(b => b.onclick = () => {
      const it = items[+b.dataset.i];
      if (it.off) saveProduct(it.off);
      openAmount(it, { pick });
    });
  };
  q.oninput = async () => {
    // A link from Panev pasted here (on iPhone the link can't open Sousto from the home screen).
    if (!pick && RECIPE_RE.test(q.value)) { const r = await readRecipeLink(q.value); if (r) { closeSheet(true); return openPanev(r); } q.value = ""; toast(t("panevBad")); }
    draw();
  };
  if (opts.q) q.value = opts.q;
  draw();
  const pv = sh.querySelector("#pv-paste"); if (pv) pv.onclick = pasteFromPanev;
  sh.querySelectorAll("[data-how]").forEach(b => b.onclick = () => ({ scan: openScan, recent: openRecent, quick: () => openQuick(), drink: () => openDrinks() })[b.dataset.how]());
  if (!pick) { sh.querySelector("#mk").onclick = () => openProductForm({ name: q.value.trim() }); sh.querySelector("#mkr").onclick = () => openRecipe({ name: q.value.trim(), portions: 1, parts: [] }); }
  // With the ways to add on top, the keyboard waits for a tap; picking an ingredient or a shared text starts typing.
  if (pick || opts.focus) setTimeout(() => q.focus(), 320);
}

/* quick add */
function openQuick(e, pre) {
  const isE = e && e.id, n = tracked(ST.track).filter(k => ["p", "c", "f"].includes(k));
  if (!isE && pre) e = pre;
  const has = isE || !!pre;
  let meal = e?.meal || mealNow();
  const sh = openSheet(t("quickT"), `
    <label class="fld"><span>${t("kcal")}</span><div class="inp"><input id="q-k" type="number" inputmode="numeric" value="${has ? Math.round(e.n.kcal || 0) : ""}" placeholder="0"><em>kcal</em></div></label>
    ${n.length ? `<div class="fields">${n.map(k => `<label class="fld"><span>${t(NUTS.find(x => x[0] === k)[1])}</span><div class="inp"><input data-qn="${k}" type="text" inputmode="decimal" autocomplete="off" value="${has && e.n[k] != null ? String(Math.round(e.n[k] * 10) / 10).replace(".", getLang() === "cs" ? "," : ".") : ""}" placeholder="0"><em>g</em></div></label>`).join("")}</div>` : ""}
    <label class="fld"><span>${t("quickName")}</span><div class="inp"><input id="q-n" type="text" maxlength="120" value="${has ? esc(e.name) : ""}" placeholder="${t("quickNamePh")}"></div></label>
    <div class="fld"><span>${t("meal")}</span>${mealPick(meal)}</div>
    ${isE ? `<div class="fld"><span>${t("phT")}</span><div id="e-ph" class="eph-box"></div></div>` : ""}`,
    isE ? `<div class="row2"><button class="btn ghost small" id="q-del" style="flex:none">${t("del")}</button><button class="btn" id="q-ok">${t("save")}</button></div>` : `<button class="btn" id="q-ok">${t("add")}</button>`);
  sh.querySelectorAll("[data-m]").forEach(b => b.onclick = () => { meal = b.dataset.m; sh.querySelectorAll("[data-m]").forEach(x => x.setAttribute("aria-pressed", x === b)); });
  if (!has) setTimeout(() => sh.querySelector("#q-k").focus(), 320);
  if (isE) photoRow(sh, e);
  sh.querySelector("#q-ok").onclick = () => {
    const kv = sh.querySelector("#q-k").value, k = num(kv, 0, 20000, NaN);
    if (kv === "" || !(parseFloat(kv.replace(",", ".")) >= 0) || !Number.isFinite(k)) { sh.querySelector("#q-k").focus(); return; }
    const nn = { kcal: k, p: null, c: null, f: null, fib: null, sug: null, salt: null };
    sh.querySelectorAll("[data-qn]").forEach(i => { nn[i.dataset.qn] = i.value === "" ? null : num(i.value, 0, 2000, null); });
    const name = sh.querySelector("#q-n").value.trim().slice(0, 120) || t("quickT");
    if (isE) { const d = day(cur), x = d.items.find(y => y.id === e.id); if (x) Object.assign(x, { n: nn, name, meal }); saveDay(cur, d); closeSheet(); renderMain(); }
    else { closeSheet(); addEntry({ name, n: nn, ref: "q:" + norm(name) }, null, meal); }
  };
  const del = sh.querySelector("#q-del"); if (del) del.onclick = () => deleteEntry(e);
}

/* recent */
function recentItems() {
  const map = new Map(), today = new Date();
  for (let i = 0; i < 30; i++) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    for (const e of day(S.dayKey(d)).items) {
      if (e.ref?.startsWith("dr:")) continue;
      const key = e.ref || "n:" + e.name, r = map.get(key);
      if (r) { r.count++; if (e.ts > r.e.ts) r.e = e; } else map.set(key, { e, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.e.ts - a.e.ts).slice(0, 30).map(x => x.e);
}
function openRecent() {
  const fv = favsLive(), rc = recentItems().filter(e => !e.ref || !isFav(e.ref));
  const rows = [...fv.map(f => ({ fav: 1, ...f, kcal: f.per ? f.per.kcal * f.g / 100 : 0 })), ...rc.map(e => ({ ...e, kcal: e.n.kcal || 0 }))];
  const y = S.parseDay(cur); y.setDate(y.getDate() - 1);
  const yd = cur === S.dayKey(new Date()) ? day(S.dayKey(y)).items : [], ym = ["b", "l", "d", "s"].filter(m => yd.some(e => e.meal === m));
  const kc = list => fmt(list.reduce((a, e) => a + (e.n.kcal || 0), 0));
  const like = yd.length ? `<div class="grp" style="margin:0">${t("likeYesterday")}</div><div class="pills">${ym.map(m => `<button class="pill" data-yc="${m}">${IC.plus} ${t("meal_" + m)} · ${kc(yd.filter(e => e.meal === m))} kcal</button>`).join("")}${ym.length > 1 ? `<button class="pill" data-yc="all">${IC.plus} ${t("wholeDay")} · ${kc(yd)} kcal</button>` : ""}</div>` : "";
  const sh = openSheet(t("recentT"), like + (rows.length ? `${fv.length ? `<div class="grp">${t("favs")}</div>` : ""}<div class="list">${rows.map((r, i) => `${i === fv.length && fv.length ? `<div class="grp">${t("recent")}</div>` : ""}<div style="display:flex;align-items:center;gap:6px"><button class="li" data-r="${i}" style="flex:1"><span class="nm"><span>${esc(r.name)}</span><small>${esc([r.g ? fmt(r.g) + " g" : "", r.sub].filter(Boolean).join(" · "))}</small></span><span class="k">${fmt(r.kcal)} kcal</span><span class="plus">+</span></button>${r.per ? `<button class="icon" data-re="${i}" aria-label="${t("edit")}">${IC.edit}</button>` : ""}</div>`).join("")}</div>` : like ? "" : `<div class="emptyst">${t("recentEmpty")}</div>`));
  sh.querySelectorAll("[data-yc]").forEach(b => b.onclick = () => copyTo(yd.filter(e => b.dataset.yc === "all" || e.meal === b.dataset.yc), t("addedFromY"), cur));
  const item = r => ({ ref: r.ref, name: r.name, sub: r.sub, per: r.per, n: r.n, g: r.g, fvp: r.fvp || null, portions: portionsFor(r.ref) });
  sh.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { const r = rows[+b.dataset.r], m = mealNow(); closeSheet(); addEntry(item(r), r.per ? r.g || 100 : null, m); });
  sh.querySelectorAll("[data-re]").forEach(b => b.onclick = () => openAmount(item(rows[+b.dataset.re])));
}

/* scanner */
function openScan() {
  const sh = openSheet(t("scanT"), `
    <div class="cam" id="cam"><video id="vid" playsinline muted></video><div class="frame"></div></div>
    <div id="sc-msg" class="msg">${t("scanHint")}</div>
    <div class="row2"><button class="btn ghost small" id="sc-ph">${IC.photo}${t("fromPhoto")}</button><input id="sc-file" type="file" accept="image/*" class="hide"></div>
    <div id="sc-lab" class="hide"><button class="btn ghost small" id="sc-read">${t("readLabelBtn")}</button></div>
    <div class="fld"><span>${t("scanManual")}</span><div class="row2"><div class="inp"><input id="ean" type="text" inputmode="numeric" pattern="[0-9]*" placeholder="${t("eanPh")}" maxlength="14"></div><button class="btn small" id="ean-go">${t("lookUp")}</button></div></div>
    <p class="small">${t("offAttr")}</p>`);
  const msg = (s, warn) => { const m = sh.querySelector("#sc-msg"); m.textContent = s; m.classList.toggle("warn", !!warn); };
  let stop = null;
  startScan(sh.querySelector("#vid"), code => handleCode(code, msg))
    .then(s => { stop = s; if (!sheetEl) s(); })
    .catch(() => { sh.querySelector("#cam").classList.add("hide"); msg(t("camDenied"), true); });
  sheetCleanup = () => stop && stop();
  const go = () => { const v = sh.querySelector("#ean").value.replace(/\D/g, ""); if (v.length >= 8) { stop && stop(); handleCode(v, msg); } };
  sh.querySelector("#ean-go").onclick = go;
  sh.querySelector("#ean").onkeydown = e => { if (e.key === "Enter") go(); };
  // A barcode in a photo from the gallery (or a computer without a camera). No barcode: maybe it's the label.
  const file = sh.querySelector("#sc-file");
  sh.querySelector("#sc-ph").onclick = () => file.click();
  file.onchange = () => { const f = file.files[0]; file.value = ""; if (f) photoCode(f, msg, () => stop && stop(), () => { sh.querySelector("#sc-lab").classList.remove("hide"); sh.querySelector("#sc-read").onclick = () => openProductForm({}, false, f); }); };
}
async function photoCode(f, msg, stop, none) {
  msg(t("photoLooking"));
  const code = await scanImage(f).catch(() => null);
  if (code) { stop(); return handleCode(code, msg); }
  msg(t("photoNoCode"), true); none();
}
async function handleCode(code, msg) {
  const known = products()[code];
  if (known?.per) return openAmount(prodItem(known));
  // The most scanned Czech products are in the app itself: found at once, also without signal.
  const local = await findCode(code, getLang()).catch(() => null);
  if (local?.per) { saveProduct(local); return openAmount(prodItem(local)); }
  msg(t("looking"));
  try {
    const p = await lookupOFF(code, getLang());
    if (p && !p.partial) { saveProduct(p); return openAmount(prodItem(p)); }
    // Not in Open Food Facts (yet): maybe someone saved it in Sousto.
    const mine = await fetch(PUSH_URL + "/foods?code=" + code).then(r => r.ok ? r.json() : []).catch(() => []);
    if (Array.isArray(mine) && saneFood(mine[0])) { const f = fromSousto(mine[0]); saveProduct(f); return openAmount(prodItem(f)); }
    openProductForm({ code, name: p?.name || "", brand: p?.brand || "" }, true);
  } catch (_) {
    msg(navigator.onLine === false ? t("offline") : t("offline"), true);
    setTimeout(() => openProductForm({ code }, true), 1200);
  }
}

/* own product from a label */
function openProductForm(pre = {}, unknown = false, photo = null) {
  const fields = [["kcal", "kcal"], ["p", "g"], ["c", "g"], ["f", "g"], ["fib", "g"], ["sug", "g"], ["salt", "g"]];
  const lab = k => k === "kcal" ? t("kcal") : t(NUTS.find(x => x[0] === k)[1]);
  const sh = openSheet(unknown ? t("notFoundT") : t("createFood"), `
    ${unknown ? `<p class="sub" style="margin:-6px 0 0">${t("notFoundS")}</p>` : ""}
    <div class="pf-ph"><button class="btn ghost small" id="pf-ph">${IC.photo}${t("readLabelBtn")}</button><input id="pf-file" type="file" accept="image/*" class="hide"><p class="small" id="pf-phm">${t("readLabelS")}</p></div>
    <label class="fld"><span>${t("prodName")}</span><div class="inp"><input id="pf-n" type="text" maxlength="120" value="${esc(pre.name || "")}"></div></label>
    <label class="fld"><span>${t("brand")}</span><div class="inp"><input id="pf-b" type="text" maxlength="80" value="${esc(pre.brand || "")}"></div></label>
    <div class="grp">${t("per100")}</div>
    <div class="nutgrid">${fields.map(([k, u]) => `<label class="fld"><span>${lab(k)}${k === "kcal" ? " *" : ""}</span><div class="inp"><input data-pf="${k}" type="text" inputmode="decimal" autocomplete="off" placeholder="0"><em>${u}</em></div></label>`).join("")}</div>
    <label class="fld"><span>${t("serving")}</span><div class="inp"><input id="pf-s" type="text" inputmode="decimal" autocomplete="off" placeholder="${t("servingPh")}"><em>g</em></div></label>
    ${pre.code ? `<p class="small">EAN ${esc(pre.code)}</p>` : ""}
    <div class="offrow"><button class="tgl" id="pf-off" role="switch" aria-checked="true" aria-labelledby="pf-offl"><i></i></button><span><b id="pf-offl">${t("shareT")}</b><small>${t(pre.code && validEAN(pre.code) ? "shareSC" : "shareS")}</small></span></div>`, `<button class="btn" id="pf-ok">${t("saveFood")}</button>`);
  const tg = sh.querySelector("#pf-off"); if (tg) tg.onclick = () => tg.setAttribute("aria-checked", tg.getAttribute("aria-checked") !== "true");
  // The values per 100 g from a photo of the label, read in the phone (js/label.js). Only empty boxes are filled.
  const phm = sh.querySelector("#pf-phm"), pfile = sh.querySelector("#pf-file"), phb = sh.querySelector("#pf-ph");
  const fromPhoto = async f => {
    phb.disabled = true; phm.textContent = t("readingLabel", { n: 0 }) + (sessionStorage.getItem("labelOK") ? "" : " " + t("labelFirst"));
    try {
      const r = await readLabel(f, x => { phm.textContent = t("readingLabel", { n: Math.round(x * 100) }); });
      sessionStorage.setItem("labelOK", "1");
      let n = 0;
      for (const [k, v] of Object.entries(r.per)) { const i = sh.querySelector(`[data-pf="${k}"]`); if (i && i.value === "") { i.value = nf(v, 3).replace(/\s/g, ""); i.classList.add("filled"); n++; } }
      phm.textContent = n ? t("labelDone", { n }) : t("labelNone");
      if (n && !sh.querySelector("#pf-n").value) sh.querySelector("#pf-n").focus();
    } catch (_) { phm.textContent = navigator.onLine === false ? t("labelOffline") : t("labelNone"); }
    phb.disabled = false;
  };
  phb.onclick = () => pfile.click();
  pfile.onchange = () => { const f = pfile.files[0]; pfile.value = ""; if (f) fromPhoto(f); };
  if (photo) fromPhoto(photo);
  setTimeout(() => sh.querySelector(pre.name ? '[data-pf="kcal"]' : "#pf-n").focus(), 320);
  sh.querySelector("#pf-ok").onclick = () => {
    const name = sh.querySelector("#pf-n").value.trim().slice(0, 120), kEl = sh.querySelector('[data-pf="kcal"]');
    if (!name) { sh.querySelector("#pf-n").focus(); return; }
    // Per 100 g nothing has more than about 900 kcal (pure fat) or 100 g of anything.
    if (!Number.isFinite(num(kEl.value, 0, 1000, NaN)) || parseFloat(kEl.value.replace(",", ".")) < 0) { kEl.focus(); return; }
    const per = {};
    sh.querySelectorAll("[data-pf]").forEach(i => { per[i.dataset.pf] = i.value === "" ? null : num(i.value, 0, i.dataset.pf === "kcal" ? 1000 : 100, null); });
    const p = { code: pre.code || "u:" + uid(), src: "user", name, brand: sh.querySelector("#pf-b").value.trim().slice(0, 80), per, serving: num(sh.querySelector("#pf-s").value, 0, 5000, 0) || null };
    if (tg?.getAttribute("aria-checked") === "true") p.off = "wait";
    saveProduct(p); openAmount(prodItem(p));
    if (p.off) shareProduct(p.code, true);
  };
}
// Foods people type in are saved on Sousto's small server, so everyone finds them in Search (and by barcode).
// With a barcode the server passes them on to Open Food Facts too. Only the food itself goes:
// barcode, name, brand, nutrition, serving. If it can't go now, it's tried again the next time the app starts.
async function shareProduct(code, loud) {
  const p = products()[code]; if (!p || p.off !== "wait") return;
  let done = null;
  try {
    const r = await fetch(PUSH_URL + "/food", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: validEAN(p.code) ? p.code : "", name: p.name, brand: p.brand, lang: getLang(), per: p.per, serving: p.serving }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) done = j.known ? "known" : "sent";
    else if (r.status === 400) done = "no"; // the server thinks the label can't be right: don't keep trying
  } catch (_) {}
  if (!done) return;
  const all = S.get("products", {}); if (all[code]) { all[code].off = done; S.set("products", all); }
  if (loud && done !== "no") setTimeout(() => toast(t("shareDone")), 900);
}
const shareWaiting = () => Object.values(products()).filter(p => p.off === "wait").slice(0, 5).forEach(p => shareProduct(p.code));

/* ---------- small helpers for the extras ---------- */
// Czech has three plural forms (1 den, 2 dny, 5 dní); keys end in _1, _2 and _5.
const plural = (n, key) => t(key + (n === 1 ? "_1" : getLang() === "cs" && n >= 2 && n <= 4 ? "_2" : "_5"), { n: fmt(n) });
const fmtL = ml => new Intl.NumberFormat(getLang() === "cs" ? "cs-CZ" : "en-US", { maximumFractionDigits: 2 }).format(ml / 1000);
const fmtKg = v => new Intl.NumberFormat(getLang() === "cs" ? "cs-CZ" : "en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v);

/* ---------- units: metric, UK (stone, pints), US (pounds, fluid ounces) ---------- */
// Everything is kept metric (kg, cm, ml); only what's shown and typed changes. Food stays in grams, as on labels everywhere.
const LB = 0.45359237, FLOZ = { uk: 28.4131, us: 29.5735 }, PINT = 568.261;
const imp = () => ST.units !== "metric";
const nf = (v, d = 0) => new Intl.NumberFormat(getLang() === "cs" ? "cs-CZ" : "en-US", { maximumFractionDigits: d }).format(v);
// Body weight; a change in weight (UK in pounds: half a stone would say too little).
function fmtW(kg) {
  if (ST.units === "us") return `${nf(kg / LB, 1)} lb`;
  if (ST.units === "uk") { const lb = Math.round(kg / LB); return `${Math.floor(lb / 14)} st ${lb % 14} lb`; }
  return `${fmtKg(kg)} kg`;
}
const fmtWd = kg => imp() ? `${nf(kg / LB, 1)} lb` : `${fmtKg(kg)} kg`;
// One drink, and a day's worth (litres, UK pints, US fluid ounces). volN is the number alone.
const fmtV = ml => { if (!imp()) return `${fmt(ml)} ml`; const o = ml / FLOZ[ST.units]; return `${nf(o, o < 10 ? 1 : 0)} fl oz`; };
const volN = ml => ST.units === "uk" ? nf(ml / PINT, 1) : ST.units === "us" ? nf(ml / FLOZ.us) : fmtL(ml);
const volU = () => ST.units === "uk" ? "pt" : ST.units === "us" ? "fl oz" : "l";
const fmtVL = ml => `${volN(ml)} ${volU()}`;
const volIn = ml => ST.units === "uk" ? Math.round(ml / PINT * 10) / 10 : ST.units === "us" ? Math.round(ml / FLOZ.us) : ml / 1000;
const volIn1 = v => imp() ? v * FLOZ[ST.units] : v; // one drink typed in fl oz or ml
const DPILLS = () => ST.units === "us" ? [8, 12, 16, 20].map(o => Math.round(o * FLOZ.us)) : ST.units === "uk" ? [5, 10, 12, 20].map(o => Math.round(o * FLOZ.uk)) : [100, 250, 330, 500];
// A drink's usual amount, moved to the nearest round size in ounces.
const defMl = k => { const m = DRINK[k].ml; return imp() ? DPILLS().reduce((a, v) => Math.abs(v - m) < Math.abs(a - m) ? v : a) : m; };
const volFrom = v => ST.units === "uk" ? v * PINT : ST.units === "us" ? v * FLOZ.us : v * 1000;
// Weight and height boxes: one box in kg, cm and US pounds; two for stone + pounds and feet + inches.
// readU gives kg or cm, or null when the boxes are empty or untouched (so nothing shifts by rounding).
function uIn(kind, key, v, ph = "") {
  const bx = (part, val, u) => `<div class="inp"><input data-u="${key}" data-up="${part}" type="text" inputmode="decimal" autocomplete="off" step="${part === "kg" || part === "lb" && ST.units === "us" ? 0.1 : 1}" value="${val}" ${ph && part !== "st" && part !== "ft" ? `placeholder="${esc(ph)}"` : ""} aria-label="${esc(t(kind === "w" ? "weight" : "height"))} ${u}"><em>${u}</em></div>`;
  const has = v != null && Number.isFinite(v);
  if (kind === "w") {
    if (ST.units === "us") return bx("lb", has ? Math.round(v / LB * 10) / 10 : "", "lb");
    if (ST.units === "uk") { const lb = has ? Math.round(v / LB) : null; return `<div class="u2">${bx("st", has ? Math.floor(lb / 14) : "", "st")}${bx("lb", has ? lb % 14 : "", "lb")}</div>`; }
    return bx("kg", has ? Math.round(v * 10) / 10 : "", "kg");
  }
  if (imp()) { const i = has ? Math.round(v / 2.54) : null; return `<div class="u2">${bx("ft", has ? Math.floor(i / 12) : "", "ft")}${bx("in", has ? i % 12 : "", "in")}</div>`; }
  return bx("cm", has ? Math.round(v) : "", "cm");
}
function readU(root, key, always = false) {
  const els = [...root.querySelectorAll(`[data-u="${key}"]`)];
  if (!els.length || els.every(e => String(e.value).trim() === "")) return null;
  if (!always && els.every(e => e.value === e.defaultValue)) return null;
  const f = { kg: 1, lb: LB, st: 14 * LB, cm: 1, ft: 30.48, in: 2.54 };
  return els.reduce((a, e) => a + (parseFloat(String(e.value).replace(",", ".")) || 0) * f[e.dataset.up], 0);
}
const todayKey = () => S.dayKey(new Date());
const addDays = (k, n) => { const d = S.parseDay(k); d.setDate(d.getDate() + n); return S.dayKey(d); };
function download(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ---------- drinks ---------- */
// Everything you drink counts, not just water. "h" is roughly how much of it counts towards hydration:
// most drinks hydrate about like water, coffee a little less, beer clearly less.
// Drinks with calories (per 100 ml) are also written into the food log, so nothing is counted twice or forgotten.
const DRINKS = [
  ["water", 1, null, 250], ["sparkling", 1, null, 250], ["tea", 1, null, 250], ["coffee", .9, null, 250],
  ["latte", .9, { kcal: 40, p: 2.2, c: 3.6, f: 1.7, fib: 0, sug: 3.4, salt: .1 }, 250], ["milk", 1, { kcal: 46, p: 3.4, c: 4.8, f: 1.5, fib: 0, sug: 4.8, salt: .1 }, 250],
  ["juice", .9, { kcal: 45, p: .6, c: 10, f: .1, fib: .2, sug: 9, salt: 0 }, 250], ["soda", .9, { kcal: 42, p: 0, c: 10.6, f: 0, fib: 0, sug: 10.6, salt: 0 }, 330],
  ["zero", 1, null, 330], ["energy", .85, { kcal: 45, p: 0, c: 11, f: 0, fib: 0, sug: 11, salt: .2 }, 250],
  ["energy0", .9, null, 250], ["beer", .6, { kcal: 42, p: .5, c: 3.6, f: 0, fib: 0, sug: .2, salt: 0 }, 500]
].map(([k, h, per, ml]) => ({ k, h, per, ml }));
// The colour of each drink's tile (the pictograms are in js/art.js).
const DC = { water: "wat", sparkling: "wat", tea: "pis", coffee: "man", latte: "man", milk: "wht", juice: "man", soda: "ras", zero: "wht", energy: "blu", energy0: "wht", beer: "man" };
const DRINK = Object.fromEntries(DRINKS.map(x => [x.k, x]));
const GLASS = 250;
// Drinks count with their hydration share; "water" is the old plain total from 1.7.0.
const hydration = d => Math.round(d.water + d.drinks.reduce((a, x) => a + x.ml * DRINK[x.k].h, 0));
// Daily goal: about 30 ml per kg, plus about half a litre per hour of training on training days.
function waterGoal(k = cur) {
  if (ST.waterMode === "off") return 0;
  if (ST.waterMode === "custom") return ST.water;
  return clamp(r50(ST.body.weight * 30) + (modeOf(k) === "train" ? r50(500 * ST.body.dur / 60) : 0), 1200, 5000);
}
function waterHTML(d, k) {
  const goal = waterGoal(k); if (!goal) return "";
  const h = hydration(d), pc = clamp(h / goal * 100, 0, 100);
  return `<div class="water"><button class="wopen" id="wopen">${tile("drop", "wat")}<span class="nb w wb"><span class="l"><span>${t("water")} ${IC.right}</span><span>${volN(h)} / ${fmtVL(goal)}</span></span><span class="bar"><i style="width:${pc}%"></i></span></span></button>
    <button class="icon sm wp" id="wplus" aria-label="${t("waterMore", { v: fmtV(imp() ? defMl("water") : GLASS) })}">${IC.plus}</button></div>`;
}
const drinkName = k => t("dr_" + k);
// Adds a drink to the day shown (and its calories as a food entry), with Undo.
function addDrink(k, ml) {
  const D = DRINK[k], d = day(cur), x = { id: uid(), k, ml: Math.round(clamp(ml, 1, 5000)), ts: Date.now(), eid: null };
  let kc = 0;
  if (D.per && D.per.kcal * x.ml / 100 >= 5) {
    const e = { id: uid(), ts: x.ts, meal: mealNow(), name: `${drinkName(k)} ${fmtV(x.ml)}`, sub: t("drinkSub"), ref: "dr:" + k, g: x.ml, per: D.per, n: calcN(D.per, x.ml) };
    d.items.push(e); x.eid = e.id; kc = e.n.kcal;
  }
  d.drinks.push(x); saveDay(cur, d); closeSheet(); renderMain();
  const k0 = cur;
  toast(t("drinkAdded", { ml: fmtV(x.ml), name: drinkName(k).toLowerCase() }) + (kc ? ` · ${fmt(kc)} kcal` : ""), () => {
    const dd = day(k0); dd.drinks = dd.drinks.filter(y => y.id !== x.id); dd.items = dd.items.filter(e => e.id !== x.eid); saveDay(k0, dd); renderMain();
  });
}
function removeDrink(id) {
  const d = day(cur), x = d.drinks.find(y => y.id === id); if (!x) return;
  d.drinks = d.drinks.filter(y => y.id !== id); if (x.eid) d.items = d.items.filter(e => e.id !== x.eid); saveDay(cur, d);
}
let lastDrink = "water";
function openDrinks() {
  let k = lastDrink, ml = defMl(k), typed = false;
  const sh = openSheet(t("drinksT"), `
    <div class="dgrid">${DRINKS.map(x => `<button class="dk" data-dk="${x.k}" aria-pressed="${x.k === k}">${tile(x.k, DC[x.k])}${esc(drinkName(x.k))}</button>`).join("")}</div>
    <div class="fld"><span>${t("howMuch")}</span><div class="pills">${DPILLS().map(v => `<button class="pill" data-ml="${v}">${fmtV(v)}</button>`).join("")}</div></div>
    <div class="inp"><input id="d-ml" type="text" inputmode="decimal" autocomplete="off" min="0" step="${imp() ? 0.5 : 1}" aria-label="${imp() ? "fl oz" : "ml"}"><em>${imp() ? "fl oz" : "ml"}</em></div>
    <p class="small" id="d-note" style="margin:0"></p>
    <div id="d-list"></div>`, `<button class="btn" id="d-ok">${t("add")}</button>`);
  const inp = sh.querySelector("#d-ml");
  const upd = () => {
    inp.value = ml ? (imp() ? Math.round(ml / FLOZ[ST.units] * 2) / 2 : ml) : ""; const D = DRINK[k];
    sh.querySelectorAll("[data-dk]").forEach(b => b.setAttribute("aria-pressed", b.dataset.dk === k));
    sh.querySelectorAll("[data-ml]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.ml === ml));
    const kc = D.per ? D.per.kcal * ml / 100 : 0, notes = [];
    if (D.h < 1 && ml) notes.push(t("drinkCounts", { n: fmtV(ml * D.h) }));
    if (kc >= 5) notes.push(t("drinkKcal", { n: fmt(kc) }));
    sh.querySelector("#d-note").textContent = notes.join(" ");
  };
  const list = () => {
    const d = day(cur), box = sh.querySelector("#d-list");
    box.innerHTML = d.drinks.length || d.water ? `<div class="grp">${t("drankToday", { n: fmtVL(hydration(d)) })}</div><div class="list">${d.water ? `<div class="drow">${tile("water", "wat")}<span class="nm"><span>${t("dr_water")}</span></span><b>${fmtV(d.water)}</b><button class="icon sm" data-dold aria-label="${t("del")}">${IC.x}</button></div>` : ""}${d.drinks.slice().reverse().map(x => `<div class="drow">${tile(x.k, DC[x.k])}<span class="nm"><span>${esc(drinkName(x.k))}</span><small>${new Date(x.ts).toLocaleTimeString(getLang() === "cs" ? "cs-CZ" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</small></span><b>${fmtV(x.ml)}</b><button class="icon sm" data-dx="${x.id}" aria-label="${t("del")}">${IC.x}</button></div>`).join("")}</div>` : "";
    box.querySelectorAll("[data-dx]").forEach(b => b.onclick = () => { removeDrink(b.dataset.dx); list(); renderMain(); });
    const old = box.querySelector("[data-dold]"); if (old) old.onclick = () => { const d2 = day(cur); d2.water = 0; saveDay(cur, d2); list(); renderMain(); };
  };
  sh.querySelectorAll("[data-dk]").forEach(b => b.onclick = () => { k = lastDrink = b.dataset.dk; if (!typed) ml = defMl(k); upd(); });
  sh.querySelectorAll("[data-ml]").forEach(b => b.onclick = () => { ml = +b.dataset.ml; typed = true; upd(); });
  inp.oninput = () => { ml = Math.round(clamp(volIn1(num(inp.value, 0, 5000, 0)), 0, 5000)); typed = true; sh.querySelectorAll("[data-ml]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.ml === ml)); const D = DRINK[k], kc = D.per ? D.per.kcal * ml / 100 : 0; sh.querySelector("#d-note").textContent = [D.h < 1 && ml ? t("drinkCounts", { n: fmtV(ml * D.h) }) : "", kc >= 5 ? t("drinkKcal", { n: fmt(kc) }) : ""].filter(Boolean).join(" "); };
  sh.querySelector("#d-ok").onclick = () => { if (!(ml > 0)) { inp.focus(); return; } addDrink(k, ml); };
  upd(); list();
}

/* ---------- streak ---------- */
// Days in a row with anything logged. Today still counts as open until midnight.
const logged = k => day(k).items.length > 0;
function streak() {
  let k = todayKey(), n = 0; if (!logged(k)) k = addDays(k, -1);
  while (n < 5000 && logged(k)) { n++; k = addDays(k, -1); }
  return n;
}
function bestStreak() {
  const ks = S.keys().filter(k => /^d:\d{4}-\d{2}-\d{2}$/.test(k)).map(k => k.slice(2)).filter(logged).sort();
  let best = 0, run = 0, prev = null;
  for (const k of ks) { run = prev && addDays(prev, 1) === k ? run + 1 : 1; best = Math.max(best, run); prev = k; }
  return best;
}

/* ---------- weight ---------- */
const weights = () => { const w = S.get("weights", {}), o = {}; if (isObj(w)) for (const [k, v] of Object.entries(w)) { const x = /^\d{4}-\d{2}-\d{2}$/.test(k) ? num(v, 20, 400, null) : null; if (x != null) o[k] = x; } return o; };
const wList = () => Object.entries(weights()).sort(([a], [b]) => a < b ? -1 : 1).map(([k, v]) => ({ k, v, t: Math.round(S.parseDay(k).getTime() / 864e5) }));
// Logging a weight also keeps the profile's weight current, so automatic targets follow it.
function logWeight(v, k = todayKey()) {
  const w = weights(); if (v == null) delete w[k]; else w[k] = Math.round(clamp(v, 20, 400) * 100) / 100; S.set("weights", w);
  const last = wList().at(-1); if (last) { ST.body.weight = clamp(last.v, 30, 300); applyAuto(); saveST(); }
}
// A smoothed trend (about a tenth of each new weigh-in per day), so water and salt don't look like progress or failure.
function trend(list) {
  let tr = null, prev = 0;
  return list.map(p => { tr = tr == null ? p.v : tr + (1 - Math.pow(.9, Math.max(1, p.t - prev))) * (p.v - tr); prev = p.t; return { ...p, tr }; });
}

/* ---------- smart target ---------- */
// Food eaten minus what the weight did (about 7,700 kcal per kg) is what the body really burns.
// Compared with the estimate from the profile, that gives a correction for the daily target.
const KCAL_KG = 7700;
function tuneInfo() {
  const end = todayKey(), from = addDays(end, -28);
  const ws = wList().filter(p => p.k >= from && p.k <= end);
  const span = ws.length ? ws.at(-1).t - ws[0].t : 0;
  let days = 0, L = 0, kc = 0, tr = 0;
  if (ws.length) for (let k = ws[0].k; k < ws.at(-1).k; k = addDays(k, 1)) {
    days++; const s = sumDay(k).kcal; if (s >= 600) { L++; kc += s; if (modeOf(k) === "train") tr++; }
  }
  const prog = Math.round(100 * Math.min(1, span / 14, ws.length / 4, L / 10));
  if (ws.length < 4 || span < 14 || L < Math.max(10, days * .7)) return { ready: false, prog };
  const mt = ws.reduce((a, p) => a + p.t, 0) / ws.length, mv = ws.reduce((a, p) => a + p.v, 0) / ws.length;
  const slope = ws.reduce((a, p) => a + (p.t - mt) * (p.v - mv), 0) / ws.reduce((a, p) => a + (p.t - mt) ** 2, 0);
  const burn = kc / L - slope * KCAL_KG;
  const e = estimate(ST.body, ST.goal, ST.diet, ST.emph, 0), model = e.daily + e.ex * tr / L;
  // Gently: at most 250 kcal a step, then a week of new data before the next one.
  const full = Math.max(floorK(ST.body.sex), r10(e.daily + e.adj + clamp(burn - model, -800, 800)));
  const now = ST.auto ? estimate(ST.body, ST.goal, ST.diet, ST.emph, ST.adj).kcal.rest : ST.kcal.rest;
  const diff = clamp(full - now, -250, 250), newRest = now + diff;
  return { ready: true, prog, tune: clamp(ST.adj + diff, -800, 800), newRest, now, burn: r10(burn), diff };
}
// A suggestion waiting to be seen: a big enough change, and not put off this week.
function tuneNow() {
  if (!ST.onboarded || (ST.snooze && ST.snooze > todayKey())) return null;
  const i = tuneInfo(); return i.ready && Math.abs(i.diff) >= 80 ? i : null;
}
function applyTune(i) {
  if (ST.auto) { ST.adj = i.tune; applyAuto(); }
  else { ST.kcal.rest = clamp(ST.kcal.rest + i.diff, 500, 15000); ST.kcal.train = clamp(ST.kcal.train + i.diff, ST.kcal.rest, 15000); }
  ST.snooze = addDays(todayKey(), 7); saveST();
}

/* ---------- progress: streak, week, weight, smart target ---------- */
let wkOff = 0, wOpen = false;
// The month calendar on the overview: every day coloured by how it went against the target.
// In range is ±10 %, like the bars; a day you can't judge (nothing logged) stays empty. A tap opens that day.
let calOff = 0;
function calHTML() {
  const lc = getLang() === "cs" ? "cs-CZ" : "en-GB", now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth() - calOff, 1);
  const days = new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate(), lead = (m0.getDay() + 6) % 7, today = todayKey();
  const head = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(lc, { weekday: "narrow" }));
  const cells = [], cnt = { ok: 0, hi: 0, lo: 0 };
  for (let i = 0; i < lead; i++) cells.push(`<span class="cd pad" aria-hidden="true"></span>`);
  for (let n = 1; n <= days; n++) {
    const k = S.dayKey(new Date(m0.getFullYear(), m0.getMonth(), n)), fut = k > today, d = fut ? null : day(k);
    let c = "", say = t("calNone");
    if (d && d.items.length) { const r = sumDay(k).kcal / goalKcal(k); c = r > 1.1 ? "hi" : r < .9 ? "lo" : "ok"; cnt[c]++; say = t("cal_" + c); }
    const lab = S.parseDay(k).toLocaleDateString(lc, { day: "numeric", month: "long" });
    cells.push(fut ? `<span class="cd fut" aria-hidden="true">${n}</span>` : `<button class="cd ${c} ${k === today ? "now" : ""}" data-cal="${k}" aria-label="${esc(lab)}: ${esc(say)}">${n}</button>`);
  }
  const title = (s => s.charAt(0).toUpperCase() + s.slice(1))(m0.toLocaleDateString(lc, { month: "long", year: "numeric" }));
  return `<div class="ch"><h3>${esc(title)}</h3><div class="nav"><button class="icon sm" id="cal-p" aria-label="${t("calPrev")}">${IC.left}</button><button class="icon sm" id="cal-n" aria-label="${t("calNext")}" ${calOff ? "" : "disabled"}>${IC.right}</button></div></div>
    <div class="cal" role="group" aria-label="${esc(title)}">${head.map(h => `<span class="cw" aria-hidden="true">${h}</span>`).join("")}${cells.join("")}</div>
    <div class="calk small"><span><i class="ok"></i>${t("cal_ok")} · ${cnt.ok}</span><span><i class="lo"></i>${t("cal_lo")} · ${cnt.lo}</span><span><i class="hi"></i>${t("cal_hi")} · ${cnt.hi}</span></div>`;
}
function bindCal(box) {
  const card = box.querySelector("#calc"), redo = () => { card.innerHTML = calHTML(); bindCal(box); };
  card.querySelector("#cal-p").onclick = () => { calOff = Math.min(calOff + 1, 240); redo(); };
  card.querySelector("#cal-n").onclick = () => { calOff = Math.max(0, calOff - 1); redo(); };
  card.querySelectorAll("[data-cal]").forEach(b => b.onclick = () => { cur = b.dataset.cal; closePage(); scrollTo({ top: 0 }); });
}
function openProgress() {
  wkOff = 0; calOff = 0;
  const sh = openPage("prog", { title: t("tab_prog"), icon: "chart", color: "man", fill: .7 }, `<div id="pg" class="pg"></div>`);
  const box = sh.querySelector("#pg"), lc = getLang() === "cs" ? "cs-CZ" : "en-GB";
  const draw = () => {
    const sk = streak(), best = Math.max(sk, bestStreak());
    // Week
    const end = addDays(todayKey(), -7 * wkOff), ks = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));
    const rows = ks.map(k => { const s = sumDay(k), d = day(k); return { k, s, g: goalKcal(k), on: d.items.length > 0, w: hydration(d) }; });
    const on = rows.filter(r => r.on), avg = f => on.length ? on.reduce((a, r) => a + f(r), 0) / on.length : 0;
    const MAXR = 1.3, wd = k => S.parseDay(k).toLocaleDateString(lc, { weekday: "narrow" });
    const bars = rows.map(r => { const f = r.s.kcal / r.g; return `<div class="wc ${r.k === todayKey() ? "now" : ""}"><div class="wbar"><b class="gl" style="bottom:${(100 / MAXR).toFixed(1)}%"></b><i class="${f > 1.1 ? "hi" : ""}" style="height:${clamp(f / MAXR * 100, r.on ? 3 : 0, 100)}%"></i></div><span>${wd(r.k)}</span></div>`; }).join("");
    const stats = on.length ? [t("loggedN", { n: on.length }), t("avgK", { n: fmt(avg(r => r.s.kcal)), g: fmt(avg(r => r.g)) })]
      .concat(tracked(ST.track).includes("p") ? [t("avgP", { n: fmt(avg(r => r.s.p)) })] : [])
      .concat(ST.waterMode !== "off" && rows.some(r => r.w) ? [t("avgW", { n: fmtVL(r10(rows.filter(r => r.w).reduce((a, r) => a + r.w, 0) / rows.filter(r => r.w).length)) })] : []) : [t("weekNone")];
    const wkLabel = wkOff ? t("weekTo", { d: S.parseDay(end).toLocaleDateString(lc, { day: "numeric", month: "numeric" }) }) : t("week");
    // Weight
    const wl = trend(wList()), last = wl.at(-1), todayW = weights()[todayKey()];
    const recent = wl.filter(p => p.t >= (last?.t ?? 0) - 90);
    let chart = "", change = "";
    if (recent.length >= 2) {
      const W = 320, H = 130, P = 8, t0 = recent[0].t, t1 = Math.max(recent.at(-1).t, t0 + 1);
      const vs = recent.flatMap(p => [p.v, p.tr]), lo = Math.min(...vs) - .4, hi = Math.max(...vs) + .4;
      const x = tt => P + (tt - t0) / (t1 - t0) * (W - 2 * P - 52), y = v => P + (hi - v) / (hi - lo) * (H - 2 * P);
      chart = `<div class="wcw"><svg class="wch" viewBox="0 0 ${W} ${H}" role="img" aria-label="${t("weightT")}">
        ${recent.map(p => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3"/>`).join("")}
        <polyline points="${recent.map(p => `${x(p.t).toFixed(1)},${y(p.tr).toFixed(1)}`).join(" ")}"/></svg>
        <span class="wax" style="top:${(y(hi - .4) / H * 100).toFixed(1)}%">${fmtW(hi - .4)}</span><span class="wax" style="top:${(y(lo + .4) / H * 100).toFixed(1)}%">${fmtW(lo + .4)}</span></div>`;
      const ref = [...wl].reverse().find(p => p.t <= last.t - 28) || wl[0], dd = last.t - ref.t;
      if (dd >= 7) { const c = last.tr - ref.tr; change = t("wChange", { n: (c > 0.05 ? "+" : c < -0.05 ? "−" : "±") + fmtWd(Math.abs(c)), d: plural(dd, "days") }); }
    }
    // Smart target
    const ti = tuneInfo(), snoozed = ST.snooze && ST.snooze > todayKey();
    const tuneHTML = !ti.ready ? `<p class="small" style="margin:0">${t("tuneWait")}</p><div class="nb"><div class="l"><span>${t("tuneProg")}</span><span>${ti.prog} %</span></div><div class="bar"><i style="width:${ti.prog}%"></i></div></div>`
      : Math.abs(ti.diff) < 80 ? `<p style="margin:0">${IC.check} ${t("tuneOk")}</p>`
      : snoozed ? `<p style="margin:0">${t("tuneLater")}</p>`
      : `<p style="margin:0">${t("tuneSug", { n: fmt(ti.newRest), o: fmt(ti.now) })}</p><p class="small" style="margin:0">${t("tuneWhy", { m: fmt(ti.burn) })}</p>
         <div class="row2 wrap"><button class="btn small" id="t-yes">${t("tuneYes", { n: fmt(ti.newRest) })}</button><button class="btn ghost small" id="t-no">${t("tuneNo")}</button></div>`;
    box.innerHTML = `
      <div class="card streak bit on"><span class="sk">${sk}</span><div><b>${sk ? plural(sk, "days").replace(/^\S+\s/, "") + " " + t("inRow") : t("streak0")}</b><small>${best > sk ? t("bestS", { n: plural(best, "days") }) + " · " : ""}${t("streakNote")}</small></div></div>
      <button class="btn ghost small" id="recap">${IC.photo}${t("recapBtn")}</button>
      <div class="card" id="calc">${calHTML()}</div>
      <div class="card"><div class="ch"><h3>${wkLabel}</h3><div class="nav"><button class="icon sm" id="wk-p" aria-label="−7">${IC.left}</button><button class="icon sm" id="wk-n" aria-label="+7" ${wkOff ? "" : "disabled"}>${IC.right}</button></div></div>
        <div class="wk">${bars}</div>
        <p class="small" style="margin:0">${stats.map(esc).join(" · ")}</p></div>
      <div class="card"><div class="ch"><h3>${t("weightT")}</h3>${last ? `<b class="wtr">${t("wTrend", { n: fmtW(last.tr) })}</b>` : ""}</div>
        ${chart || `<p class="small" style="margin:0">${t("wFirst")}</p>`}
        ${change ? `<p class="small" style="margin:0">${esc(change)}</p>` : ""}
        <div class="row2"><label class="fld" style="flex:1"><span>${t("wToday")}</span>${uIn("w", "win", todayW, last && ST.units !== "uk" ? (ST.units === "us" ? nf(last.v / LB, 1) : fmtKg(last.v)) : "")}</label><button class="btn small" id="w-ok" style="align-self:end">${todayW ? t("save") : t("wLog")}</button></div>
        <p class="small" style="margin:0">${t("wHint")}</p>
        ${wl.length ? `<details ${wOpen ? "open" : ""} id="w-det"><summary class="small">${t("wEntries")}</summary><div class="list">${[...wl].reverse().slice(0, 60).map(p => `<div class="wrow"><span>${esc(S.parseDay(p.k).toLocaleDateString(lc, { day: "numeric", month: "short", year: "numeric" }))}</span><b>${fmtW(p.v)}</b><button class="icon sm" data-wdel="${p.k}" aria-label="${t("del")}">${IC.x}</button></div>`).join("")}</div></details>` : ""}</div>
      <div class="card"><h3>${t("tuneT")}</h3>${tuneHTML}${ST.adj && ST.auto ? `<button class="link" id="t-reset" style="justify-self:start;padding:4px 0">${t("tuneReset")}</button>` : ""}</div>`;
    box.querySelector("#recap").onclick = openRecap; bindCal(box);
    box.querySelector("#wk-p").onclick = () => { wkOff = Math.min(wkOff + 1, 520); draw(); };
    box.querySelector("#wk-n").onclick = () => { wkOff = Math.max(0, wkOff - 1); draw(); };
    const wi = box.querySelector('[data-u="win"]');
    const saveW = () => { const v = readU(box, "win", true); if (!(v >= 20 && v <= 400)) { wi.focus(); return; } logWeight(v); toast(t("wSaved")); draw(); renderMain(); };
    box.querySelector("#w-ok").onclick = saveW; box.querySelectorAll('[data-u="win"]').forEach(x => x.onkeydown = e => { if (e.key === "Enter") saveW(); });
    const det = box.querySelector("#w-det"); if (det) det.ontoggle = () => { wOpen = det.open; };
    box.querySelectorAll("[data-wdel]").forEach(b => b.onclick = () => { const k = b.dataset.wdel, v = weights()[k]; logWeight(null, k); draw(); renderMain(); toast(t("deleted"), () => { logWeight(v, k); draw(); renderMain(); }); });
    const yes = box.querySelector("#t-yes"); if (yes) yes.onclick = () => { applyTune(ti); toast(t("tuneDone")); draw(); renderMain(); };
    const no = box.querySelector("#t-no"); if (no) no.onclick = () => { ST.snooze = addDays(todayKey(), 7); saveST(); draw(); renderMain(); };
    const rs = box.querySelector("#t-reset"); if (rs) rs.onclick = () => { ST.adj = 0; applyAuto(); saveST(); toast(t("tuneDone")); draw(); renderMain(); };
  };
  draw();
}

/* ---------- month and year in review ---------- */
// The numbers of a month or a year, and a picture of them to share (canvas, Web Share with a file, or a download).
// Everything is worked out here in the phone. Weight shows only as a change, and only when asked for.
function recapData(kind, off) {
  const now = new Date(), y = now.getFullYear() - (kind === "y" ? off : 0);
  // A week runs Monday to Sunday.
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 - 7 * off);
  const start = kind === "w" ? mon : kind === "y" ? new Date(y, 0, 1) : new Date(now.getFullYear(), now.getMonth() - off, 1);
  const end = kind === "w" ? new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6) : kind === "y" ? new Date(y, 11, 31) : new Date(start.getFullYear(), start.getMonth() + 1, 0);
  const last = S.dayKey(end) < todayKey() ? S.dayKey(end) : todayKey(), first = S.dayKey(start), ks = [];
  for (let k = first; k <= last; k = addDays(k, 1)) ks.push(k);
  const rows = ks.map(k => { const d = day(k), on = d.items.length > 0, sm = on ? sumDay(k) : null, g = goalKcal(k); return { k, on, s: sm, g, r: on ? sm.kcal / g : 0 }; });
  const on = rows.filter(r => r.on), avg = f => on.length ? on.reduce((a, r) => a + f(r), 0) / on.length : 0;
  let best = 0, run = 0; for (const r of rows) { run = r.on ? run + 1 : 0; best = Math.max(best, run); }
  const count = new Map();
  for (const k of ks) for (const e of day(k).items) { const n = e.name.trim(); if (n && n !== "?") count.set(n, (count.get(n) || 0) + 1); }
  const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => n);
  const tw = trend(wList()).filter(p => p.k >= first && p.k <= last);
  const wDiff = tw.length >= 2 && tw.at(-1).t - tw[0].t >= 7 ? tw.at(-1).tr - tw[0].tr : null;
  const lc = getLang() === "cs" ? "cs-CZ" : "en-GB";
  const dm = d => d.toLocaleDateString(lc, { day: "numeric", month: "numeric" });
  const title = kind === "w" ? `${dm(start)} – ${dm(end)}` : kind === "y" ? t("rYear", { y }) : (s => s.charAt(0).toUpperCase() + s.slice(1))(start.toLocaleDateString(lc, { month: "long", year: "numeric" }));
  // The bars: each day of a month, each week of a year (the average of its logged days).
  let bars = rows.map(r => r.r);
  if (kind === "y") { bars = []; for (let i = 0; i < rows.length; i += 7) { const w = rows.slice(i, i + 7).filter(r => r.on); bars.push(w.length ? w.reduce((a, r) => a + r.r, 0) / w.length : 0); } }
  // A week that isn't over yet still shows all seven days, the ones ahead empty.
  if (kind === "w") while (bars.length < 7) bars.push(0);
  return { kind, title, total: rows.length, logged: on.length, avgK: avg(r => r.s.kcal), avgG: avg(r => r.g), inT: on.filter(r => Math.abs(r.r - 1) <= .1).length,
    avgP: tracked(ST.track).includes("p") ? avg(r => r.s.p) : null, best, top, wDiff, bars, done: S.dayKey(end) < todayKey() };
}
async function recapImage(R, showW) {
  const W = 1080, H = 1350, P = 80, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), C = { bg: "#181917", card: "#252624", ink: "#f6f7f2", mut: "#b0b1ac", pis: "#c1e266", ras: "#ff5c86", line: "#3d3e3b" };
  await Promise.all(["700 64px Unbounded", "400 30px Figtree", "700 30px Figtree"].map(f => document.fonts.load(f).catch(() => {})));
  const H1 = "Unbounded, Figtree, sans-serif", TX = "Figtree, system-ui, sans-serif";
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const fit = (txt, w) => { if (g.measureText(txt).width <= w) return txt; while (txt.length > 1 && g.measureText(txt + "…").width > w) txt = txt.slice(0, -1); return txt.trimEnd() + "…"; };
  g.fillStyle = C.bg; g.fillRect(0, 0, W, H);
  const wm = new Image(); wm.src = "./icons/wordmark-light.svg";
  try { await wm.decode(); g.drawImage(wm, P, P, 52 * wm.naturalWidth / wm.naturalHeight || 268, 52); } catch (_) { g.fillStyle = C.ink; g.font = `700 48px ${H1}`; g.fillText("sousto", P, P + 44); }
  let fs = 76; g.font = `700 ${fs}px ${H1}`; while (fs > 44 && g.measureText(R.title).width > W - 2 * P) { fs -= 4; g.font = `700 ${fs}px ${H1}`; }
  g.fillStyle = C.pis; g.fillText(fit(R.title, W - 2 * P), P, 250);
  g.fillStyle = C.mut; g.font = `400 34px ${TX}`; g.fillText(R.kind === "w" ? t("rSubW") : t("rSub"), P, 302);
  const st = [[t("rDays"), t("rOf", { a: R.logged, b: R.total })], [t("rAvg"), fmt(R.avgK) + " kcal", t("rGoal", { n: fmt(R.avgG) })], [t("rIn"), t("rOf", { a: R.inT, b: R.logged }), t("rInS")], [t("rBest"), plural(R.best, "days")]];
  if (R.avgP != null) st.push([t("rP"), fmt(R.avgP) + " g"]);
  if (showW && R.wDiff != null) st.push([t("rW"), (R.wDiff > .05 ? "+" : R.wDiff < -.05 ? "−" : "±") + fmtWd(Math.abs(R.wDiff))]);
  const bw = (W - 2 * P - 24) / 2, bh = 168;
  st.slice(0, 6).forEach(([l, v, sub], i) => {
    const x = P + (i % 2) * (bw + 24), y = 350 + Math.floor(i / 2) * (bh + 24);
    g.fillStyle = C.card; rr(x, y, bw, bh, 32);
    g.fillStyle = C.mut; g.font = `400 30px ${TX}`; g.fillText(fit(l, bw - 64), x + 32, y + 52);
    g.fillStyle = C.ink; g.font = `700 54px ${H1}`; g.fillText(fit(v, bw - 64), x + 32, y + 122);
    if (sub) { g.font = `700 54px ${H1}`; const vw2 = Math.min(g.measureText(v).width, bw - 64); g.fillStyle = C.mut; g.font = `400 26px ${TX}`; if (x + 32 + vw2 + 16 + g.measureText(sub).width < x + bw - 24) g.fillText(sub, x + 32 + vw2 + 16, y + 122); }
  });
  // Bars: the target is the line; over 110 % in raspberry, like in the app's week.
  const rowsN = Math.ceil(Math.min(st.length, 6) / 2), cy = 350 + rowsN * (bh + 24) + 30, ch = Math.max(150, 1150 - cy), MAXR = 1.3, n = R.bars.length, gap = n > 40 ? 4 : 6, cw = (W - 2 * P - gap * (n - 1)) / n;
  g.fillStyle = C.line; g.fillRect(P, cy + ch - ch / MAXR, W - 2 * P, 3);
  R.bars.forEach((r, i) => { const h = r ? Math.max(8, Math.min(r / MAXR, 1) * ch) : 6; g.fillStyle = r ? (r > 1.1 ? C.ras : C.pis) : C.line; rr(P + i * (cw + gap), cy + ch - h, cw, h, Math.min(8, cw / 2)); });
  if (R.top.length) { g.fillStyle = C.mut; g.font = `400 30px ${TX}`; const l = t("rTop") + ": "; g.fillText(l, P, 1222); const lw = g.measureText(l).width; g.fillStyle = C.ink; g.font = `700 30px ${TX}`; g.fillText(fit(R.top.join(", "), W - 2 * P - lw), P + lw, 1222); }
  g.fillStyle = C.mut; g.font = `400 28px ${TX}`; g.fillText("sousto.hrot.org", P, 1290);
  g.textAlign = "right"; g.fillText(t("tagline").split(/[.,]/)[0], W - P, 1290);
  return new Promise(r => c.toBlob(r, "image/png"));
}
function openRecap() {
  let kind = "w", off = 0, showW = false, url = null, blob = null;
  const sh = openSheet(t("recapBtn"), `<div class="seg" role="group"><button data-k="w" aria-pressed="true">${t("recapW")}</button><button data-k="m" aria-pressed="false">${t("recapM")}</button><button data-k="y" aria-pressed="false">${t("recapY")}</button></div>
    <div class="ch rc-nav"><button class="icon sm" id="rc-p" aria-label="−1">${IC.left}</button><b id="rc-t"></b><button class="icon sm" id="rc-n" aria-label="+1">${IC.right}</button></div>
    <div id="rc-box" class="rc-box"></div>
    <label class="chk"><input type="checkbox" id="rc-w"> ${t("rWShow")}</label>`,
    `<div class="row2">${navigator.canShare ? `<button class="btn" id="rc-sh">${t("rShare")}</button>` : ""}<a class="btn ${navigator.canShare ? "ghost" : ""}" id="rc-dl" download="sousto.png">${t("rSave")}</a></div>`);
  const box = sh.querySelector("#rc-box"), dl = sh.querySelector("#rc-dl"), shb = sh.querySelector("#rc-sh");
  // Early in a week there's little to show: start on the last full week then.
  if (recapData("w", 0).logged < 3 && recapData("w", 1).logged) off = 1;
  let R = null;
  const draw = async () => {
    R = recapData(kind, off);
    sh.querySelector("#rc-t").textContent = R.title; sh.querySelector("#rc-n").disabled = off === 0;
    sh.querySelectorAll(".seg button").forEach(b => b.setAttribute("aria-pressed", b.dataset.k === kind));
    if (!R.logged) { box.innerHTML = `<p class="sub">${t("rNone")}</p>`; dl.hidden = true; if (shb) shb.hidden = true; return; }
    const my = R; blob = await recapImage(R, showW); if (my !== R) return;
    if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
    box.innerHTML = `<img src="${url}" alt="${esc(R.title)}: ${esc(t("rDays"))} ${R.logged}, ${esc(t("rAvg"))} ${fmt(R.avgK)} kcal">`;
    dl.hidden = false; dl.href = url; dl.download = `sousto-${R.title.toLowerCase().replace(/\s+/g, "-")}.png`; if (shb) shb.hidden = false;
  };
  sh.querySelectorAll(".seg button").forEach(b => b.onclick = () => { kind = b.dataset.k; off = 0; draw(); });
  sh.querySelector("#rc-p").onclick = () => { off = Math.min(off + 1, kind === "y" ? 20 : kind === "w" ? 1040 : 240); draw(); };
  sh.querySelector("#rc-n").onclick = () => { off = Math.max(0, off - 1); draw(); };
  sh.querySelector("#rc-w").onchange = e => { showW = e.target.checked; draw(); };
  if (shb) shb.onclick = async () => {
    const f = new File([blob], dl.download, { type: "image/png" });
    if (navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: t("rTxt", { p: R.title }) }).catch(() => {}); else dl.click();
  };
  draw();
}

/* ---------- own recipes ---------- */
// A recipe is a list of ingredients and the number of portions it makes. Logged like a food, per 100 g of the whole.
const recipes = () => { const r = S.get("recipes", []); return Array.isArray(r) ? r.filter(isObj).map(x => ({ id: String(x.id || uid()), name: String(x.name ?? "").slice(0, 120) || "?", portions: Math.round(num(x.portions, 1, 50, 1)),
  parts: Array.isArray(x.parts) ? x.parts.filter(p => isObj(p) && isObj(p.per)).map(p => ({ ref: typeof p.ref === "string" ? p.ref : null, name: String(p.name ?? "").slice(0, 200) || "?", sub: typeof p.sub === "string" ? p.sub : "", per: cleanN(p.per), g: num(p.g, 0, MAX_G, 0) })).filter(p => p.g > 0) : [] })).filter(x => x.parts.length) : []; };
const recipeById = ref => recipes().find(r => "r:" + r.id === ref) || null;
function recipeItem(r) {
  const tot = r.parts.reduce((a, p) => a + p.g, 0) || 1, per = {}, fvp = { fruit: 0, veg: 0 };
  for (const k of NK) per[k] = r.parts.some(p => p.per[k] != null) ? r.parts.reduce((a, p) => a + (p.per[k] || 0) * p.g / 100, 0) / tot * 100 : null;
  per.kcal = per.kcal || 0;
  for (const p of r.parts) { const f = FOOD[p.ref], w = f && fvKind(f); if (w) fvp[w] += p.g / tot * 100; }
  const one = Math.round(tot / r.portions);
  return { ref: "r:" + r.id, name: r.name, sub: r.portions > 1 ? plural(r.portions, "portions") : t("recipe1"), per, fvp, g: one,
    portions: r.portions > 1 ? [{ g: one, label: plural(1, "portions") }, { g: one * 2, label: plural(2, "portions") }, { g: Math.round(tot), label: t("wholeRecipe") }] : [{ g: Math.round(tot), label: t("wholeRecipe") }] };
}
function openRecipe(D) {
  const isNew = !D.id;
  const sh = openSheet(isNew ? t("newRecipe") : t("editRecipe"), `
    <label class="fld"><span>${t("recipeName")}</span><div class="inp"><input id="r-n" type="text" maxlength="120" value="${esc(D.name)}" placeholder="${t("recipeNamePh")}"></div></label>
    <div class="fld"><span>${t("ingredients")}</span><div class="list" id="r-l"></div></div>
    <button class="btn ghost small" id="r-add" style="justify-self:start">${IC.plus} ${t("addIngr")}</button>
    <div class="fld"><span>${t("portionsQ")}</span><div class="stepper"><button class="icon" data-ps="-1" aria-label="−1">${IC.minus}</button><b id="r-p"></b><button class="icon" data-ps="1" aria-label="+1">${IC.plus}</button></div></div>
    <div class="msg" id="r-sum"></div>`,
    isNew ? `<button class="btn" id="r-ok">${t("saveRecipe")}</button>` : `<div class="row2"><button class="btn ghost small" id="r-del" style="flex:none">${t("del")}</button><button class="btn" id="r-ok">${t("save")}</button></div>`);
  const nameEl = sh.querySelector("#r-n"), list = sh.querySelector("#r-l");
  nameEl.oninput = () => { D.name = nameEl.value; };
  const sum = () => {
    sh.querySelector("#r-p").textContent = D.portions;
    const parts = D.parts.filter(p => p.g > 0);
    if (!parts.length) { sh.querySelector("#r-sum").textContent = t("noIngr"); return; }
    const tot = parts.reduce((a, p) => a + p.g, 0), k = parts.reduce((a, p) => a + (p.per.kcal || 0) * p.g / 100, 0);
    sh.querySelector("#r-sum").textContent = t("recipeSum", { k: fmt(k), p: fmt(k / D.portions), g: fmt(tot / D.portions) });
  };
  const drawL = () => {
    list.innerHTML = D.parts.map((p, i) => `<div class="ingr"><span class="nm"><span>${esc(p.name)}</span><small>${fmt((p.per.kcal || 0) * p.g / 100)} kcal</small></span><div class="inp"><input data-ig="${i}" type="text" inputmode="decimal" autocomplete="off" min="0" max="${MAX_G}" value="${p.g}" aria-label="${t("gramsLabel")}"><em>g</em></div><button class="icon sm" data-ix="${i}" aria-label="${t("del")}">${IC.x}</button></div>`).join("");
    list.querySelectorAll("[data-ig]").forEach(inp => inp.oninput = () => { const p = D.parts[+inp.dataset.ig]; p.g = num(inp.value, 0, MAX_G, 0); inp.closest(".ingr").querySelector("small").textContent = fmt((p.per.kcal || 0) * p.g / 100) + " kcal"; sum(); });
    list.querySelectorAll("[data-ix]").forEach(b => b.onclick = () => { D.parts.splice(+b.dataset.ix, 1); drawL(); });
    sum();
  };
  drawL();
  sh.querySelectorAll("[data-ps]").forEach(b => b.onclick = () => { D.portions = clamp(D.portions + +b.dataset.ps, 1, 50); sum(); });
  sh.querySelector("#r-add").onclick = () => openSearch({ pick: (item, g) => { D.parts.push({ ref: item.ref || null, name: item.name, sub: item.sub || "", per: item.per, g }); openRecipe(D); } });
  sh.querySelector("#r-ok").onclick = () => {
    D.name = nameEl.value.trim().slice(0, 120); D.parts = D.parts.filter(p => p.g > 0);
    if (!D.name) { nameEl.focus(); return; }
    if (!D.parts.length) { sh.querySelector("#r-sum").classList.add("warn"); return; }
    const all = recipes(), r = { id: D.id || uid(), name: D.name, portions: D.portions, parts: D.parts }, i = all.findIndex(x => x.id === r.id);
    if (i >= 0) all[i] = r; else all.unshift(r);
    S.set("recipes", all); closeSheet(); renderMain(); toast(t("recipeSaved", { name: r.name }));
  };
  const del = sh.querySelector("#r-del");
  if (del) del.onclick = () => {
    const all = recipes(), i = all.findIndex(x => x.id === D.id); if (i < 0) return closeSheet();
    const [rm] = all.splice(i, 1); S.set("recipes", all); closeSheet();
    toast(t("deleted"), () => { const a = recipes(); a.splice(i, 0, rm); S.set("recipes", a); });
  };
}

/* ---------- copying and whole meals ---------- */
// Copies entries into a day (today by default) as new entries, then shows that day.
function copyTo(list, msg, k = todayKey()) {
  if (!list.length) return;
  const d = day(k), ids = [];
  for (const e of list) { const c = { ...structuredClone(e), id: uid(), ts: Date.now() }; d.items.push(c); ids.push(c.id);
    const dk = e.ref?.startsWith("dr:") && e.ref.slice(3); if (dk && DRINK[dk] && e.g) d.drinks.push({ id: uid(), k: dk, ml: Math.round(e.g), ts: c.ts, eid: c.id }); }
  saveDay(k, d); closeSheet(); cur = k; renderMain();
  toast(msg, () => { const dd = day(k); dd.items = dd.items.filter(x => !ids.includes(x.id)); dd.drinks = dd.drinks.filter(x => !ids.includes(x.eid)); saveDay(k, dd); renderMain(); });
}
function openMealMenu(m) {
  const it = day(cur).items.filter(e => e.meal === m); if (!it.length) return;
  const tot = it.reduce((a, e) => a + (e.n.kcal || 0), 0), isToday = cur === todayKey();
  const sh = openSheet(`${t("meal_" + m)} · ${fmt(tot)} kcal`, `<p class="small" style="margin:-6px 0 0">${it.map(e => esc(e.name)).join(" · ")}</p>
    <div class="menu">
      ${isToday ? "" : `<button class="mi" id="mm-copy">${IC.copy}<span><b>${t("copyToday")}</b><small>${t("copyTodayS")}</small></span></button>`}
      <button class="mi" id="mm-save">${IC.book}<span><b>${t("saveAsRecipe")}</b><small>${t("saveAsRecipeS")}</small></span></button>
      <button class="mi danger" id="mm-del">${IC.trash}<span><b>${t("delMeal")}</b></span></button>
    </div>`);
  const cp = sh.querySelector("#mm-copy"); if (cp) cp.onclick = () => copyTo(it, t("copied2"));
  sh.querySelector("#mm-save").onclick = () => {
    const parts = it.filter(e => e.per && e.g > 0).map(e => ({ ref: e.ref, name: e.name, sub: e.sub, per: e.per, g: e.g }));
    if (!parts.length) { toast(t("noGramsHere")); return; }
    if (parts.length < it.length) toast(t("skippedQuick"));
    openRecipe({ name: it.length === 1 ? it[0].name : t("meal_" + m), portions: 1, parts });
  };
  sh.querySelector("#mm-del").onclick = () => {
    const d = day(cur), before = d.items.slice(), drBefore = d.drinks.slice(), gone = new Set(d.items.filter(e => e.meal === m).map(e => e.id));
    d.items = d.items.filter(e => e.meal !== m); d.drinks = d.drinks.filter(x => !gone.has(x.eid)); saveDay(cur, d); closeSheet(); renderMain();
    const k = cur; toast(t("mealDeleted"), () => { const dd = day(k); dd.items = before; dd.drinks = drBefore; saveDay(k, dd); renderMain(); });
  };
}

/* ---------- shopping list ---------- */
const shop = () => { const s = S.get("shop", []); return Array.isArray(s) ? s.filter(isObj).map(x => ({ id: String(x.id || uid()), name: String(x.name ?? "").trim().slice(0, 120), done: x.done === true })).filter(x => x.name) : []; };
function openShop() {
  const sh = openSheet(t("shopT"), `<div class="row2"><div class="inp"><input id="sh-in" type="text" maxlength="120" placeholder="${t("shopPh")}" enterkeyhint="done"></div><button class="btn small" id="sh-add">${t("add")}</button></div><div id="sh-l" class="list"></div><div class="row2 wrap" id="sh-f"></div>`);
  const inp = sh.querySelector("#sh-in"), box = sh.querySelector("#sh-l"), foot = sh.querySelector("#sh-f");
  const draw = () => {
    const all = shop();
    box.innerHTML = all.length ? all.map(x => `<button class="si ${x.done ? "done" : ""}" data-si="${x.id}" aria-pressed="${x.done}"><span class="cb">${x.done ? IC.check : ""}</span><span class="nm"><span>${esc(x.name)}</span></span></button>`).join("") : `<p class="small">${t("shopEmpty")}</p>`;
    foot.innerHTML = all.length ? `${all.some(x => x.done) ? `<button class="btn ghost small" id="sh-clr">${t("shopClear")}</button>` : ""}<button class="btn ghost small" id="sh-share">${IC.share} ${t("shopShare")}</button>` : "";
    box.querySelectorAll("[data-si]").forEach(b => b.onclick = () => { const a = shop(), x = a.find(y => y.id === b.dataset.si); if (x) x.done = !x.done; S.set("shop", a); draw(); });
    const clr = foot.querySelector("#sh-clr"); if (clr) clr.onclick = () => { const a = shop(); S.set("shop", a.filter(x => !x.done)); draw(); toast(t("deleted"), () => { S.set("shop", a); draw(); }); };
    const shr = foot.querySelector("#sh-share"); if (shr) shr.onclick = async () => {
      const text = t("shopT") + ":\n" + shop().filter(x => !x.done).map(x => "• " + x.name).join("\n");
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast(t("copied")); } } catch (_) {}
    };
  };
  const add = () => { const v = inp.value.trim().slice(0, 120); if (!v) { inp.focus(); return; } S.set("shop", [...shop(), { id: uid(), name: v, done: false }]); inp.value = ""; draw(); inp.focus(); };
  sh.querySelector("#sh-add").onclick = add; inp.onkeydown = e => { if (e.key === "Enter") add(); };
  draw();
}

/* ---------- backup, moving to another phone, spreadsheet ---------- */
// Everything except the backup code: a backup file shouldn't carry the key to the other backup.
const ownData = () => { const d = S.dump(); delete d.cloud; return d; };
const backupBlob = () => new Blob([JSON.stringify({ app: "sousto", v: 1, exported: new Date().toString(), data: ownData() }, null, 1)], { type: "application/json" });

/* ---------- backup with a code (js/cloud.js) ----------
   On: the code lives on this phone ("cloud" key) and an encrypted copy goes to the server at most every
   12 hours while the app is open, only when something changed (and at least once a month, so it isn't
   deleted after 400 days). On a new phone: "I have a backup code" brings everything back. */
const cloud = () => { const c = S.get("cloud", null); return isObj(c) && typeof c.code === "string" && C.readCode(c.code) ? c : null; };
let cloudBusy = false;
async function cloudSync(force) {
  const c = cloud(); if (!c || cloudBusy || !ST.onboarded) return false;
  if (!force && Date.now() - Math.max(c.last || 0, c.checked || 0) < 12 * 36e5) return false;
  cloudBusy = true;
  try {
    const data = Object.fromEntries(Object.entries(ownData()).filter(([k]) => !k.startsWith("ph:"))), h = await C.hashText(JSON.stringify(data));
    if (!force && h === c.h && Date.now() - (c.last || 0) < 30 * 864e5) { S.set("cloud", { ...c, checked: Date.now() }); return false; }
    const r = await C.put(PUSH_URL + "/bk", c.code, JSON.stringify({ app: "sousto", v: 1, exported: new Date().toString(), data }));
    if (cloud()?.code === c.code) S.set("cloud", { ...cloud(), last: r.updated || Date.now(), checked: Date.now(), h });
    return true;
  } catch (e) { if (force) throw e; return false; }
  finally { cloudBusy = false; }
}
const bkErr = e => t(e?.status === 404 ? "bkNone" : e?.message === "decrypt" ? "bkBad" : e?.status === 429 ? "bkLimit" : e?.status === 507 ? "bkFull" : "bkNet");
function bkWhen(ms) {
  if (!ms) return t("bkNever");
  const d = new Date(ms), lc = getLang() === "cs" ? "cs-CZ" : "en-GB", tm = d.toLocaleTimeString(lc, { hour: "2-digit", minute: "2-digit" });
  return t("bkLast", { when: S.dayKey(d) === todayKey() ? t("today").toLowerCase() + " " + tm : d.toLocaleDateString(lc, { day: "numeric", month: "long" }) + " " + tm });
}
function bkHTML() {
  const c = cloud();
  if (!c) return `<p class="small" style="margin:0">${t("bkIntro")}</p><button class="btn small" id="bk-on">${t("bkOn")}</button><button class="btn ghost small" id="bk-rest">${t("bkHave")}</button>`;
  return `<p class="small" style="margin:0"><b>${t("bkIsOn")}</b> ${esc(bkWhen(c.last))}</p>
    <div class="row2 wrap"><button class="btn ghost small" id="bk-now">${t("bkNow")}</button><button class="btn ghost small" id="bk-code">${t("bkShow")}</button></div>
    <button class="btn ghost small" id="bk-off" style="color:var(--rast)">${t("bkOff")}</button>`;
}
function bindBk(sh, before) {
  const box = sh.querySelector("#bkg"); if (!box) return;
  const draw = () => { box.querySelector(".bkb").innerHTML = bkHTML(); bindBk(sh, before); };
  const q = id => box.querySelector(id);
  if (q("#bk-on")) q("#bk-on").onclick = () => { before(); showCode(C.newCode(), true); };
  if (q("#bk-rest")) q("#bk-rest").onclick = () => { before(); openRestore(); };
  if (q("#bk-code")) q("#bk-code").onclick = () => { before(); showCode(cloud().code, false); };
  if (q("#bk-now")) q("#bk-now").onclick = async () => {
    const b = q("#bk-now"); b.disabled = true;
    try { await cloudSync(true); toast(t("bkSaved")); draw(); } catch (e) { toast(bkErr(e)); b.disabled = false; }
  };
  const off = q("#bk-off");
  if (off) off.onclick = async () => {
    if (!off.dataset.armed) { off.dataset.armed = "1"; off.textContent = t("bkOffQ"); off.classList.remove("ghost"); off.classList.add("ras"); off.style.color = ""; return; }
    off.disabled = true;
    try { await C.del(PUSH_URL + "/bk", cloud().code); S.del("cloud"); draw(); toast(t("bkOffDone")); }
    catch (e) { off.disabled = false; toast(bkErr(e)); }
  };
}
// The code, big, to write down. The first time, the backup starts only once they say they have it.
function showCode(code, first) {
  const sh = openSheet(t("bkCodeT"), `<p class="sub" style="margin:0">${t(first ? "bkCodeS1" : "bkCodeS")}</p>
    <div class="bkcode" id="bk-c">${esc(code)}</div>
    <div class="row2 wrap"><button class="btn ghost small" id="bk-copy">${t("bkCopy")}</button>${navigator.share ? `<button class="btn ghost small" id="bk-share">${t("bkSave")}</button>` : ""}</div>
    <div class="msg warn">${t("bkLose")}</div>`,
    `<button class="btn" id="bk-go">${t(first ? "bkGo" : "done")}</button>`);
  sh.querySelector("#bk-copy").onclick = async () => { try { await navigator.clipboard.writeText(code); toast(t("bkCopied")); } catch (_) { getSelection().selectAllChildren(sh.querySelector("#bk-c")); } };
  const shr = sh.querySelector("#bk-share"); if (shr) shr.onclick = () => navigator.share({ text: t("bkShareTxt", { code }) }).catch(() => {});
  sh.querySelector("#bk-go").onclick = () => {
    closeSheet();
    if (!first) return;
    S.set("cloud", { code, last: 0, h: "" });
    if (pageEl) { pageEl.querySelector("#bkg .bkb").innerHTML = bkHTML(); bindBk(pageEl, () => {}); }
    toast(t("bkOnDone"));
    cloudSync(true).then(() => toast(t("bkSaved"))).catch(e => toast(bkErr(e) + " " + t("bkLater")));
  };
}
function openRestore() {
  const has = S.keys().some(k => /^d:/.test(k));
  const sh = openSheet(t("bkRestT"), `<p class="sub" style="margin:0">${t("bkRestS")}</p>
    <label class="fld"><span>${t("bkCodeL")}</span><div class="inp"><input id="bk-in" type="text" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX" style="font-family:ui-monospace,Menlo,monospace"></div></label>
    <p class="small" id="bk-msg" role="status" style="margin:0"></p>${has ? `<div class="msg warn">${t("bkRestWarn")}</div>` : ""}`,
    `<button class="btn" id="bk-get">${t("bkRestB")}</button>`);
  const inp = sh.querySelector("#bk-in"), msg = sh.querySelector("#bk-msg"), btn = sh.querySelector("#bk-get");
  const go = async () => {
    const code = C.readCode(inp.value);
    if (!code) { msg.textContent = t("bkBad"); inp.focus(); return; }
    btn.disabled = true; msg.textContent = t("bkLoading");
    try {
      const r = await C.get(PUSH_URL + "/bk", code), j = JSON.parse(r.text);
      if (!isObj(j) || j.app !== "sousto" || !isObj(j.data)) throw new Error("decrypt");
      S.restore(j.data); S.set("cloud", { code: C.fmtCode(code), last: r.updated || Date.now(), checked: Date.now(), h: "" });
      ST = loadST(); applyTheme(); if (ST.lang) setLang(ST.lang);
      ob = null; cur = S.dayKey(new Date()); closeAll(); render(); toast(t("bkRestored"));
    } catch (e) { btn.disabled = false; msg.textContent = bkErr(e); }
  };
  btn.onclick = go; inp.onkeydown = e => { if (e.key === "Enter") go(); };
  setTimeout(() => inp.focus(), 300);
}
async function sendBackup() {
  const name = `sousto-${todayKey()}.json`, file = new File([backupBlob()], name, { type: "application/json" });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Sousto" }); return; } } catch (e) { if (e?.name === "AbortError") return; }
  download(file, name);
}
// One row per entry, plus water and weight. Czech spreadsheets want ; and a decimal comma.
function exportCSV() {
  const cs = getLang() === "cs", sep = cs ? ";" : ",";
  const n = v => v == null ? "" : String(Math.round(v * 10) / 10).replace(".", cs ? "," : ".");
  const q = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[";,\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ["date", "type", "meal", "name", "grams", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sugar_g", "salt_g", "water_ml", "weight_kg"];
  const out = [head], w = weights();
  const ks = [...new Set([...S.keys().filter(k => /^d:\d{4}-\d{2}-\d{2}$/.test(k)).map(k => k.slice(2)), ...Object.keys(w)])].sort();
  for (const k of ks) {
    const d = day(k);
    for (const e of d.items) out.push([k, "food", t("meal_" + e.meal), e.name, n(e.g), n(e.n.kcal), n(e.n.p), n(e.n.c), n(e.n.f), n(e.n.fib), n(e.n.sug), n(e.n.salt), "", ""]);
    if (d.water) out.push([k, "drink", "", t("dr_water"), "", "", "", "", "", "", "", "", d.water, ""]);
    for (const x of d.drinks) out.push([k, "drink", "", drinkName(x.k), "", "", "", "", "", "", "", "", x.ml, ""]);
    if (w[k] != null) out.push([k, "weight", "", "", "", "", "", "", "", "", "", "", "", n(w[k])]);
  }
  download(new Blob(["\ufeff" + out.map(r => r.map(q).join(sep)).join("\r\n")], { type: "text/csv;charset=utf-8" }), `sousto-${todayKey()}.csv`);
}

/* ---------- reminders (push) ---------- */
// A tiny server (push/worker.js, on Cloudflare) knows only where to send a push and at what times.
// The push says only which reminder it is; sw.js writes the text from the summary below, on the phone.
const PUSH_URL = "https://sousto-push.hrot.workers.dev";
const VAPID = "BJRTUodasPrm-HMsTvBh8cD5dMdTaGjNJXOS6MCgWdgytATGf6R2LFEiJ5BfbM2p_iqcEFnBAM_nDWZofVN3uDM";
const pushOK = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const pushWhy = () => isIOS && !standalone() ? "remIOS" : !pushOK() ? "remNo" : "";
const u8 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0));
// What the service worker needs to word a reminder, kept fresh whenever the main screen draws.
function pushSummary() {
  if (!ST.rem.on) return;
  const k = todayKey(), d = day(k), s = sumDay(k);
  S.set("push", { day: k, lang: getLang(), left: Math.round(goalKcal(k) - s.kcal), goal: goalKcal(k), meals: [...new Set(d.items.map(e => e.meal))], h: hydration(d), hGoal: waterGoal(k), u: ST.units, wk: weekSummary() });
}
// The last 7 days (today included) for the Sunday summary: days with something logged, their average
// against the goal, and how the weight moved (latest weigh-in this week against the one before).
function weekSummary() {
  const now = new Date(), keys = Array.from({ length: 7 }, (_, i) => S.dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)));
  const logged = keys.filter(k => day(k).items.length);
  const avg = logged.length ? Math.round(logged.reduce((a, k) => a + sumDay(k).kcal, 0) / logged.length) : 0;
  const goal = logged.length ? Math.round(logged.reduce((a, k) => a + goalKcal(k), 0) / logged.length) : goalKcal(keys[0]);
  const w = wList(), lastWk = w.filter(x => x.k >= keys[6]).pop(), before = w.filter(x => x.k < keys[6]).pop();
  return { n: logged.length, avg, goal, dkg: lastWk && before ? Math.round((lastWk.v - before.v) * 10) / 10 : null };
}
async function remSync(fresh) {
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(VAPID) });
  const r = await fetch(PUSH_URL + "/sub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    sub: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: getLang(),
    rem: ST.rem.list.filter(x => x.on).map(x => ({ k: x.k, t: x.t, d: "d" in x ? x.d : undefined })) }) });
  if (!r.ok) throw new Error("sync " + r.status);
  try { localStorage.setItem("sousto-rem", todayKey()); } catch (_) {}
  pushSummary();
  return sub;
}
async function remOff() {
  try { const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) { await fetch(PUSH_URL + "/unsub", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON() }) }).catch(() => {}); await sub.unsubscribe(); } } catch (_) {}
}
// Once a day, quietly: the phone may have renewed or dropped the subscription.
function remDaily() {
  if (!ST.rem.on || !pushOK()) return;
  if (Notification.permission === "denied") { ST.rem.on = false; saveST(); return; }
  let last = ""; try { last = localStorage.getItem("sousto-rem") || ""; } catch (_) {}
  if (last !== todayKey() && Notification.permission === "granted") remSync().catch(() => {});
}
let remT = 0;
const remLater = () => { clearTimeout(remT); remT = setTimeout(() => remSync().catch(() => toast(t("remFail"))), 700); };
const REM_LABEL = x => t("rem_" + x.k);
function remHTML() {
  const why = pushWhy();
  if (why) return `<p class="small" style="margin:0">${t("remIntro")}</p><div class="msg">${t(why)}</div>`;
  if (!ST.rem.on) return `<p class="small" style="margin:0">${t("remIntro")}</p><button class="btn small" id="rem-on" style="justify-self:start">${t("remOn")}</button>`;
  const days = [1, 2, 3, 4, 5, 6, 0], lc = getLang() === "cs" ? "cs-CZ" : "en-GB";
  const dn = d => new Date(2024, 0, 7 + d).toLocaleDateString(lc, { weekday: "long" });
  return `<div class="rems">${ST.rem.list.map((x, i) => `<div class="remrow"><button class="tgl" data-ri="${i}" role="switch" aria-checked="${x.on}" aria-label="${esc(REM_LABEL(x))}"><i></i></button><span>${esc(REM_LABEL(x))}</span>
    ${"d" in x ? `<select data-rd="${i}" aria-label="${t("remDay")}">${days.map(d => `<option value="${d}" ${d === x.d ? "selected" : ""}>${esc(dn(d))}</option>`).join("")}</select>` : ""}<input type="time" data-rt="${i}" value="${x.t}" aria-label="${esc(REM_LABEL(x))}"></div>`).join("")}</div>
    <p class="small" style="margin:0">${t("remNote")}</p>
    <div class="row2 wrap"><button class="btn ghost small" id="rem-test">${t("remTest")}</button><button class="btn ghost small" id="rem-off">${t("remOffB")}</button></div>`;
}
function bindRem(sh) {
  const box = sh.querySelector("#remg"); if (!box) return;
  const draw = () => { box.querySelector(".remb").innerHTML = remHTML(); bindRem(sh); };
  const on = box.querySelector("#rem-on");
  if (on) on.onclick = async () => {
    on.disabled = true;
    try {
      const p = await Notification.requestPermission();
      if (p !== "granted") { on.disabled = false; return toast(t("remDenied")); }
      ST.rem.on = true; await remSync(); saveST(); draw(); toast(t("remOnDone"));
    } catch (_) { ST.rem.on = false; on.disabled = false; toast(t("remFail")); }
  };
  box.querySelectorAll("[data-ri]").forEach(b => b.onclick = () => { const x = ST.rem.list[+b.dataset.ri]; x.on = !x.on; b.setAttribute("aria-checked", x.on); saveST(); remLater(); });
  box.querySelectorAll("[data-rt]").forEach(inp => inp.onchange = () => { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(inp.value)) { ST.rem.list[+inp.dataset.rt].t = inp.value; saveST(); remLater(); } });
  box.querySelectorAll("[data-rd]").forEach(s => s.onchange = () => { ST.rem.list[+s.dataset.rd].d = +s.value; saveST(); remLater(); });
  const tb = box.querySelector("#rem-test");
  if (tb) tb.onclick = async () => {
    tb.disabled = true;
    try { const sub = await remSync(); const r = await fetch(PUSH_URL + "/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sub: sub.toJSON() }) }); if (!r.ok) throw 0; toast(t("remTestSent")); }
    catch (_) { toast(t("remFail")); }
    setTimeout(() => { tb.disabled = false; }, 4000);
  };
  const off = box.querySelector("#rem-off");
  if (off) off.onclick = async () => { ST.rem.on = false; saveST(); draw(); await remOff(); toast(t("remOffDone")); };
}
// Taps on a reminder open the right place: #go=drinks or #go=weight, or a message from sw.js when the app is already open.
// The same links work for the shortcuts on the app icon (Android): #go=water adds a glass of water to today,
// #go=scan, #go=search and #go=quick open those screens.
const GO = /^#go=(drinks|weight|water|scan|search|quick)$/;
function goTo(where) {
  if (!ST.onboarded) return;
  if (where !== "weight" && pageEl) closePage(true);
  const today = S.dayKey(new Date());
  if (where !== "weight" && cur !== today) { cur = today; closeSheet(true); renderMain(); }
  ({ drinks: openDrinks, weight: openProgress, water: () => addDrink("water", imp() ? defMl("water") : GLASS), scan: openScan, search: () => openSearch({ focus: true }), quick: () => openQuick() })[where]?.();
}
function goFromHash() {
  // From the "Kolik kalorií má…" pages (kalorie/): #food=b:roll opens that food ready to log.
  const fd = location.hash.match(/^#food=(b(?::|%3A)[a-z0-9-]+)$/i);
  if (fd) {
    history.replaceState(null, "", location.pathname + location.search);
    const f = FOODS.find(x => x.id === decodeURIComponent(fd[1]));
    if (f && ST.onboarded) { closeSheet(true); closePage(true); cur = S.dayKey(new Date()); renderMain(); setTimeout(() => openAmount(foodItem(f)), 400); }
    return;
  }
  // From a restaurant page (kalorie/): #food=c:mc-big-mac opens that item, once the chains' file is loaded.
  const cf = location.hash.match(/^#food=c(?::|%3A)([a-z0-9-]+)$/i);
  if (cf) {
    history.replaceState(null, "", location.pathname + location.search);
    if (ST.onboarded) loadChains().then(() => { const r = chainRow(cf[1]); if (r) { closeSheet(true); closePage(true); cur = S.dayKey(new Date()); renderMain(); setTimeout(() => openAmount(chainItem(r, getLang(), t("portionWord"))), 400); } });
    return;
  }
  // From a product page (kalorie/): #code=5449000000996 opens that product, from the app's own list or Open Food Facts.
  const cd = location.hash.match(/^#code=(\d{8,14})$/);
  if (cd) {
    history.replaceState(null, "", location.pathname + location.search);
    if (ST.onboarded && validEAN(cd[1])) { closeSheet(true); closePage(true); cur = S.dayKey(new Date()); renderMain(); setTimeout(() => handleCode(cd[1], s => toast(s)), 400); }
    return;
  }
  // Shared into Sousto from another app (Android): a photo, a Panev recipe, a barcode or any text.
  const sh = location.hash.match(/^#share=(photo|t\.(.*))$/s);
  if (sh) {
    history.replaceState(null, "", location.pathname + location.search);
    if (ST.onboarded) fromShare(sh[1] === "photo" ? null : decodeURIComponent(sh[2] || ""));
    return;
  }
  const go = location.hash.match(GO); if (!go) return;
  history.replaceState(null, "", location.pathname + location.search);
  closeSheet(true); setTimeout(() => goTo(go[1]), 400);
}
addEventListener("hashchange", goFromHash);
async function fromShare(text) {
  closeSheet(true); closePage(true); cur = S.dayKey(new Date()); renderMain();
  await new Promise(r => setTimeout(r, 400));
  if (text == null) {
    const c = await caches.open("share-in"), res = await c.match("./__shared-photo"); await c.delete("./__shared-photo");
    if (!res) return;
    const f = await res.blob();
    // A barcode in the photo opens the product; no barcode: it's probably the label, read it.
    return photoCode(f, s => toast(s), () => {}, () => openProductForm({}, false, f));
  }
  if (RECIPE_RE.test(text)) { const r = await readRecipeLink(text); return r ? openPanev(r) : toast(t("panevBad")); }
  // A barcode: typed digits, or an Open Food Facts link to a product.
  const code = (text.match(/openfoodfacts\.org\/(?:[a-z-]+\/)?(?:product|produit|produkt)\/(\d{8,14})/i) || text.match(/(?<!\d)(\d{8,14})(?!\d)/) || [])[1];
  if (code && validEAN(code)) return handleCode(code, s => toast(s));
  // Anything else: look it up as a food (a link alone has nothing to search for).
  const q = text.replace(/https?:\/\/\S+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  openSearch({ q });
}
// A small mark on the app icon while nothing is logged today (Badging API; on iPhone it needs notifications allowed).
const badgeLit = () => "setAppBadge" in navigator && ST.onboarded && ST.badge && (d => !d.items.length && !(d.drinks || []).length)(day(S.dayKey(new Date())));
// "Left today" as a quiet notification that stays in the shade and changes as you log (Android, computers).
// A web app can't put a widget on the home screen, so this is the nearest thing. Off until switched on.
let leftLast = "";
async function updLeft(force) {
  try {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) return;
    const reg = await navigator.serviceWorker.getRegistration(); if (!reg) return;
    if (!ST.leftN || Notification.permission !== "granted" || !ST.onboarded) { if (leftLast || force) { (await reg.getNotifications({ tag: "left" })).forEach(n => n.close()); leftLast = ""; } return; }
    const k = todayKey(), sum = sumDay(k), goal = goalKcal(k), left = Math.round(goal - sum.kcal);
    const title = left >= 0 ? t("leftNT", { n: fmt(left) }) : t("leftNO", { n: fmt(-left) });
    const body = [t("leftNB", { a: fmt(sum.kcal), b: fmt(goal) })].concat(tracked(ST.track).includes("p") ? [t("leftNP", { a: fmt(sum.p), b: fmt(goalOf(k, "p")) })] : []).join(" · ");
    if (!force && title + body === leftLast) return;
    leftLast = title + body;
    await reg.showNotification(title, { tag: "left", body, silent: true, renotify: false, icon: "icons/icon-192.png", badge: "icons/favicon-64.png", data: { go: "" } });
  } catch (_) {}
}
function updBadge() {
  updLeft();
  if (!("setAppBadge" in navigator)) return;
  (badgeLit() ? navigator.setAppBadge(1) : navigator.clearAppBadge()).catch(() => {});
}
// The bell: what the mark on the icon means and how to switch it off, and the reminders, in one place.
function openNotif() {
  const has = "setAppBadge" in navigator;
  const badgeBox = () => `<div class="msg">${t(badgeLit() ? "notifLit" : ST.badge ? "notifClear" : "notifOff")}</div>
      <div class="offrow"><button class="tgl" id="nt-badge" role="switch" aria-checked="${ST.badge}" aria-labelledby="nt-bl"><i></i></button><span><b id="nt-bl">${t("badgeOn")}</b></span></div>
      ${badgeLit() ? `<button class="btn small" id="nt-log" style="justify-self:start">${t("notifLog")}</button>` : ""}`;
  const sh = openSheet(t("notifT"), `
    ${has ? `<div class="setgrp" id="ntb"><h3>${t("badgeT")}</h3><div class="ntbb" style="display:grid;gap:10px">${badgeBox()}</div></div>` : ""}
    ${"Notification" in window && "serviceWorker" in navigator ? `<div class="setgrp" id="lefg"><h3>${t("leftT")}</h3><p class="small" style="margin:0">${t("leftS")}</p>
      <div class="offrow"><button class="tgl" id="nt-left" role="switch" aria-checked="${ST.leftN}" aria-labelledby="nt-ll"><i></i></button><span><b id="nt-ll">${t("leftOn")}</b></span></div><p class="small" id="nt-lm" style="margin:0"></p></div>` : ""}
    <div class="setgrp" id="remg"><h3>${t("remT")}</h3><div class="remb" style="display:grid;gap:10px">${remHTML()}</div></div>`);
  const lt = sh.querySelector("#nt-left");
  if (lt) lt.onclick = async () => {
    const m = sh.querySelector("#nt-lm"); m.textContent = "";
    if (!ST.leftN) { const p = Notification.permission === "default" ? await Notification.requestPermission().catch(() => "denied") : Notification.permission; if (p !== "granted") { m.textContent = t("leftDenied"); return; } }
    ST.leftN = !ST.leftN; saveST(); lt.setAttribute("aria-checked", ST.leftN); updLeft(true);
  };
  const bindB = () => {
    const tg = sh.querySelector("#nt-badge"); if (!tg) return;
    tg.onclick = () => { ST.badge = !ST.badge; saveST(); updBadge(); sh.querySelector(".ntbb").innerHTML = badgeBox(); bindB(); renderMain(); };
    const lg = sh.querySelector("#nt-log"); if (lg) lg.onclick = () => { closeSheet(true); openSearch(); };
  };
  bindB(); bindRem(sh);
}

/* settings */
// One row per thing: its pictogram, what it's set to, and a tap opens it in place. Everything saves by itself.
function openSettings(open = "", top = 0) {
  const b = ST.body, cs = getLang() === "cs";
  const sel = (id, vals, cur, lab) => `<div class="inp"><select id="${id}">${vals.map(v => `<option value="${v}" ${v == cur ? "selected" : ""}>${esc(lab(v))}</option>`).join("")}</select></div>`;
  const VAL = {
    lang: () => cs ? "Čeština" : "English", look: () => t("th_" + ST.theme), units: () => t("u_" + ST.units),
    tgs: () => `${fmt(ST.kcal.rest)} / ${fmt(ST.kcal.train)} kcal`, track: () => t("trk_" + ST.track),
    prof: () => `${t("goal_" + ST.goal)} · ${fmtW(ST.body.weight)}`, eat: () => [t("diet_" + ST.diet), ...ST.emph.map(v => t("emph_" + v))].join(" · "),
    water: () => ST.waterMode === "off" ? t("w_off") : fmtVL(waterGoal(todayKey())), rem: () => t(ST.rem.on ? "onW" : "offW"), badge: () => t(ST.badge ? "onW" : "offW"),
    bk: () => t(cloud() ? "onW" : "offW"), panev: () => t(ST.panev ? "onW" : "offW"), data: () => t("dataS"), inst: () => t("instS")
  };
  const row = (k, icon, c, title, body, id = "") => `<details class="srow" name="set" data-row="${k}" ${id ? `id="${id}"` : ""} ${open === k ? "open" : ""}><summary>${tile(icon, c)}<span class="st"><b>${title}</b><small data-val="${k}">${esc(VAL[k]())}</small></span>${IC.right}</summary><div class="bd">${body}</div></details>`;
  const pill = (at, vals, cur, lab) => `<div class="pills">${vals.map(v => `<button class="pill" ${at}="${v}" aria-pressed="${cur === v}">${lab(v)}</button>`).join("")}</div>`;
  const sh = openPage("set", { title: t("settings"), icon: "sliders", color: "blu", fill: .55 }, `
    <h2 class="sgh">${t("setYou")}</h2><div class="sets">
    ${row("tgs", "target", "pis", t("targets"), `<div id="tgs" style="display:grid;gap:12px"></div>`)}
    ${row("prof", "person", "man", t("profile"), `${pill("data-goal", ["lose", "keep", "gain"], ST.goal, v => t("goal_" + v))}
      ${pill("data-sx", ["m", "f", "x"], b.sex, v => t("sex_" + v))}
      ${bodyFields(b)}
      <label class="fld"><span>${t("obMoveT")}</span>${sel("s-act", [1, 2, 3, 4], b.act, v => t("act_" + v))}</label>
      <label class="fld"><span>${t("obTrainT")}</span>${sel("s-wk", [0, 1, 2, 3], b.wk, v => t("wk_" + v))}</label>
      <div class="tg"><label class="fld"><span>${t("ttype")}</span>${sel("s-type", ["gym", "cardio", "mixed", "sport"], b.type, v => t("type_" + v))}</label>
      <label class="fld"><span>${t("tdur")}</span>${sel("s-dur", [30, 45, 60, 90], b.dur, v => v + " " + t("min"))}</label></div>`, "prof")}
    ${row("eat", "omni", "ras", t("eatStyle"), `${pill("data-diet", DIETS, ST.diet, v => t("diet_" + v))}${emphHTML(ST.emph)}`, "eat")}
    ${row("track", "macros", "blu", t("tracking"), pill("data-tr", ["kcal", "protein", "macros", "all"], ST.track, v => t("trk_" + v)))}
    ${row("water", "drop", "wat", t("water"), `<div class="pills">${["auto", "custom", "off"].map(v => `<button class="pill" data-wm="${v}" aria-pressed="${ST.waterMode === v}">${v === "auto" ? `${t("wAuto")} · <span id="w-auto"></span>` : t("w_" + v)}</button>`).join("")}</div>
      <label class="fld ${ST.waterMode === "custom" ? "" : "hide"}" id="w-cust"><span>${t("wGoal")}</span><div class="inp"><input id="w-goal" type="text" inputmode="decimal" autocomplete="off" step="${ST.units === "us" ? 1 : 0.1}" value="${volIn(ST.water)}"><em>${volU()}</em></div></label>
      <p class="small" style="margin:0" id="w-note"></p>`)}</div>
    <h2 class="sgh">${t("setApp")}</h2><div class="sets">
    ${row("rem", "bell", "ras", t("remT"), `<div class="remb" style="display:grid;gap:10px">${remHTML()}</div>`, "remg")}
    ${"setAppBadge" in navigator ? row("badge", "one", "man", t("badgeT"), `<div class="offrow"><button class="tgl" id="badge" role="switch" aria-checked="${ST.badge}" aria-labelledby="badge-l"><i></i></button><span><b id="badge-l">${t("badgeOn")}</b><small>${t(isIOS ? "badgeSi" : "badgeS")}</small></span></div>`) : ""}
    ${row("lang", "globe", "wat", t("language"), `<div class="seg wide" role="group"><button data-l="en" aria-pressed="${!cs}">English</button><button data-l="cs" aria-pressed="${cs}">Čeština</button></div>`)}
    ${row("look", "look", "blk", t("look"), `<div class="seg wide" role="group" aria-label="${t("look")}">${THEMES.map(v => `<button data-th="${v}" aria-pressed="${ST.theme === v}">${t("th_" + v)}</button>`).join("")}</div>`)}
    ${row("units", "ruler", "pis", t("units"), `<div class="seg wide" role="group" aria-label="${t("units")}">${UNITS.map(u => `<button data-un="${u}" aria-pressed="${ST.units === u}">${t("u_" + u)}</button>`).join("")}</div><p class="small" style="margin:0">${t("u_" + ST.units + "_d")}</p>`)}
    ${standalone() ? "" : row("inst", "phone", "blu", t("installAgain"), `<div class="guide" id="guide"></div>${installEvt ? `<button class="btn ras small" id="inst">${t("installNow")}</button>` : ""}`)}</div>
    <h2 class="sgh">${t("data")}</h2><div class="sets">
    ${row("bk", "cloud", "wat", t("bkT"), `<div class="bkb" style="display:grid;gap:10px">${bkHTML()}</div>`, "bkg")}
    ${row("data", "data", "man", t("dataT"), `<p class="small" style="margin:0">${t("privacy")}</p>
      <button class="btn ghost small" id="exp">${t("exportD")}</button>
      <label class="btn ghost small" style="cursor:pointer">${t("importD")}<input id="imp" type="file" accept="application/json,.json" class="hide"></label>
      <button class="btn ghost small" id="send">${t("transfer")}</button><p class="small" style="margin:-4px 0 0">${t("transferS")}</p>
      <button class="btn ghost small" id="csv">${t("csv")}</button>
      <button class="btn ghost small" id="wipe" style="color:var(--rast)">${t("wipe")}</button>`)}
    ${row("panev", "link", "ras", t("panevSet"), `<div class="offrow"><button class="tgl" id="s-pv" role="switch" aria-checked="${ST.panev}" aria-labelledby="s-pvl"><i></i></button><span><b id="s-pvl">${t("panevSet")}</b><small>${t(isAndroid ? "panevSetA" : "panevSetS")}</small></span></div>`)}</div>
    ${creditsHTML()}<p class="small">${verHTML()}<br>${t("offAttr")}<br><a href="./kalorie/" target="_blank" rel="noopener">${t("calPages")}</a></p>`);
  sh.scrollTop = top;
  bindSupport(sh);
  const readProfile = () => {
    readBody(sh, ST.body);
    ST.body.act = +sh.querySelector("#s-act").value; ST.body.wk = +sh.querySelector("#s-wk").value;
    ST.body.type = sh.querySelector("#s-type").value; ST.body.dur = +sh.querySelector("#s-dur").value;
  };
  const readAll = () => { readProfile(); if (ST.auto) applyAuto(); else readTargets(sh, ST); };
  const drawTg = () => {
    const box = sh.querySelector("#tgs");
    box.innerHTML = ST.auto
      ? `<p class="small" style="margin:0">${t("autoNote")}</p>${resultHTML(estimate(ST.body, ST.goal, ST.diet, ST.emph, ST.adj), ST.track, ST.body, ST.goal, ST.diet, ST.emph)}<button class="link" id="tg-man" style="justify-self:start">${t("adjust")}</button>`
      : `${targetFields(ST, ST.track)}<button class="link" id="tg-auto" style="justify-self:start">${t("autoBack")}</button>`;
    const m = box.querySelector("#tg-man"), a = box.querySelector("#tg-auto");
    if (m) m.onclick = () => { readProfile(); applyAuto(); ST.auto = false; drawTg(); };
    if (a) a.onclick = () => { ST.auto = true; readProfile(); applyAuto(); drawTg(); };
  };
  drawTg();
  // Whatever changes is saved right away; the rows show the new value. Fields count once they're left.
  const vals = () => sh.querySelectorAll("[data-val]").forEach(x => { x.textContent = VAL[x.dataset.val](); });
  const commit = () => { readAll(); readW(); if (ST.body.weight !== w0) { w0 = ST.body.weight; logWeight(w0); } saveST(); };
  const soon = () => setTimeout(() => { if (pageEl === sh) { commit(); vals(); } });
  sh.addEventListener("change", soon); sh.addEventListener("click", e => { if (!e.target.closest("input")) soon(); });
  pageLeave = commit;
  const again = k => { pageLeave = null; renderMain(); openSettings(k, sh.scrollTop); };
  // Details change the automatic numbers live.
  const live = () => { if (ST.auto) { readProfile(); applyAuto(); drawTg(); } };
  sh.querySelector("#prof").addEventListener("input", live);
  sh.querySelector("#prof").addEventListener("change", live);
  sh.querySelectorAll("[data-l]").forEach(x => x.onclick = () => { readAll(); setLang(x.dataset.l); ST.lang = x.dataset.l; saveST(); if (ST.rem.on) remLater(); again("lang"); });
  sh.querySelectorAll("[data-th]").forEach(x => x.onclick = () => { ST.theme = x.dataset.th; saveST(); applyTheme(); sh.querySelectorAll("[data-th]").forEach(y => y.setAttribute("aria-pressed", y === x)); });
  sh.querySelectorAll("[data-un]").forEach(x => x.onclick = () => { if (x.dataset.un === ST.units) return; readAll(); readW(); if (ST.body.weight !== w0) logWeight(ST.body.weight); ST.units = x.dataset.un; saveST(); if (ST.rem.on) remLater(); again("units"); });
  sh.querySelectorAll("[data-tr]").forEach(x => x.onclick = () => { readAll(); ST.track = x.dataset.tr; sh.querySelectorAll("[data-tr]").forEach(y => y.setAttribute("aria-pressed", y === x)); drawTg(); });
  sh.querySelectorAll("[data-goal]").forEach(x => x.onclick = () => { readAll(); ST.goal = x.dataset.goal; sh.querySelectorAll("[data-goal]").forEach(y => y.setAttribute("aria-pressed", y === x)); live(); });
  sh.querySelectorAll("[data-diet]").forEach(x => x.onclick = () => { readAll(); ST.diet = x.dataset.diet; sh.querySelectorAll("[data-diet]").forEach(y => y.setAttribute("aria-pressed", y === x)); if (ST.auto) applyAuto(); drawTg(); });
  sh.querySelectorAll("[data-emph]").forEach(x => x.onclick = () => { readAll(); toggleEmph(ST.emph, x.dataset.emph); syncEmph(sh, ST.emph); if (ST.auto) applyAuto(); drawTg(); });
  const wNote = () => { sh.querySelector("#w-auto").textContent = fmtVL(r50(clamp(clamp(readU(sh, "weight", true) ?? ST.body.weight, 30, 300) * 30, 1200, 5000))); sh.querySelector("#w-note").textContent = ST.waterMode === "auto" ? t(imp() ? "wAutoSi" : "wAutoS") : ST.waterMode === "custom" ? t("wCustS") : ""; };
  let w0 = ST.body.weight;
  const readW = () => { const el = sh.querySelector("#w-goal"); if (el.value === el.defaultValue) return; const v = parseFloat(String(el.value).replace(",", ".")); if (v > 0) ST.water = clamp(r50(volFrom(v)), 500, 6000); };
  bindRem(sh);
  const bg = sh.querySelector("#badge"); if (bg) bg.onclick = () => { ST.badge = !ST.badge; bg.setAttribute("aria-checked", ST.badge); saveST(); updBadge(); };
  sh.querySelectorAll("[data-wm]").forEach(x => x.onclick = () => { readW(); ST.waterMode = x.dataset.wm; sh.querySelectorAll("[data-wm]").forEach(y => y.setAttribute("aria-pressed", y === x)); sh.querySelector("#w-cust").classList.toggle("hide", ST.waterMode !== "custom"); wNote(); if (ST.waterMode === "custom") sh.querySelector("#w-goal").focus(); });
  sh.querySelector("#prof").addEventListener("input", wNote); wNote();
  sh.querySelectorAll("[data-sx]").forEach(x => x.onclick = () => { readAll(); ST.body.sex = x.dataset.sx; sh.querySelectorAll("[data-sx]").forEach(y => y.setAttribute("aria-pressed", y === x)); live(); });
  sh.querySelector("#s-pv").onclick = e => { ST.panev = !ST.panev; e.currentTarget.setAttribute("aria-checked", ST.panev); saveST(); };
  const inst = sh.querySelector("#inst"); if (inst) inst.onclick = () => { installEvt.prompt(); installEvt = null; };
  if (sh.querySelector("#guide")) mountGuide(sh);
  sh.querySelector("#exp").onclick = () => download(backupBlob(), `sousto-${S.dayKey(new Date())}.json`);
  sh.querySelector("#send").onclick = sendBackup;
  sh.querySelector("#csv").onclick = exportCSV;
  sh.querySelector("#imp").onchange = async ev => {
    const f = ev.target.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!isObj(j) || j.app !== "sousto" || !isObj(j.data)) throw 0;
      S.restore(j.data); ST = loadST(); applyTheme(); if (ST.lang) setLang(ST.lang);
      closeAll(); render(); toast(t("imported"));
    } catch (_) { toast(t("importBad")); }
  };
  sh.querySelector("#wipe").onclick = () => wipeConfirm(sh.querySelector("#wipe"));
  bindBk(sh, () => { readAll(); saveST(); });
}
// Two taps to delete: the button turns into the question.
function wipeConfirm(btn) {
  if (btn.dataset.armed) {
    const c = cloud(); if (c) C.del(PUSH_URL + "/bk", c.code).catch(() => {});
    S.wipe(); ST = structuredClone(DEF); applyTheme(); setLang(detectLang()); ST.lang = getLang(); closeAll(); cur = S.dayKey(new Date()); render(); return;
  }
  btn.dataset.armed = "1"; btn.classList.remove("ghost"); btn.classList.add("ras"); btn.style.color = ""; btn.style.height = "auto"; btn.style.padding = "12px 16px"; btn.style.fontSize = "14px";
  btn.textContent = t("wipeQ") + (cloud() ? " " + t("wipeQbk") : "");
}

/* ---------- a recipe from Panev (panev.hrot.org) ---------- */
// Panev sends one serving in the link: #recipe=j.<base64url JSON> or g.<base64url gzip JSON>, format in README.
// Only the dish's name and nutrition per serving come in; Sousto sends nothing back. On iPhone the link can't
// reach Sousto on the home screen, so it can also be pasted into the search.
const RECIPE_RE = /#recipe=([gj])\.([A-Za-z0-9_-]+)/;
let pendingRecipe = null;
async function readRecipeLink(text) {
  const m = String(text || "").match(RECIPE_RE);
  if (!m || m[2].length > 8000) return null;
  try {
    const bin = Uint8Array.from(atob(m[2].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const raw = m[1] === "g" ? await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream("gzip"))).text() : new TextDecoder().decode(bin);
    const j = JSON.parse(raw);
    if (!isObj(j) || j.app !== "panev" || j.v !== 1) return null;
    const name = String(j.name ?? "").trim().slice(0, 120), kcal = num(j.kcal, 0, 5000, NaN), pg = num(j.portion_g, 0, MAX_G, 0);
    if (!name || !Number.isFinite(kcal)) return null;
    const one = { kcal, p: j.protein, c: j.carbs, f: j.fat, fib: j.fiber, sug: j.sugar, salt: j.salt };
    for (const k of NK) one[k] = one[k] == null ? null : num(one[k], 0, k === "kcal" ? 5000 : 1000, null);
    const share = v => num(v, 0, 1, 0) * 100;
    const fvp = j.fruit != null || j.veg != null ? { fruit: share(j.fruit), veg: share(j.veg) } : { fruit: 0, veg: share(j.fvp) };
    return { name, one, g: pg ? Math.round(pg) : null, fvp };
  } catch (_) { return null; }
}
// "Paste from Panev": on iPhone the home-screen apps can't hand a link to each other, so Panev copies it and this
// button reads it from the clipboard (iOS asks with its own Paste bubble). It turns on by itself with the first recipe
// from Panev (or in Settings), so people who don't use Panev never see it. Not on Android: there the link opens Sousto.
async function pasteFromPanev() {
  let txt = "";
  try { txt = await navigator.clipboard.readText(); } catch (_) { return toast(t("panevNoClip")); }
  if (!RECIPE_RE.test(txt)) return toast(t("panevNoLink"));
  const r = await readRecipeLink(txt);
  if (!r) return toast(t("panevBad"));
  closeSheet(true); openPanev(r);
}
// With the portion's weight it's an ordinary food (per 100 g, grams can change); without it, the numbers as they are.
function openPanev(r) {
  if (!ST.panev) { ST.panev = true; saveST(); }
  if (!r.g) return openQuick(null, { name: r.name, n: r.one });
  const per = {}; for (const k of NK) per[k] = r.one[k] == null ? null : r.one[k] / r.g * 100;
  openAmount({ ref: "pv:" + norm(r.name), name: r.name, sub: "Panev", per, fvp: r.fvp, g: r.g,
    portions: [{ g: Math.round(r.g / 2), label: "½ " + t("portionWord") }, { g: r.g, label: plural(1, "portions") }, { g: r.g * 2, label: plural(2, "portions") }] });
}
async function recipeFromHash() {
  if (!RECIPE_RE.test(location.hash)) return;
  const r = await readRecipeLink(location.hash);
  history.replaceState(null, "", location.pathname + location.search);
  if (!r) return toast(t("panevBad"));
  pendingRecipe = r;
  showPendingRecipe();
}
function showPendingRecipe() {
  const r = pendingRecipe; if (!r || !ST.onboarded || (!isMobile && !standalone() && !sessionStorage.getItem("sousto-desk"))) return;
  pendingRecipe = null; setTimeout(() => { if (sheetEl) closeSheet(true); openPanev(r); }, sheetEl ? 50 : 450);
}
addEventListener("hashchange", recipeFromHash);

/* ---------- start ---------- */
(async () => {
  await S.load();
  S.onWriteFail(() => setTimeout(() => toast(t("saveFail")), 700));
  await recipeFromHash();
  ST = loadST(); applyTheme(); initFeel();
  setLang(ST.lang || detectLang());
  render();
  setTimeout(shareWaiting, 5000);
  setTimeout(() => cloudSync(), 4000); setInterval(() => { if (document.visibilityState === "visible") cloudSync(); }, 36e5);
  // Intro: the bitten o drops in, rolls to its place and the letters pop up behind it (the script in index.html).
  const sp = document.getElementById("splash");
  if (sp) {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The o settles at 1.8 s after the intro really started, the line under it at 2.35 s; then it stays a moment.
    const end = () => { sp.classList.add("out"); setTimeout(() => sp.remove(), 320); };
    if (calm) setTimeout(end, Math.max(0, 700 - performance.now()));
    else { const wait = () => window.__spT0 == null ? setTimeout(wait, 50) : setTimeout(end, Math.max(0, window.__spT0 + 2750 - performance.now())); wait(); }
  }
  // A new day starts at midnight even if the app stays open.
  let lastToday = S.dayKey(new Date());
  setInterval(() => { const k = S.dayKey(new Date()); if (k !== lastToday) { updBadge(); if (cur === lastToday) { cur = k; if (ST.onboarded && !sheetEl && !pageEl) renderMain(); } lastToday = k; } }, 60000);
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    // A new version takes over in the background. Reload into it the moment nobody would notice:
    // right away if nothing is open, otherwise the next time the app goes to the background.
    let hadCtl = !!navigator.serviceWorker.controller, swap = false;
    const reload = () => { if (!swap) return; swap = false; location.reload(); };
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!hadCtl) { hadCtl = true; return; } swap = true; if (!sheetEl && !pageEl && ST.onboarded && !document.querySelector("input:focus, textarea:focus")) reload(); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") reload(); else cloudSync(), navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {}); });
    navigator.serviceWorker.register("sw.js").then(remDaily).catch(() => {});
    navigator.serviceWorker.addEventListener("message", e => { if (e.data?.go) { closeSheet(true); goTo(e.data.go); } });
  }
  goFromHash();
})();

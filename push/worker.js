// Sousto reminders: a tiny Cloudflare Worker that only knows where to send a push and when.
// It never sees food, weight or anything else from the app. Each push carries just the kind of
// reminder ({"k":"l"}); the app's service worker writes the text from what's on the phone.
//
// Storage (D1, binding DB):
//   subs(id, endpoint, p256dh, auth, lang, tz, updated)   one row per phone
//   slots(sub, tz, min, dow, k)                           one row per reminder: local minute of the day, weekday (-1 = every day)
// Secrets: VAPID_PRIVATE (JWK JSON of the P-256 key), VAPID_PUBLIC (base64url, also in the app).
//
// Also: /off passes a product someone typed in from a label on to Open Food Facts, so everyone can find it.
// It never overwrites a product Open Food Facts already has nutrition for. Secrets: OFF_USER, OFF_PASS
// (the Sousto account at Open Food Facts). Table off_sent(day, who, n) caps how many go out a day.
//
// And: Sousto's own shared foods. POST /food saves a food someone typed in (with or without a barcode)
// so everyone finds it; GET /foods?q=... searches them, GET /foods?code=... looks up a barcode.
// Table foods; food_sent(day, who, n) caps how many one address adds a day. foods.hidden: 0 shown,
// 1 hidden by the moderator (never shows again, the same name can't be added again), 2 checked and fine
// (reports no longer hide it), 3 hidden by reports until checked.
// POST /report {id, why} is "Report a mistake" in the app (food_reports, one per address and food); REPORTS_HIDE
// different addresses hide a food. /mod is the moderation page (secret MOD_KEY, sent as a Bearer token).
//
// And: backups with a code (POST /bk). The phone encrypts the backup with a key from the code before
// sending it; here it is just ciphertext under a hash. Tables backups, backup_parts, bk_sent.
//
// "who" in every table is a keyed hash of the address (whoOf, secret SALT), never the address itself.

const ORIGINS = ["https://sousto.hrot.org", "http://localhost:8766"];
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const KINDS = ["b", "l", "d", "w", "kg", "wk", "test"];
const SUBJECT = "https://sousto.hrot.org";

const b64u = {
  enc: buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""),
  dec: s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), c => c.charCodeAt(0))
};
const te = new TextEncoder();
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

/* ---------- VAPID (RFC 8292) ---------- */
let signKey = null;
const jwtCache = new Map();
async function vapidHeader(env, endpoint) {
  const aud = new URL(endpoint).origin, now = Math.floor(Date.now() / 1000), hit = jwtCache.get(aud);
  if (hit && hit.exp - now > 3600) return hit.h;
  if (!signKey) signKey = await crypto.subtle.importKey("jwk", JSON.parse(env.VAPID_PRIVATE), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const exp = now + 12 * 3600;
  const body = b64u.enc(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))) + "." + b64u.enc(te.encode(JSON.stringify({ aud, exp, sub: SUBJECT })));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, signKey, te.encode(body));
  const h = "vapid t=" + body + "." + b64u.enc(sig) + ", k=" + env.VAPID_PUBLIC;
  jwtCache.set(aud, { h, exp });
  return h;
}

/* ---------- payload encryption (RFC 8291, aes128gcm) ---------- */
const hkdf = async (salt, ikm, info, bits) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info },
  await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), bits));
export async function encrypt(data, p256dh, auth) {
  const ua = b64u.dec(p256dh), secret = b64u.dec(auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const as = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(secret, ecdh, cat(te.encode("WebPush: info\0"), ua, as), 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 128);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 96);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(te.encode(data), new Uint8Array([2]))));
  const head = new Uint8Array(21); head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  return cat(head, as, ct);
}

async function send(env, s, k) {
  const body = await encrypt(JSON.stringify({ k }), s.p256dh, s.auth);
  const r = await fetch(s.endpoint, { method: "POST", body, headers: {
    Authorization: await vapidHeader(env, s.endpoint), TTL: "1800", Urgency: "normal",
    "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" } });
  // Gone: the phone unsubscribed or the app was removed.
  if (r.status === 404 || r.status === 410) await env.DB.prepare("DELETE FROM subs WHERE id = ?").bind(s.id).run().then(() => env.DB.prepare("DELETE FROM slots WHERE sub = ?").bind(s.id).run());
  return r.status;
}

/* ---------- requests from the app ---------- */
const sha = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(s)))].slice(0, 16).map(b => b.toString(16).padStart(2, "0")).join("");
// Who sent it, without keeping the address: a keyed hash (secret SALT), so it can't be worked back to an IP.
// An IPv6 /64 block counts as one address: a phone gets billions of them, one per request if it wants.
export function netOf(ip) {
  if (!ip.includes(":")) return ip;
  const [a, b = ""] = ip.split("::"), L = a ? a.split(":") : [], R = b ? b.split(":") : [];
  const all = ip.includes("::") ? [...L, ...Array(Math.max(0, 8 - L.length - R.length)).fill("0"), ...R] : L;
  return all.slice(0, 4).map(x => (parseInt(x, 16) || 0).toString(16)).join(":") + "::/64";
}
const whoOf = async (req, env) => { if (!env.SALT) throw new Error("SALT is not set"); return sha(env.SALT + "|" + await sha(netOf(req.headers.get("CF-Connecting-IP") || "?"))); };
const validTz = tz => { try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch (_) { return false; } };
function cleanSub(sub) {
  const ep = sub?.endpoint, k = sub?.keys || {};
  if (typeof ep !== "string" || ep.length > 1000) return null;
  let u; try { u = new URL(ep); } catch (_) { return null; }
  if (u.protocol !== "https:" || !PUSH_HOSTS.test(u.hostname)) return null;
  if (typeof k.p256dh !== "string" || !/^[A-Za-z0-9_-]{86,88}$/.test(k.p256dh) || typeof k.auth !== "string" || !/^[A-Za-z0-9_-]{21,24}$/.test(k.auth)) return null;
  return { endpoint: ep, p256dh: k.p256dh, auth: k.auth };
}
const json = (o, status, origin) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", ...cors(origin) } });
const cors = origin => ORIGINS.includes(origin) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" } : {};


/* ---------- a product from a label, on to Open Food Facts ---------- */
const OFF_DEFAULT = "https://world.openfoodfacts.org";
const UA = "Sousto/1.16 (https://sousto.hrot.org)";
const PER_DAY = 30, ALL_PER_DAY = 400;
function eanOk(code) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const d = [...code].map(Number), check = d.pop();
  const sum = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
  return (10 - sum % 10) % 10 === check;
}
const numIn = (v, max) => v == null || v === "" ? null : (Number.isFinite(+v) && +v >= 0 && +v <= max ? Math.round(+v * 100) / 100 : NaN);
function cleanOff(b, codeOptional) {
  const code = String(b?.code ?? ""), name = String(b?.name ?? "").replace(/\s+/g, " ").trim(), brand = String(b?.brand ?? "").replace(/\s+/g, " ").trim();
  if (!(eanOk(code) || (codeOptional && !code)) || name.length < 2 || name.length > 120 || brand.length > 80) return null;
  const per = b?.per || {}, n = { kcal: numIn(per.kcal, 900), p: numIn(per.p, 100), c: numIn(per.c, 100), f: numIn(per.f, 100), fib: numIn(per.fib, 100), sug: numIn(per.sug, 100), salt: numIn(per.salt, 100) };
  if (Object.values(n).some(Number.isNaN) || n.kcal == null) return null;
  // A label that can't be right: more than 100 g of nutrients in 100 g, more sugar than carbs,
  // or calories far from what the macros add up to.
  if ((n.p || 0) + (n.c || 0) + (n.f || 0) + (n.fib || 0) > 102 || (n.sug != null && n.c != null && n.sug > n.c + 0.5)) return null;
  if (n.p != null && n.c != null && n.f != null) { const est = 4 * n.p + 4 * n.c + 9 * n.f + 2 * (n.fib || 0); if (Math.abs(est - n.kcal) > Math.max(40, n.kcal * 0.35)) return null; }
  const serving = numIn(b?.serving, 5000);
  return { code, name, brand, n, serving: Number.isNaN(serving) ? null : serving, lang: b?.lang === "cs" ? "cs" : "en" };
}
async function sendOff(env, req, b, origin) {
  if (!env.OFF_USER || !env.OFF_PASS) return json({ error: "off-not-set-up" }, 503, origin);
  const p = cleanOff(b); if (!p) return json({ error: "product" }, 400, origin);
  const r = await forwardOff(env, p, await whoOf(req, env));
  return json(r.error ? { error: r.error, status: r.status, said: r.said } : { ok: true, known: r.known || undefined }, r.error ? (r.error === "limit" ? 429 : 502) : 200, origin);
}
async function forwardOff(env, p, who) {
  // Caps: a phone (by address) and everyone together, per day.
  const day = new Date().toISOString().slice(0, 10);
  const used = await env.DB.prepare("SELECT COALESCE(SUM(CASE WHEN who = ? THEN n END), 0) AS mine, COALESCE(SUM(n), 0) AS total FROM off_sent WHERE day = ?").bind(who, day).first();
  if (used.mine >= PER_DAY || used.total >= ALL_PER_DAY) return { error: "limit" };
  // Never overwrite: only products Open Food Facts doesn't know or has no nutrition for.
  const have = await fetch((env.OFF_HOST || OFF_DEFAULT) + "/api/v2/product/" + p.code + ".json?fields=product_name,brands,nutriments", { headers: { "User-Agent": UA } }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (have?.status === 1 && have.product?.nutriments?.["energy-kcal_100g"] != null) return { known: true };
  const f = new URLSearchParams({ code: p.code, user_id: env.OFF_USER, password: env.OFF_PASS, lc: p.lang, lang: p.lang,
    nutrition_data_per: "100g", comment: " Sousto: nutrition typed in from the label by a user" });
  // A product it knows only by name keeps the name and brand it has.
  if (!(have?.status === 1 && have.product?.product_name)) f.set("product_name", p.name);
  if (p.brand && !(have?.status === 1 && have.product?.brands)) f.set("brands", p.brand);
  if (p.serving) f.set("serving_size", p.serving + " g");
  const NID = { kcal: ["energy-kcal", "kcal"], p: ["proteins", "g"], c: ["carbohydrates", "g"], f: ["fat", "g"], fib: ["fiber", "g"], sug: ["sugars", "g"], salt: ["salt", "g"] };
  for (const [k, [id, unit]] of Object.entries(NID)) if (p.n[k] != null) { f.set("nutriment_" + id, String(p.n[k])); f.set("nutriment_" + id + "_unit", unit); }
  const r = await fetch((env.OFF_HOST || OFF_DEFAULT) + "/cgi/product_jqm2.pl", { method: "POST", body: f, headers: { "User-Agent": UA } });
  const out = await r.json().catch(() => null);
  if (!r.ok || out?.status !== 1) return { error: "off", status: r.status, said: String(out?.status_verbose || "").slice(0, 120) };
  await env.DB.prepare("INSERT INTO off_sent (day, who, n) VALUES (?, ?, 1) ON CONFLICT(day, who) DO UPDATE SET n = n + 1").bind(day, who).run();
  return { ok: true };
}

/* ---------- Sousto's shared foods ---------- */
const ADD_PER_DAY = 60;
const fold = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%]+/g, " ").trim();
// Czech endings off, so "karamelový" finds "Karamelová poleva" (the app's own search does the same).
const stem = w => { const st = w.replace(/(oveho|ovemu|ovych|ovymi|ovou|ovy|ova|ove|eho|emu|ych|ymi|ich|imi|ou|y|a|e|i|o|u|s)$/, ""); return st.length >= 4 ? st : w; };
const COLS = "id, code, name, brand, lang, kcal, p, c, f, fib, sug, salt, serving";
const toFood = r => ({ id: r.id, code: r.code || "", name: r.name, brand: r.brand || "", lang: r.lang, serving: r.serving,
  per: { kcal: r.kcal, p: r.p, c: r.c, f: r.f, fib: r.fib, sug: r.sug, salt: r.salt } });
function cleanFood(b) {
  // Same checks as for Open Food Facts; a barcode is optional here (a wrong one is just left out).
  const code = String(b?.code ?? ""), p = cleanOff({ ...b, code: eanOk(code) ? code : "" }, true);
  if (!p || !/\p{L}{2}/u.test(p.name) || /https?:|www\.|@|<|>/i.test(p.name + " " + p.brand)) return null;
  return p;
}
async function addFood(env, req, b, origin, ctx) {
  const p = cleanFood(b); if (!p) return json({ error: "product" }, 400, origin);
  const day = new Date().toISOString().slice(0, 10), who = await whoOf(req, env);
  const key = fold(p.name + " " + p.brand);
  const same = await env.DB.prepare("SELECT id, hidden FROM foods WHERE " + (p.code ? "code = ?" : "skey = ? AND code = ''")).bind(p.code || key).first();
  if (same) return same.hidden === 1 || same.hidden === 3 ? json({ error: "product" }, 400, origin) : json({ ok: true, id: same.id, known: true }, 200, origin);
  const used = await env.DB.prepare("SELECT n FROM food_sent WHERE day = ? AND who = ?").bind(day, who).first();
  if ((used?.n || 0) >= ADD_PER_DAY) return json({ error: "limit" }, 429, origin);
  const n = p.n;
  const row = await env.DB.prepare("INSERT INTO foods (code, name, brand, lang, kcal, p, c, f, fib, sug, salt, serving, skey, who, created, hidden) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0) RETURNING id")
    .bind(p.code, p.name, p.brand, p.lang, n.kcal, n.p, n.c, n.f, n.fib, n.sug, n.salt, p.serving, key, who, Date.now()).first();
  await env.DB.prepare("INSERT INTO food_sent (day, who, n) VALUES (?, ?, 1) ON CONFLICT(day, who) DO UPDATE SET n = n + 1").bind(day, who).run();
  // With a barcode it goes on to Open Food Facts too, when Sousto's account there is set up.
  if (p.code && env.OFF_USER && env.OFF_PASS) ctx?.waitUntil(forwardOff(env, p, who).catch(() => null));
  return json({ ok: true, id: row.id }, 200, origin);
}
async function findFoods(env, url, origin) {
  const code = url.searchParams.get("code");
  const headers = { "Content-Type": "application/json", "Cache-Control": "public, max-age=60", ...cors(origin) };
  if (code != null) {
    if (!eanOk(code)) return new Response("[]", { headers });
    const r = await env.DB.prepare("SELECT " + COLS + " FROM foods WHERE code = ? AND hidden IN (0, 2)").bind(code).first();
    return new Response(JSON.stringify(r ? [toFood(r)] : []), { headers });
  }
  // At most 5 words of up to 30 letters; "%" would be a wildcard in LIKE, so it's left out of the search.
  const words = fold(String(url.searchParams.get("q") || "").slice(0, 100)).replace(/%/g, " ").split(" ").filter(w => w.length >= 2).slice(0, 5).map(w => stem(w.slice(0, 30)));
  if (!words.length) return new Response("[]", { headers });
  const rows = (await env.DB.prepare("SELECT " + COLS + " FROM foods WHERE hidden IN (0, 2) AND " + words.map(() => "skey LIKE ?").join(" AND ") + " ORDER BY (skey LIKE ?) DESC, length(name) LIMIT 20")
    .bind(...words.map(w => "%" + w + "%"), words[0] + "%").all()).results;
  return new Response(JSON.stringify(rows.map(toFood)), { headers });
}

/* ---------- reports and moderation ---------- */
const REPORTS_HIDE = 3, REPORTS_PER_DAY = 40, WHY = ["kcal", "name", "dup", "spam", "other"];
async function report(env, req, b, origin) {
  const id = b?.id, why = WHY.includes(b?.why) ? b.why : "other";
  if (!Number.isInteger(id) || id < 1) return json({ error: "id" }, 400, origin);
  const who = await whoOf(req, env), now = Date.now();
  const f = await env.DB.prepare("SELECT hidden FROM foods WHERE id = ?").bind(id).first();
  if (!f) return json({ error: "id" }, 404, origin);
  const used = await env.DB.prepare("SELECT COUNT(*) AS n FROM food_reports WHERE who = ? AND created > ?").bind(who, now - 864e5).first();
  if ((used?.n || 0) >= REPORTS_PER_DAY) return json({ error: "limit" }, 429, origin);
  await env.DB.prepare("INSERT INTO food_reports (food, who, why, created) VALUES (?, ?, ?, ?) ON CONFLICT(food, who) DO UPDATE SET why = excluded.why").bind(id, who, why, now).run();
  if (f.hidden === 0) {
    const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM food_reports WHERE food = ?").bind(id).first())?.n || 0;
    if (n >= REPORTS_HIDE) await env.DB.prepare("UPDATE foods SET hidden = 3 WHERE id = ? AND hidden = 0").bind(id).run();
  }
  return json({ ok: true }, 200, origin);
}
// The moderation page and its two calls. Same-origin (the page is served from here), so no CORS.
async function modOk(env, req) {
  const k = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/, "");
  if (!env.MOD_KEY || k.length < 20) return false;
  const [a, b] = await Promise.all([sha(k), sha(env.MOD_KEY)]);
  return a === b;
}
async function mod(env, req, url) {
  const H = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer" };
  if (req.method === "GET" && url.pathname === "/mod") return new Response(MOD_PAGE, { headers: { ...H, "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'" } });
  if (req.method !== "POST") return new Response("method", { status: 405, headers: H });
  if (!(await modOk(env, req))) return new Response(JSON.stringify({ error: "key" }), { status: 401, headers: { ...H, "Content-Type": "application/json" } });
  const out = o => new Response(JSON.stringify(o), { headers: { ...H, "Content-Type": "application/json" } });
  if (url.pathname === "/mod/list") {
    const rep = (await env.DB.prepare("SELECT f.id, f.code, f.name, f.brand, f.lang, f.kcal, f.p, f.c, f.f, f.serving, f.hidden, f.created, COUNT(r.food) AS n, GROUP_CONCAT(r.why) AS why FROM foods f JOIN food_reports r ON r.food = f.id WHERE f.hidden IN (0, 3) GROUP BY f.id ORDER BY f.hidden DESC, n DESC LIMIT 200").all()).results;
    const fresh = (await env.DB.prepare("SELECT id, code, name, brand, lang, kcal, p, c, f, serving, hidden, created FROM foods WHERE hidden = 0 ORDER BY id DESC LIMIT 100").all()).results;
    const tot = await env.DB.prepare("SELECT COUNT(*) AS all_, SUM(hidden IN (0, 2)) AS shown, SUM(hidden = 3) AS waiting FROM foods").first();
    return out({ rep, fresh, tot });
  }
  if (url.pathname === "/mod/set") {
    let b; try { b = await req.json(); } catch (_) { return out({ error: "json" }); }
    const st = { ok: 2, hide: 1, show: 0 }[b?.do];
    if (!Number.isInteger(b?.id) || st == null) return out({ error: "do" });
    await env.DB.batch([env.DB.prepare("UPDATE foods SET hidden = ? WHERE id = ?").bind(st, b.id), env.DB.prepare("DELETE FROM food_reports WHERE food = ?").bind(b.id)]);
    return out({ ok: true });
  }
  return new Response("path", { status: 404, headers: H });
}
const MOD_PAGE = `<!DOCTYPE html><html lang="cs"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sousto · schvalování</title>
<style>:root{color-scheme:light dark;--pick:#22351c;--pis:#b5d06a;--ras:#d6335a;--line:#dfe5cf;--soft:#eef3e2}
@media (prefers-color-scheme:dark){:root{--line:#3e5836;--soft:#314b2a;--ras:#ff86a1}body{background:#22351c;color:#f1f5e6}}
body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px}h1{font-size:22px}h2{font-size:18px;margin-top:28px}
.f{border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin:10px 0;display:grid;gap:6px}.f b{font-size:17px}.m{opacity:.75;font-size:14px}
.r{display:flex;gap:8px;flex-wrap:wrap}button{font:inherit;font-weight:700;border:0;border-radius:999px;padding:8px 14px;background:var(--soft);color:inherit;cursor:pointer}
button.ok{background:var(--pick);color:var(--pis)}button.no{background:var(--ras);color:#fff}.w{color:var(--ras);font-weight:700}input{font:inherit;padding:10px;border-radius:10px;border:2px solid var(--line);width:100%;box-sizing:border-box}</style></head>
<body><h1>Sousto · potraviny od lidí</h1><div id="k" hidden><p>Klíč pro schvalování:</p><input id="key" type="password" autocomplete="current-password"><p><button class="ok" id="go">Otevřít</button></p></div><div id="out"></div>
<script>
const W = { kcal: "čísla nesedí", name: "název nebo značka", dup: "dvakrát", spam: "není to jídlo / sprosté", other: "něco jiného" };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let key = localStorage.getItem("modKey") || "";
const call = (p, b) => fetch(p, { method: "POST", headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" }, body: JSON.stringify(b || {}) });
const card = (f, rep) => '<div class="f"><b>' + esc(f.name) + (f.brand ? ' <span class="m">' + esc(f.brand) + '</span>' : '') + '</b>'
  + '<span class="m">' + f.kcal + ' kcal · B ' + (f.p ?? "–") + ' · S ' + (f.c ?? "–") + ' · T ' + (f.f ?? "–") + ' na 100 g' + (f.serving ? ' · porce ' + f.serving + ' g' : '') + (f.code ? ' · kód ' + esc(f.code) : '') + ' · ' + esc(f.lang) + ' · ' + new Date(f.created).toLocaleDateString("cs-CZ") + '</span>'
  + (rep ? '<span class="' + (f.hidden === 3 ? 'w' : 'm') + '">' + (f.hidden === 3 ? 'Skryto, čeká na tebe. ' : '') + 'Nahlášeno ' + f.n + '×: ' + esc([...new Set(String(f.why || "").split(","))].map(w => W[w] || w).join(", ")) + '</span>' : '')
  + '<div class="r"><button class="ok" data-id="' + f.id + '" data-do="ok">V pořádku</button><button class="no" data-id="' + f.id + '" data-do="hide">Smazat (skrýt navždy)</button></div></div>';
async function load() {
  const r = await call("/mod/list");
  if (r.status === 401) { localStorage.removeItem("modKey"); document.getElementById("k").hidden = false; document.getElementById("out").innerHTML = key ? "<p class=w>Klíč nesedí.</p>" : ""; return; }
  document.getElementById("k").hidden = true;
  const j = await r.json();
  document.getElementById("out").innerHTML = '<p class="m">Celkem ' + (j.tot.all_ || 0) + ' potravin, vidět ' + (j.tot.shown || 0) + ', čeká ' + (j.tot.waiting || 0) + '.</p>'
    + '<h2>Nahlášené</h2>' + (j.rep.length ? j.rep.map(f => card(f, true)).join("") : '<p class="m">Nic nahlášeného.</p>')
    + '<h2>Nejnovější</h2>' + (j.fresh.length ? j.fresh.map(f => card(f, false)).join("") : '<p class="m">Zatím nic.</p>');
}
document.addEventListener("click", async e => {
  const b = e.target.closest("button[data-do]"); if (!b) return;
  b.disabled = true; await call("/mod/set", { id: +b.dataset.id, do: b.dataset.do }); load();
});
document.getElementById("go").onclick = () => { key = document.getElementById("key").value.trim(); localStorage.setItem("modKey", key); load(); };
load();
</script></body></html>`;

/* ---------- backups with a code ---------- */
// POST /bk {t, op: "put" | "get" | "del", d}. t is 64 hex characters the phone derives from the code;
// d is the encrypted backup in base64. Nothing here can read it.
const BK_MAX = 8_000_000, BK_PART = 1_000_000, BK_PUT_PER_DAY = 30, BK_NEW_PER_DAY = 5, BK_TOTAL = 4e9;
async function backup(env, req, origin) {
  if (+(req.headers.get("Content-Length") || 0) > BK_MAX + 1000) return json({ error: "size" }, 413, origin);
  let b; try { b = await req.json(); } catch (_) { return json({ error: "json" }, 400, origin); }
  if (typeof b?.t !== "string" || !/^[0-9a-f]{64}$/.test(b.t)) return json({ error: "token" }, 400, origin);
  const id = await sha("bk:" + b.t);
  if (b.op === "get") {
    const head = await env.DB.prepare("SELECT parts, updated FROM backups WHERE id = ?").bind(id).first();
    if (!head) return json({ error: "none" }, 404, origin);
    const rows = (await env.DB.prepare("SELECT data FROM backup_parts WHERE id = ? ORDER BY i").bind(id).all()).results;
    if (rows.length !== head.parts) return json({ error: "none" }, 404, origin);
    return json({ d: rows.map(r => r.data).join(""), updated: head.updated }, 200, origin);
  }
  if (b.op === "del") {
    await env.DB.batch([env.DB.prepare("DELETE FROM backups WHERE id = ?").bind(id), env.DB.prepare("DELETE FROM backup_parts WHERE id = ?").bind(id)]);
    return json({ ok: true }, 200, origin);
  }
  if (b.op !== "put") return json({ error: "op" }, 400, origin);
  const d = b.d;
  if (typeof d !== "string" || d.length < 40 || d.length > BK_MAX || !/^[A-Za-z0-9+/]+={0,2}$/.test(d)) return json({ error: "data" }, 400, origin);
  const day = new Date().toISOString().slice(0, 10), who = await whoOf(req, env);
  const [used, had] = await Promise.all([env.DB.prepare("SELECT n, fresh FROM bk_sent WHERE day = ? AND who = ?").bind(day, who).first(),
    env.DB.prepare("SELECT created FROM backups WHERE id = ?").bind(id).first()]);
  if ((used?.n || 0) >= BK_PUT_PER_DAY || (!had && (used?.fresh || 0) >= BK_NEW_PER_DAY)) return json({ error: "limit" }, 429, origin);
  if (!had && ((await env.DB.prepare("SELECT COALESCE(SUM(size), 0) AS s FROM backups").first())?.s || 0) > BK_TOTAL) return json({ error: "full" }, 507, origin);
  const parts = []; for (let i = 0; i < d.length; i += BK_PART) parts.push(d.slice(i, i + BK_PART));
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM backup_parts WHERE id = ?").bind(id),
    ...parts.map((x, i) => env.DB.prepare("INSERT INTO backup_parts (id, i, data) VALUES (?, ?, ?)").bind(id, i, x)),
    env.DB.prepare("INSERT INTO backups (id, parts, size, created, updated) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET parts = excluded.parts, size = excluded.size, updated = excluded.updated").bind(id, parts.length, d.length, had?.created || now, now),
    env.DB.prepare("INSERT INTO bk_sent (day, who, n, fresh) VALUES (?, ?, 1, ?) ON CONFLICT(day, who) DO UPDATE SET n = n + 1, fresh = fresh + excluded.fresh").bind(day, who, had ? 0 : 1)
  ]);
  return json({ ok: true, updated: now }, 200, origin);
}
// Once a day: backups nobody touched for 400 days go, and the daily counters older than a week.
async function cleanup(env) {
  const old = Date.now() - 400 * 864e5, week = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM backup_parts WHERE id IN (SELECT id FROM backups WHERE updated < ?)").bind(old),
    env.DB.prepare("DELETE FROM backups WHERE updated < ?").bind(old),
    env.DB.prepare("DELETE FROM bk_sent WHERE day < ?").bind(week),
    env.DB.prepare("DELETE FROM food_sent WHERE day < ?").bind(week),
    env.DB.prepare("DELETE FROM off_sent WHERE day < ?").bind(week)
  ]);
}

async function handle(req, env, ctx) {
  const origin = req.headers.get("Origin") || "", url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method === "GET" && url.pathname === "/") return new Response("Sousto reminders. Nothing to see here.", { headers: { "Content-Type": "text/plain" } });
  if (req.method === "GET" && url.pathname === "/foods") return findFoods(env, url, origin);
  if (url.pathname === "/mod" || url.pathname.startsWith("/mod/")) return mod(env, req, url);
  if (req.method !== "POST") return json({ error: "method" }, 405, origin);
  if (!ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
  if (url.pathname === "/bk") return backup(env, req, origin);
  if (+(req.headers.get("Content-Length") || 0) > 8000) return json({ error: "size" }, 413, origin);
  let b; try { b = await req.json(); } catch (_) { return json({ error: "json" }, 400, origin); }
  if (url.pathname === "/off") return sendOff(env, req, b, origin);
  if (url.pathname === "/food") return addFood(env, req, b, origin, ctx);
  if (url.pathname === "/report") return report(env, req, b, origin);
  const sub = cleanSub(b?.sub); if (!sub) return json({ error: "sub" }, 400, origin);
  const id = await sha(sub.endpoint);

  if (url.pathname === "/unsub") {
    await env.DB.batch([env.DB.prepare("DELETE FROM subs WHERE id = ?").bind(id), env.DB.prepare("DELETE FROM slots WHERE sub = ?").bind(id)]);
    return json({ ok: true }, 200, origin);
  }
  if (url.pathname === "/test") {
    const s = await env.DB.prepare("SELECT * FROM subs WHERE id = ?").bind(id).first();
    if (!s) return json({ error: "unknown" }, 404, origin);
    return json({ ok: true, status: await send(env, s, "test") }, 200, origin);
  }
  if (url.pathname !== "/sub") return json({ error: "path" }, 404, origin);
  const tz = typeof b.tz === "string" && b.tz.length < 60 && validTz(b.tz) ? b.tz : "UTC", lang = b.lang === "cs" ? "cs" : "en";
  const rem = (Array.isArray(b.rem) ? b.rem : []).slice(0, 16).map(r => {
    const m = typeof r?.t === "string" && r.t.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
    return m && KINDS.includes(r.k) && r.k !== "test" ? { k: r.k, min: +m[1] * 60 + +m[2], dow: Number.isInteger(r.d) && r.d >= 0 && r.d <= 6 ? r.d : -1 } : null;
  }).filter(Boolean);
  await env.DB.batch([
    env.DB.prepare("INSERT INTO subs (id, endpoint, p256dh, auth, lang, tz, updated) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, tz = excluded.tz, updated = excluded.updated")
      .bind(id, sub.endpoint, sub.p256dh, sub.auth, lang, tz, Date.now()),
    env.DB.prepare("DELETE FROM slots WHERE sub = ?").bind(id),
    ...rem.map(r => env.DB.prepare("INSERT INTO slots (sub, tz, min, dow, k) VALUES (?, ?, ?, ?, ?)").bind(id, tz, r.min, r.dow, r.k))
  ]);
  return json({ ok: true, n: rem.length }, 200, origin);
}

/* ---------- every minute: who's due? ---------- */
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
async function tick(env, when) {
  const tzs = (await env.DB.prepare("SELECT DISTINCT tz FROM slots").all()).results.map(r => r.tz);
  const jobs = [];
  for (const tz of tzs) {
    let p; try { p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).formatToParts(when).map(x => [x.type, x.value])); } catch (_) { continue; }
    const min = +p.hour * 60 + +p.minute, dow = DOW[p.weekday];
    const rows = (await env.DB.prepare("SELECT s.id, s.endpoint, s.p256dh, s.auth, sl.k FROM slots sl JOIN subs s ON s.id = sl.sub WHERE sl.tz = ? AND sl.min = ? AND (sl.dow = -1 OR sl.dow = ?)").bind(tz, min, dow).all()).results;
    for (const s of rows) jobs.push(send(env, s, s.k).catch(() => 0));
  }
  if (when.getUTCHours() === 3 && when.getUTCMinutes() === 17) jobs.push(cleanup(env).catch(() => 0));
  await Promise.all(jobs);
}

export default {
  fetch: (req, env, ctx) => handle(req, env, ctx).catch(() => new Response("error", { status: 500 })),
  scheduled: (event, env, ctx) => ctx.waitUntil(tick(env, new Date(event.scheduledTime)))
};

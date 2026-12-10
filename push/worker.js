// Sousto reminders: a tiny Cloudflare Worker that only knows where to send a push and when.
// It never sees food, weight or anything else from the app. Each push carries just the kind of
// reminder ({"k":"l"}); the app's service worker writes the text from what's on the phone.
//
// Storage (D1, binding DB):
//   subs(id, endpoint, p256dh, auth, lang, tz, updated)   one row per phone
//   slots(sub, tz, min, dow, k)                           one row per reminder: local minute of the day, weekday (-1 = every day)
// Secrets: VAPID_PRIVATE (JWK JSON of the P-256 key), VAPID_PUBLIC (base64url, also in the app).

const ORIGINS = ["https://sousto.hrot.org", "http://localhost:8766"];
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const KINDS = ["b", "l", "d", "w", "kg", "test"];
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
  const h = `vapid t=${body}.${b64u.enc(sig)}, k=${env.VAPID_PUBLIC}`;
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
const cors = origin => ORIGINS.includes(origin) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" } : {};

async function handle(req, env) {
  const origin = req.headers.get("Origin") || "", url = new URL(req.url);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method === "GET" && url.pathname === "/") return new Response("Sousto reminders. Nothing to see here.", { headers: { "Content-Type": "text/plain" } });
  if (req.method !== "POST") return json({ error: "method" }, 405, origin);
  if (!ORIGINS.includes(origin)) return json({ error: "origin" }, 403, origin);
  if (+(req.headers.get("Content-Length") || 0) > 8000) return json({ error: "size" }, 413, origin);
  let b; try { b = await req.json(); } catch (_) { return json({ error: "json" }, 400, origin); }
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
  await Promise.all(jobs);
}

export default {
  fetch: (req, env) => handle(req, env).catch(() => new Response("error", { status: 500 })),
  scheduled: (event, env, ctx) => ctx.waitUntil(tick(env, new Date(event.scheduledTime)))
};

// Backups with a code. Everything is encrypted here on the phone before it leaves; the server gets
// only ciphertext, stored under a token derived from the code. Without the code nobody can read it,
// the server included, and nobody can get it back if the code is lost.
//
// The code: 24 random characters (120 bits) plus one check character, in Crockford's base32
// (no I, L, O or U, so 0/O and 1/I/L can't be mixed up), shown as XXXXX-XXXXX-XXXXX-XXXXX-XXXXX.
// From it, with HKDF-SHA-256: "auth" gives the token the server knows the backup by,
// "enc" gives the AES-GCM key. Format of what's stored: byte 1 (version), byte 0/1 (gzip or not),
// 12 bytes IV, ciphertext; all in base64.
const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const check = s => ABC[[...s].reduce((a, c, i) => (a + ABC.indexOf(c) * (i % 7 + 1)) % 32, 0)];

export function newCode() {
  const r = crypto.getRandomValues(new Uint8Array(24)), s = [...r].map(b => ABC[b & 31]).join("");
  return fmtCode(s + check(s));
}
export const fmtCode = s => s.match(/.{1,5}/g).join("-");
// What someone typed, tidied: spaces and dashes out, lower case up, look-alikes mapped. null if it doesn't add up.
export function readCode(input) {
  const s = String(input || "").toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1").replace(/U/g, "V");
  if (s.length !== 25 || [...s].some(c => !ABC.includes(c)) || check(s.slice(0, 24)) !== s[24]) return null;
  return s;
}

const te = new TextEncoder();
async function keys(code) {
  code = readCode(code); if (!code) throw new Error("decrypt");
  const base = await crypto.subtle.importKey("raw", te.encode("sousto-backup-v1:" + code.slice(0, 24)), "HKDF", false, ["deriveBits", "deriveKey"]);
  const p = info => ({ name: "HKDF", hash: "SHA-256", salt: te.encode("sousto"), info: te.encode(info) });
  const tok = new Uint8Array(await crypto.subtle.deriveBits(p("auth"), base, 256));
  const key = await crypto.subtle.deriveKey(p("enc"), base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  return { t: [...tok].map(b => b.toString(16).padStart(2, "0")).join(""), key };
}

const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
const gz = typeof CompressionStream === "function";

async function post(url, body) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || "http " + r.status); e.status = r.status; throw e; }
  return j;
}

export async function hashText(s) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", te.encode(s)))].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function put(url, code, text) {
  const { t, key } = await keys(code), iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = gz ? await pipe(te.encode(text), new CompressionStream("gzip")) : te.encode(text);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
  const out = new Uint8Array(14 + ct.length); out.set([1, gz ? 1 : 0]); out.set(iv, 2); out.set(ct, 14);
  return post(url, { t, op: "put", d: b64(out) });
}
// The backup's text, or an error: status 404 if there's nothing under this code, "decrypt" if it won't open.
export async function get(url, code) {
  const { t, key } = await keys(code), j = await post(url, { t, op: "get" });
  const all = unb64(j.d);
  if (all[0] !== 1) throw new Error("decrypt");
  let plain;
  try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.subarray(2, 14) }, key, all.subarray(14))); }
  catch (_) { throw new Error("decrypt"); }
  if (all[1] === 1) { if (!gz) throw new Error("gzip"); plain = await pipe(plain, new DecompressionStream("gzip")); }
  return { text: new TextDecoder().decode(plain), updated: j.updated };
}
export async function del(url, code) { const { t } = await keys(code); return post(url, { t, op: "del" }); }

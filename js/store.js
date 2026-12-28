// Everything is kept in this browser's IndexedDB as key/value pairs, and mirrored in memory.
// Keys: "settings", "products" (scanned and own foods), "favs", "recipes", "shop", "weights" ({day: kg}),
// "d:YYYY-MM-DD" (one day's entries, mode and water), "ph:<entry id>" (a small photo of that entry, a data URL).
const DB = "sousto", OS = "kv";
let db = null;
const mem = new Map();

const open = () => new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(OS);
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});

export async function load() {
  try {
    db = await open();
    await new Promise((res, rej) => {
      const tx = db.transaction(OS), os = tx.objectStore(OS);
      const keys = os.getAllKeys(), vals = os.getAll();
      tx.oncomplete = () => { keys.result.forEach((k, i) => mem.set(k, vals.result[i])); res(); };
      tx.onerror = () => rej(tx.error);
    });
  } catch (e) {
    // Private mode or a blocked IndexedDB: fall back to localStorage.
    db = null;
    try { const raw = JSON.parse(localStorage.getItem("sousto") || "{}"); for (const k in raw) mem.set(k, raw[k]); } catch (_) {}
  }
  try { navigator.storage?.persist?.(); } catch (_) {}
}

let lsTimer = 0;
const flushLS = () => { try { localStorage.setItem("sousto", JSON.stringify(Object.fromEntries(mem))); } catch (_) {} };

export const get = (k, d) => mem.has(k) ? mem.get(k) : d;
// When the phone refuses to save (storage full, or the browser cleared it), the app is told once,
// so it can say so instead of losing entries quietly. A copy goes to localStorage, if it still fits.
let onFail = null, failed = false;
export const onWriteFail = f => { onFail = f; };
const fail = () => { flushLS(); if (!failed) { failed = true; try { onFail?.(); } catch (_) {} } };
export function set(k, v) {
  mem.set(k, v);
  if (db) {
    try { const tx = db.transaction(OS, "readwrite"); tx.objectStore(OS).put(JSON.parse(JSON.stringify(v)), k); tx.onabort = tx.onerror = fail; } catch (_) { fail(); }
  } else { clearTimeout(lsTimer); lsTimer = setTimeout(flushLS, 200); }
}
export function del(k) {
  mem.delete(k);
  if (db) { try { db.transaction(OS, "readwrite").objectStore(OS).delete(k); } catch (_) {} }
  else flushLS();
}
export const keys = () => [...mem.keys()];
export const dump = () => Object.fromEntries(mem);
export function wipe() {
  for (const k of [...mem.keys()]) del(k);
}
// Only Sousto's own keys are taken from a backup, and nothing is wiped unless there's something to put back.
const OWN = /^(settings|products|favs|weights|recipes|shop|d:\d{4}-\d{2}-\d{2}|ph:[a-z0-9]{4,20})$/;
export function restore(obj) {
  const keep = Object.entries(obj || {}).filter(([k]) => OWN.test(k));
  if (!keep.length) throw new Error("empty backup");
  wipe();
  for (const [k, v] of keep) set(k, v);
}

// Local calendar date, never UTC.
export const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseDay = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };

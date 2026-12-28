// The overview and the log with real days in them: the week picture, the month calendar (colours, a tap opens
// the day), a photo on an entry (added from a file, shown in the list, removed) and "left today" in a notification.
// Run with the app on :8766 (python3 -m http.server 8766). Nothing leaves this computer: other addresses are cut off.
const { chromium, devices } = require("playwright");
const path = require("path"), fs = require("fs"), os = require("os");
const BASE = process.env.BASE || "http://localhost:8766/";
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==", "base64");
(async () => {
  const b = await chromium.launch(), shots = process.env.SHOTS;
  for (const lang of ["cs", "en"]) {
    const ctx = await b.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 1, locale: lang === "cs" ? "cs-CZ" : "en-GB" });
    await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());
    await ctx.route(u => u.pathname.endsWith("/js/app.js"), async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: await x.text() + "\n;window.__t = { S, recapData, get ST() { return ST; } };" }); });
    // Headless Chromium won't show notifications, so they are caught here instead (what the app asks for is what's checked).
    await ctx.addInitScript(() => { const notes = window.__notes = []; Object.defineProperty(Notification, "permission", { get: () => "granted" });
      ServiceWorkerRegistration.prototype.showNotification = async function (title, o) { for (let i = notes.length; i--;) if (notes[i].tag === o.tag) notes.splice(i, 1); notes.push({ title, ...o, close() { notes.splice(notes.indexOf(this), 1); } }); };
      ServiceWorkerRegistration.prototype.getNotifications = async function (f) { return notes.filter(n => !f?.tag || n.tag === f.tag); }; });
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(BASE); await p.waitForFunction(() => window.__t);
    // Twelve days back: some in range, some over, some under, one empty.
    await p.evaluate(() => {
      const { S } = window.__t, st = S.get("settings", {});
      S.set("settings", { ...st, onboarded: true, kcal: { rest: 2000, train: 2400 }, track: "protein", leftN: false });
      const k = n => { const d = new Date(); d.setDate(d.getDate() - n); return S.dayKey(d); };
      const plan = [1900, 2500, 1500, 2050, 0, 2000, 2600, 1950, 1200, 2100, 2000, 1980];
      plan.forEach((kc, i) => kc && S.set("d:" + k(i + 1), { items: [{ id: "e" + i, ts: 1, meal: "l", name: i % 2 ? "Rizoto" : "Chleba s máslem", n: { kcal: kc, p: 80 } }] }));
      S.set("d:" + k(0), { items: [{ id: "today1", ts: 1, meal: "b", name: "Ovesná kaše", n: { kcal: 450, p: 15 } }] });
    });
    await p.waitForTimeout(400); await p.reload(); await p.waitForFunction(() => window.__t); await p.waitForSelector("#prog", { timeout: 15000 }); await p.waitForTimeout(500);
    // Week picture
    const R = await p.evaluate(() => window.__t.recapData("w", 1));
    ok(R.bars.length === 7 && R.logged >= 5, `${lang}: last week has 7 bars, ${R.logged} days logged (${R.title})`);
    if (shots) await p.screenshot({ path: `${shots}/main-${lang}.png` });
    await p.click("#prog", { timeout: 4000 }); await p.waitForTimeout(600);
    const cal = await p.evaluate(() => ({ n: document.querySelectorAll(".cal [data-cal]").length, ok: document.querySelectorAll(".cal .cd.ok").length, hi: document.querySelectorAll(".cal .cd.hi").length, lo: document.querySelectorAll(".cal .cd.lo").length }));
    ok(cal.n >= 1 && cal.ok + cal.hi + cal.lo >= 1, `${lang}: calendar has days and colours ${JSON.stringify(cal)}`);
    await p.click("#cal-p"); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !document.querySelector("#cal-n").disabled), `${lang}: calendar goes back a month`);
    await p.click("#cal-n"); await p.waitForTimeout(200);
    if (shots) await p.screenshot({ path: `${shots}/cal-${lang}.png`, fullPage: false, clip: await p.locator("#calc").boundingBox() });
    await p.click("#recap"); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => document.querySelector(".seg [data-k=w]")?.getAttribute("aria-pressed") === "true" && !!document.querySelector("#rc-box img")), `${lang}: the review opens on this week with a picture`);
    if (shots) { const src = await p.evaluate(() => document.querySelector("#rc-box img").src); const buf = await p.evaluate(async s => { const b = await (await fetch(s)).arrayBuffer(); return [...new Uint8Array(b)]; }, src); fs.writeFileSync(`${shots}/week-${lang}.png`, Buffer.from(buf)); }
    await p.evaluate(() => history.back()); await p.waitForTimeout(500);
    // A tap on a day opens it
    const k2 = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() - 2); return window.__t.S.dayKey(d); });
    const btn = p.locator(`[data-cal="${k2}"]`);
    if (await btn.count()) { await btn.click(); await p.waitForTimeout(700); ok(await p.evaluate(() => !document.querySelector(".page") && /Rizoto|Chleba/.test(document.querySelector("#app").innerText)), `${lang}: a calendar day opens that day`); }
    else ok(true, `${lang}: (two days ago is last month)`);
    // Photo on today's entry
    await p.click("#home"); await p.waitForTimeout(500);
    await p.click('[data-ent="today1"]'); await p.waitForTimeout(500);
    const tmp = path.join(os.tmpdir(), "sousto-ph.png"); fs.writeFileSync(tmp, PNG);
    await p.setInputFiles("#e-pf", tmp); await p.waitForTimeout(800);
    ok(await p.evaluate(() => !!document.querySelector("#e-big img") && !!window.__t.S.get("ph:today1")), `${lang}: a photo is added to the entry`);
    await p.evaluate(() => history.back()); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !!document.querySelector('[data-ent="today1"] img.eph')), `${lang}: the entry shows the photo in the list`);
    if (shots) await p.screenshot({ path: `${shots}/photo-${lang}.png` });
    await p.click('[data-ent="today1"]'); await p.waitForTimeout(500); await p.click("#e-pd"); await p.waitForTimeout(300);
    ok(await p.evaluate(() => !window.__t.S.get("ph:today1", null)), `${lang}: the photo can be removed`);
    await p.evaluate(() => history.back()); await p.waitForTimeout(400);
    // Left today
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.click("#ntf"); await p.waitForTimeout(400);
    await p.click("#nt-left"); await p.waitForTimeout(800);
    const n = await p.evaluate(() => window.__notes.filter(x => x.tag === "left").map(x => x.title + " | " + x.body));
    ok(n.length === 1 && /1[\s,\u00a0]?550/.test(n[0]), `${lang}: the notification says what's left: ${n[0]}`);
    await p.click("#nt-left"); await p.waitForTimeout(600);
    ok(await p.evaluate(() => !window.__notes.filter(x => x.tag === "left").length), `${lang}: switched off, it goes`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${lang}: nothing scrolls sideways`);
    ok(!errs.length, `${lang}: no script errors ${errs.join(" | ")}`);
    await ctx.close();
  }
  await b.close(); console.log(fails ? fails + " FAILED" : "ALL OK"); process.exit(fails ? 1 : 0);
})();

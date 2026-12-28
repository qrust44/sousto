// The app in a browser, phone and computer, Czech and English, light and dark: it starts, there are no script
// errors or missing files, nothing scrolls sideways, and after the first visit it starts again with no internet.
// Run with the app on :8766 (python3 -m http.server 8766). Nothing leaves this computer: other addresses are cut off.
const { chromium, devices } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8766/";
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const [name, o] of [["phone cs", { ...devices["Pixel 7"], locale: "cs-CZ" }], ["phone en", { ...devices["Pixel 7"], locale: "en-GB" }], ["computer en dark", { viewport: { width: 1280, height: 800 }, locale: "en-GB", colorScheme: "dark" }]]) {
    const c = await b.newContext(o), p = await c.newPage(), errs = [], miss = [];
    await c.route(u => !u.href.startsWith(BASE), r => r.abort());
    p.on("pageerror", e => errs.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/net::ERR_FAILED|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    p.on("response", r => { if (r.url().startsWith(BASE) && r.status() >= 400) miss.push(r.status() + " " + r.url()); });
    await p.goto(BASE, { waitUntil: "load" }); await p.waitForTimeout(2500);
    const lang = await p.evaluate(() => document.documentElement.lang), want = name.includes("cs") ? "cs" : "en";
    ok(lang === want, `${name}: language ${lang}`);
    ok(want === "cs" ? /počítání kalorií/.test(await p.title()) : /calorie tracker/.test(await p.title()), `${name}: tab title in the language (${await p.title()})`);
    ok((await p.evaluate(() => document.body.innerText.trim().length)) > 40, `${name}: something is on screen`);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${name}: nothing scrolls sideways`);
    ok(!errs.length, `${name}: no script errors ${errs.join(" | ")}`);
    ok(!miss.length, `${name}: no missing files ${miss.join(" | ")}`);
    if (name === "phone cs") {
      await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(1500);
      await c.setOffline(true); await p.reload(); await p.waitForTimeout(1500);
      ok((await p.evaluate(() => document.body.innerText.trim().length)) > 40, "offline: starts again with no internet");
      await c.setOffline(false);
    }
    await c.close();
  }
  await b.close(); console.log(fails ? fails + " FAILED" : "ALL OK"); process.exit(fails ? 1 : 0);
})();

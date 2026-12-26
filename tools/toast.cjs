// A message ("Saved", "Added…") that has gone never shows up again when a window opens, a plain one still on screen
// leaves, and one with Undo stays above the window. Run with the app on :8766 (python3 -m http.server 8766).
// Nothing leaves this computer: every other address is cut off.
const { chromium } = require("playwright");
const BASE = process.env.BASE || "http://localhost:8766/";
let fails = 0; const ok = (c, m) => { console.log((c ? "✓ " : "✗ ") + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  for (const colorScheme of ["light", "dark"]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "cs-CZ", colorScheme, serviceWorkers: "block" });
    await ctx.route(u => !u.href.startsWith(BASE), r => r.abort());
    await ctx.route(u => u.pathname.endsWith("/js/app.js"), async r => { const x = await r.fetch(); await r.fulfill({ response: x, body: await x.text() + "\n;window.__t = { toast, openSupport, closeSheet };" }); });
    const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
    await p.goto(BASE); await p.waitForFunction(() => window.__t); await p.waitForTimeout(500);
    const seen = (wait, undo, open) => p.evaluate(async ([wait, undo, open]) => {
      const { toast, openSupport, closeSheet } = window.__t, z = ms => new Promise(r => setTimeout(r, ms));
      toast("Uloženo", undo ? () => {} : null); await z(wait);
      if (open) openSupport();
      const from = performance.now(); let hits = 0, top = null;
      while (performance.now() - from < 700) {
        await new Promise(requestAnimationFrame); const e = document.querySelector(".toast"), r = e.getBoundingClientRect();
        if (performance.now() - from > (wait > 4000 ? 0 : 400) && getComputedStyle(e).visibility === "visible" && r.bottom > 0 && r.top < innerHeight) { hits++; top = r.top; }
      }
      if (open) { closeSheet(); await z(500); }
      return { hits, top };
    }, [wait, undo, open]);
    let r = await seen(600, false, false); ok(r.hits && r.top > 500, colorScheme + ": a message shows, at the bottom");
    r = await seen(4500, false, true); ok(!r.hits, colorScheme + ": a message that has gone stays gone when a window opens");
    r = await seen(600, false, true); ok(!r.hits, colorScheme + ": a plain message still on screen leaves when a window opens");
    r = await seen(600, true, true); ok(r.hits && r.top < 60, colorScheme + ": a message with Undo stays, above the window");
    r = await seen(0, false, true); ok(r.hits && r.top < 60, colorScheme + ": a message that came with the window shows above it");
    ok(!errs.length, colorScheme + ": no script errors " + errs.join(" | "));
    await ctx.close();
  }
  await b.close(); console.log(fails ? fails + " FAILED" : "ALL OK"); process.exit(fails ? 1 : 0);
})();

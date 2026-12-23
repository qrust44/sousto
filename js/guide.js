// "Add to home screen" guide: pick a phone and a browser, an animated phone shows every tap.
// The same file lives in Panev and Sousto (keep them identical). It imports nothing: the app passes
// its name, address, logo and helpers to makeGuide().
//
// Each browser is drawn as it looks by default (checked December 2026): iOS 26 Safari "Compact" layout
// (back, address, ⋯ at the bottom), Chrome and Firefox on iPhone (Share in the address bar), Brave on
// Android (bottom toolbar with ⋮ on the right), Chrome and Firefox on Android (⋮ in the address bar),
// Samsung Internet (☰ bottom right). Menu rows whose exact order can't be relied on are drawn as plain
// grey bars, never as made-up labels: only the row to tap carries a name.
// Brave on iPhone can't add apps to the home screen, so it sends people to Safari.

const SVG = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const I = {
  back: SVG('<path d="M15 5l-7 7 7 7"/>'),
  fwd: SVG('<path d="M9 5l7 7-7 7"/>'),
  plus: SVG('<path d="M12 5v14M5 12h14"/>'),
  tabs: SVG('<rect x="5" y="5" width="14" height="14" rx="3"/>'),
  share: SVG('<path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8"/>'),
  dots: SVG('<circle cx="12" cy="5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="19" r="1.3"/>'),
  more: SVG('<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>'),
  menu: SVG('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  home: SVG('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>'),
  bookmark: SVG('<path d="M7 4h10v16l-5-4-5 4z"/>'),
  search: SVG('<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>'),
  shield: SVG('<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/>')
};

// Words on the browsers' own buttons, as the phone shows them in Czech and in English.
const W = {
  cs: { share: "Sdílet", home: "Přidat na plochu", add: "Přidat", cancel: "Zrušit", webapp: "Otevřít jako webovou aplikaci",
    install: "Nainstalovat aplikaci", installQ: "Nainstalovat aplikaci?", installBtn: "Nainstalovat", more: "Více", addhome: "Přidat na plochu",
    addpage: "Přidat stránku do", homescreen: "Domovská obrazovka" },
  en: { share: "Share", home: "Add to Home Screen", add: "Add", cancel: "Cancel", webapp: "Open as Web App",
    install: "Install app", installQ: "Install app?", installBtn: "Install", more: "More", addhome: "Add to Home screen",
    addpage: "Add page to", homescreen: "Home screen" }
};

// What to tap, step by step. One line per frame of the animation.
const STEPS = {
  cs: {
    ios: {
      safari: ["Ťukni na ⋯ vpravo vedle adresního řádku dole. (Máš-li v Safari vzhled „Dole“ nebo starší iOS, je v dolní liště rovnou tlačítko Sdílet: ťukni na něj a pokračuj krokem 3.)",
        "V nabídce ťukni na „Sdílet“.",
        "Sjeď dolů a ťukni na „Přidat na plochu“. (Když tam není, přidáš ho přes „Upravit akce“ úplně dole.)",
        "Nech zapnuté „Otevřít jako webovou aplikaci“ a ťukni na „Přidat“ vpravo nahoře."],
      chrome: ["Ťukni na Sdílet (čtvereček se šipkou) vpravo v adresním řádku.",
        "Sjeď dolů a ťukni na „Přidat na plochu“.",
        "Ťukni na „Přidat“ vpravo nahoře."],
      firefox: ["Ťukni na Sdílet (čtvereček se šipkou) v adresním řádku. Když ho tam nevidíš, je v menu ☰.",
        "Sjeď dolů a ťukni na „Přidat na plochu“.",
        "Ťukni na „Přidat“ vpravo nahoře."]
    },
    android: {
      brave: ["Ťukni na ⋮ vpravo v dolní liště. (Když máš dolní lištu vypnutou, je ⋮ vpravo nahoře.)",
        "Ťukni na „Nainstalovat aplikaci“ (ve starších verzích „Přidat na plochu“).",
        "Potvrď „Nainstalovat“."],
      firefox: ["Ťukni na ⋮ vpravo v adresním řádku.",
        "Dole v nabídce ťukni na „Více“.",
        "Ťukni na „Přidat na plochu“.",
        "Potvrď „Přidat“. Když se telefon ještě zeptá, ťukni na „Přidat automaticky“."],
      chrome: ["Ťukni na ⋮ vpravo nahoře.",
        "Ťukni na „Nainstalovat aplikaci“ (nebo „Přidat na plochu“).",
        "Potvrď „Nainstalovat“."],
      samsung: ["Ťukni na ☰ vpravo dole.",
        "Ťukni na „Přidat stránku do“.",
        "Vyber „Domovská obrazovka“.",
        "Potvrď „Přidat“."]
    }
  },
  en: {
    ios: {
      safari: ["Tap ⋯ to the right of the address bar at the bottom. (With Safari's Bottom layout or an older iOS, the Share button sits right in the bottom bar: tap it and go on with step 3.)",
        "Tap “Share” in the menu.",
        "Scroll down and tap “Add to Home Screen”. (If it isn't there, add it with “Edit Actions” at the very bottom.)",
        "Leave “Open as Web App” on and tap “Add” in the top right corner."],
      chrome: ["Tap Share (the square with an arrow) on the right of the address bar.",
        "Scroll down and tap “Add to Home Screen”.",
        "Tap “Add” in the top right corner."],
      firefox: ["Tap Share (the square with an arrow) in the address bar. If you can't see it there, it's in the ☰ menu.",
        "Scroll down and tap “Add to Home Screen”.",
        "Tap “Add” in the top right corner."]
    },
    android: {
      brave: ["Tap ⋮ on the right of the bottom bar. (If you've turned the bottom bar off, ⋮ is in the top right.)",
        "Tap “Install app” (“Add to Home screen” in older versions).",
        "Confirm with “Install”."],
      firefox: ["Tap ⋮ on the right of the address bar.",
        "Tap “More” at the bottom of the menu.",
        "Tap “Add to Home screen”.",
        "Confirm with “Add”. If the phone asks once more, tap “Add automatically”."],
      chrome: ["Tap ⋮ in the top right corner.",
        "Tap “Install app” (or “Add to Home screen”).",
        "Confirm with “Install”."],
      samsung: ["Tap ☰ in the bottom right corner.",
        "Tap “Add page to”.",
        "Choose “Home screen”.",
        "Confirm with “Add”."]
    }
  }
};

// How each browser looks and what each frame shows. In rows, "_" is a grey bar and a name is the row to tap.
// top: icons in the address bar at the top (null = no top bar); bar: icons in the bottom bar;
// compact: iOS 26 Safari's single bottom bar with the address in the middle; hi: the button of frame 1.
const LOOK = {
  ios: {
    safari: { top: null, compact: ["back", "addr", "more"], hi: "more",
      frames: [{}, { pop: "br", rows: ["share", "_", "_", "_", "_"] }, { sheet: 1, icons: 1, rows: ["_", "_", "home", "_"] }, { dlg: "ios", toggle: 1 }] },
    chrome: { top: ["addr:share"], bar: ["back", "fwd", "plus", "tabs", "more"], hi: "share",
      frames: [{}, { sheet: 1, icons: 1, rows: ["_", "_", "home", "_"] }, { dlg: "ios" }] },
    firefox: { top: ["addr:share"], bar: ["back", "fwd", "plus", "tabs", "menu"], hi: "share",
      frames: [{}, { sheet: 1, icons: 1, rows: ["_", "_", "home", "_"] }, { dlg: "ios" }] },
    brave: { safari: 1 }
  },
  android: {
    brave: { top: ["addr:shield"], bar: ["home", "bookmark", "search", "tabs", "dots"], hi: "dots",
      frames: [{}, { pop: "br", rows: ["_", "_", "_", "install", "_"] }, { dlg: "android" }] },
    firefox: { top: ["addr", "tabs", "dots"], hi: "dots",
      frames: [{}, { sheet: 1, rows: ["_", "_", "_", "_", "more"] }, { sheet: 1, rows: ["_", "_", "addhome", "_"] }, { dlg: "android", add: 1 }] },
    chrome: { top: ["addr", "tabs", "dots"], hi: "dots",
      frames: [{}, { pop: "tr", rows: ["_", "_", "_", "install", "_"] }, { dlg: "android" }] },
    samsung: { top: ["addr"], bar: ["back", "fwd", "home", "bookmark", "tabs", "menu"], hi: "menu",
      frames: [{}, { sheet: 1, grid: 1, rows: ["addpage"] }, { sheet: 1, rows: ["_", "homescreen", "_"] }, { dlg: "android", add: 1 }] }
  }
};

export const BROWSERS = { ios: ["safari", "brave", "firefox", "chrome"], android: ["brave", "firefox", "chrome", "samsung"] };
const BNAME = { safari: "Safari", chrome: "Chrome", firefox: "Firefox", brave: "Brave", samsung: "Samsung Internet" };

export function makeGuide({ name, host, logo, t, getLang, esc, toast, isIOS, isAndroid }) {
  const ua = navigator.userAgent;
  const detect = () => navigator.brave ? "brave" : /SamsungBrowser/.test(ua) ? "samsung" : /FxiOS|Firefox/.test(ua) ? "firefox"
    : /CriOS|Chrome/.test(ua) && !/EdgA|EdgiOS|OPR|OPT\//.test(ua) ? "chrome" : isIOS ? "safari" : null;
  const pick = plat => { const d = (plat === "ios" ? isIOS : isAndroid) ? detect() : null; return BROWSERS[plat].includes(d) ? d : BROWSERS[plat][0]; };
  let plat = isAndroid ? "android" : "ios", brow = pick(plat), timer = 0;
  const lang = () => (getLang() === "cs" ? "cs" : "en");

  function phone(lk) {
    const w = W[lang()], ic = k => k === lk.hi ? `<span class="hi" data-f="0">${I[k]}</span>` : `<span class="gi">${I[k]}</span>`;
    const addr = `<span class="addr">${esc(host)}</span>`;
    const addrWith = k => `<span class="addr wi">${esc(host)}${ic(k)}</span>`;
    const top = lk.top ? `<div class="bar top">${lk.top.map(k => k === "addr" ? addr : k.startsWith("addr:") ? addrWith(k.slice(5)) : ic(k)).join("")}</div>` : "";
    const bottom = lk.compact ? `<div class="bar compact">${lk.compact.map(k => k === "addr" ? addr : ic(k)).join("")}</div>`
      : lk.bar ? `<div class="bar">${lk.bar.map(ic).join("")}</div>` : "";
    const page = `<div class="pg ${lk.top ? "t" : ""} ${lk.bar || lk.compact ? "b" : ""}"><i></i><i></i><i style="width:60%"></i><i></i><i style="width:40%"></i></div>`;
    const row = r => r === "_" ? `<div class="row ph"><i></i></div>` : `<div class="row hi2">${esc(w[r])}</div>`;
    const layers = lk.frames.map((f, n) => {
      if (f.pop) return `<div class="menu ${f.pop}" data-l="${n}">${f.rows.map(row).join("")}</div>`;
      if (f.sheet) return `<div class="msheet" data-l="${n}">${f.icons ? `<div class="ics"><i></i><i></i><i></i><i></i></div>` : ""}${f.grid ? `<div class="grid">${Array(7).fill("<i></i>").join("")}<b class="hi2">${esc(w[f.rows[0]])}</b></div>` : f.rows.map(row).join("")}</div>`;
      if (f.dlg === "ios") return `<div class="confirm ios" data-l="${n}"><div class="ct"><span>${esc(w.cancel)}</span><b class="hi">${esc(w.add)}</b></div>
        <div class="ap"><div>${logo()}</div><b>${esc(name)}</b></div>${f.toggle ? `<div class="tg"><span>${esc(w.webapp)}</span><i></i></div>` : ""}</div>`;
      if (f.dlg === "android") return `<div class="confirm and" data-l="${n}"><div class="card"><b>${esc(f.add ? w.addhome : w.installQ)}</b>
        <div class="ap"><div>${logo()}</div><span>${esc(name)}</span></div><div class="ct"><span>${esc(w.cancel)}</span><b class="hi">${esc(f.add ? w.add : w.installBtn)}</b></div></div></div>`;
      return "";
    }).join("");
    return `<div class="mock" id="mock">${page}${top}${bottom}${layers}</div>`;
  }

  function mount(root) {
    const box = root.querySelector("#guide"); if (!box) return;
    if (!BROWSERS[plat].includes(brow)) brow = BROWSERS[plat][0];
    const toSafari = !!LOOK[plat][brow].safari, key = toSafari ? "safari" : brow, lk = toSafari ? LOOK.ios.safari : LOOK[plat][brow];
    const steps = STEPS[lang()][plat][key], url = location.origin + location.pathname;
    box.innerHTML = `<div class="fld"><span>${t("pickBrowser")}</span><div class="seg" role="group"><button data-gp="ios" aria-pressed="${plat === "ios"}">iPhone</button><button data-gp="android" aria-pressed="${plat === "android"}">Android</button></div></div>
      <div class="pills">${BROWSERS[plat].map(b => `<button class="pill" data-gb="${b}" aria-pressed="${b === brow}">${BNAME[b]}</button>`).join("")}</div>
      ${toSafari ? `<div class="msg warn" style="display:grid;gap:10px"><b>${t("braveIosT")}</b><span>${t("braveIosS")}</span>
        <div class="row2" style="flex-wrap:wrap"><a class="btn small" href="x-safari-${esc(url)}" style="text-decoration:none">${t("openSafari")}</a><button class="btn ghost small" id="g-copy">${t("copyLink")}</button></div></div><b>${t("thenSafari")}</b>` : ""}
      ${phone(lk)}${steps.map((k, i) => `<div class="stepbox" data-gs="${i}"><span class="n">${i + 1}</span><span>${esc(k)}</span></div>`).join("")}
      ${plat === "ios" && brow !== "safari" && !toSafari ? `<p class="small">${t("iosNote")}</p>` : ""}`;
    box.querySelectorAll("[data-gp]").forEach(b => b.onclick = () => { plat = b.dataset.gp; brow = pick(plat); mount(root); });
    box.querySelectorAll("[data-gb]").forEach(b => b.onclick = () => { brow = b.dataset.gb; mount(root); });
    const gc = box.querySelector("#g-copy");
    if (gc) gc.onclick = async () => { try { await navigator.clipboard.writeText(url); toast(t("linkCopied")); } catch (_) { toast(url); } };
    clearInterval(timer);
    const n = lk.frames.length; let f = 0;
    const show = () => {
      box.querySelectorAll("[data-l]").forEach(x => x.classList.toggle("on", +x.dataset.l === f));
      box.querySelector("[data-f='0']")?.classList.toggle("hi", f === 0);
      box.querySelectorAll("[data-gs]").forEach(x => x.classList.toggle("on", +x.dataset.gs === f));
      f = (f + 1) % n;
    };
    show();
    box.querySelectorAll("[data-gs]").forEach(x => x.onclick = () => { f = +x.dataset.gs; show(); });
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) timer = setInterval(() => { if (!box.isConnected) return clearInterval(timer); show(); }, 2200);
  }
  return { mount, stop: () => clearInterval(timer), BNAME };
}

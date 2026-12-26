// How the app answers a touch: what you tap gives way for at least 120 ms (.prs, app.css), Android phones give a tiny
// buzz, and crumbs fly when something is logged. Reduced motion on the phone turns the movement and the crumbs off.
const TAP = "button, a[href], label.btn, summary";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let held = null, t0 = 0;
function release() {
  const el = held; if (!el) return;
  held = null; setTimeout(() => el.classList.remove("prs"), Math.max(0, 120 - (performance.now() - t0)));
}
export function initFeel() {
  const o = { capture: true, passive: true };
  addEventListener("pointerdown", e => {
    const el = e.button > 0 ? null : e.target.closest?.(TAP); if (!el || el.disabled) return;
    release(); held = el; t0 = performance.now(); el.classList.add("prs");
  }, o);
  for (const ev of ["pointerup", "pointercancel", "dragstart", "scroll"]) addEventListener(ev, release, o);
  addEventListener("click", e => {
    if (e.target.closest?.("button") && matchMedia("(pointer: coarse)").matches && !calm()) try { navigator.vibrate?.(8); } catch (_) {}
  }, o);
}
// Crumbs from a bite: a few round pieces fly off and drop.
export function crumbs(el, n = 9) {
  if (!el?.animate || calm()) return;
  const r = el.getBoundingClientRect(); if (!r.width) return;
  const box = document.createElement("div"); box.className = "chomp"; box.setAttribute("aria-hidden", "true");
  box.style.left = r.left + r.width / 2 + "px"; box.style.top = r.top + r.height / 2 + "px";
  for (let i = 0; i < n; i++) {
    const d = document.createElement("i"), a = -Math.PI * (i + Math.random()) / n, s = 5 + Math.random() * 7, far = 40 + Math.random() * 50, x = Math.cos(a) * far, y = Math.sin(a) * far;
    d.className = "c" + i % 3; d.style.width = d.style.height = s + "px"; box.append(d);
    d.animate([{ transform: "translate(-50%,-50%) scale(.5)" }, { transform: `translate(${x}px,${y}px) scale(1)`, offset: .45, easing: "ease-in" }, { transform: `translate(${x * 1.25}px,${y + 70}px) scale(.2)`, opacity: 0 }], { duration: 620 + Math.random() * 200, easing: "cubic-bezier(.15,.7,.4,1)", fill: "forwards" });
  }
  document.body.append(box); setTimeout(() => box.remove(), 900);
}

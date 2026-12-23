(() => {
  const q = document.getElementById("q"), none = document.getElementById("none");
  const fold = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const items = [...document.querySelectorAll("li[data-s]")], groups = [...document.querySelectorAll(".grp")];
  q.addEventListener("input", () => {
    const words = fold(q.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const li of items) { const ok = words.every(w => li.dataset.s.includes(w)); li.hidden = !ok; if (ok) shown++; }
    for (const g of groups) g.hidden = !g.querySelector("li:not([hidden])");
    none.hidden = shown > 0;
  });
})();

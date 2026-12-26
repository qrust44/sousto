// Sousto's pictograms: one drawing style (24 px grid, thick round line, one filled detail), always black on a
// coloured tile. A colour stands for the same thing everywhere: mango = breakfast and carbs, pistachio = lunch and
// energy, blueberry = dinner and fat, raspberry = snacks and protein, water = drinks.
const F = 'fill="currentColor" stroke="none"';
const D = {
  // what to track
  one: '<path d="M12 3.2c.6 3.4 5.8 5.2 5.8 10.6A5.9 5.9 0 0 1 12 20a5.9 5.9 0 0 1-5.8-6.2c0-2.6 1.5-4 2.3-5.6.7 1.3 1.3 1.8 2 2.1C10.3 7.7 10.7 5.2 12 3.2z"/>',
  protein: `<path d="M5 9v6M8 6.5v11M16 6.5v11M19 9v6M8 12h8"/>`,
  macros: `<path d="M12 12V3.5A8.5 8.5 0 1 0 20.5 12z"/><path ${F} d="M15 3.7a8.5 8.5 0 0 1 5.3 5.3H15z"/>`,
  all: `<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" ${F}/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" ${F}/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>`,
  // goal
  lose: '<path d="M4 6.5l6 6 3.5-3.5L20 16M20 10.5V16h-5.5"/>',
  keep: '<path d="M4 9.2h16M4 14.8h16"/>',
  gain: '<path d="M4 17.5l6-6 3.5 3.5L20 8M20 13.5V8h-5.5"/>',
  // how you eat
  omni: '<path d="M7.5 3.5v17M4.5 3.5v4.2a3 3 0 0 0 6 0V3.5M17 20.5v-6.5M17 14c-2.2 0-3-2-3-5.2s1.3-5.3 3-5.3z"/>',
  veg: `<path d="M13.8 10.2c2.2 2.2-3.8 8.3-9.3 9.3 1-5.5 7.1-11.5 9.3-9.3z"/><path d="M14 10c-.8-2.3 0-4.5 1.7-6M14 10c2.3.8 4.5 0 6-1.7M14 10l4.5-4.5"/>`,
  vegan: '<path d="M5 19c0-9 5-14 15-14.5C20 14.5 14.5 19.5 7.5 17M5 20.5C6.5 15.5 9.5 12 14 9.8"/>',
  pesc: `<path d="M3.5 12c3-4.3 9-5.8 13-1.5l4-3v9l-4-3c-4 4.3-10 2.8-13-1.5z"/><circle cx="8" cy="11.3" r="1.2" ${F}/>`,
  lowcarb: '<path d="M7 20V11.5C4.5 10.8 4 9 4.5 7.5 5.3 5 8.5 4 12 4s6.7 1 7.5 3.5c.5 1.5 0 3.3-2.5 4V20zM9.5 16l5-5"/>',
  carni: `<path d="M13 4.5c4.5-.8 7.5 2 7 6.2-.6 4.6-5.5 8.5-10.5 8.3-3.5-.1-6-2-5.5-5 .5-2.7 3.3-2.6 4.8-4.6 1.3-1.8 1.7-4.4 4.2-4.9z"/><circle cx="14.5" cy="10" r="1.9" ${F}/>`,
  // a normal day
  sit: '<path d="M7 4v9h9v7M7 20v-7M7 16.5h9M11 9.5h4"/>',
  walk: `<circle cx="13" cy="4.7" r="1.9" ${F}/><path d="M7.5 12l2-3.5L13 8l2 3.5 3 1M12.5 9l-1.5 5 3.5 2.5 1 4M10.5 15l-3 5"/>`,
  shoe: '<path d="M4 8.5v8.5h16c.5-3-1.5-4-4-4.5-2.3-.5-3.8-2.5-5-5-2 2-5 2-7 1zM4 14.5h6M11.5 11l1.8-1M13.5 12.8l1.5-1.3"/>',
  job: '<path d="M13.5 8.5 5 17l2.5 2.5 8.5-8.5M11 6l3-2.5h4L21 7l-3.5 4z"/>',
  // meals
  m_b: `<path d="M5 9h11v5.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5zM16 10.5h1.5a2.3 2.3 0 0 1 0 4.6H16M8.5 3.5v2M12.5 3.5v2"/>`,
  m_l: '<path d="M3.5 11.5h17a8.5 8.5 0 0 1-5.5 8H9a8.5 8.5 0 0 1-5.5-8zM8 8c0-1.5 1.5-1.5 1.5-3.5M13 8c0-1.5 1.5-1.5 1.5-3.5"/>',
  m_d: `<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/><circle cx="16.5" cy="6.5" r="1.3" ${F}/>`,
  m_s: '<path d="M12 8c-2-1.7-7.5-1.3-7.5 4.5 0 4.5 3 8 5 8 1 0 1.5-.6 2.5-.6s1.5.6 2.5.6c2 0 5-3.5 5-8C19.5 6.7 14 6.3 12 8zM12 8c0-2.3 1-4 3-4.5"/>',
  // drinks
  water: `<path d="M6 4h12l-1.5 16h-9z"/><path ${F} d="M7.3 11.5c1.6-1 3 .9 4.7 0s3-.9 4.7 0L15.8 19H8.2z"/>`,
  sparkling: `<path d="M6 4h12l-1.5 16h-9z"/><circle cx="10.2" cy="15.5" r="1.3" ${F}/><circle cx="13.6" cy="12" r="1.3" ${F}/><circle cx="10.5" cy="8.5" r="1.1" ${F}/>`,
  tea: `<path d="M4.5 8h12v5.5A4.5 4.5 0 0 1 12 18H9a4.5 4.5 0 0 1-4.5-4.5zM16.5 9.5H18a2.3 2.3 0 0 1 0 4.6h-1.5M4 21h13"/><path d="M10.5 8v3"/><rect x="8.8" y="11" width="3.4" height="3.4" rx=".8" ${F}/>`,
  coffee: `<path d="M4.5 9h12v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4zM16.5 10.5H18a2.2 2.2 0 0 1 0 4.4h-1.5M4 21h13M8.5 6c0-1.2 1-1.2 1-2.5M12.5 6c0-1.2 1-1.2 1-2.5"/>`,
  latte: `<path d="M7 4h10l-1.3 16H8.3z"/><path ${F} d="M7.9 13h8.2l-.6 6h-7z"/><path d="M7.5 8.5h9"/>`,
  milk: '<path d="M8 7.5 9.5 4h5L16 7.5M8 7.5 6.5 11v9.5h11V11L16 7.5zM6.5 14h11"/>',
  juice: `<path d="M6 8h12l-1.3 12.5H7.3zM12 8l1.5-5H16"/><circle cx="12" cy="14.5" r="2.3" ${F}/>`,
  soda: '<path d="M6.5 8.5h11L16.2 20.5H7.8zM5.5 8.5h13M12.5 8.5l1-5.5h3M7.3 13.5h9.4"/>',
  zero: '<path d="M6.5 8.5h11L16.2 20.5H7.8zM5.5 8.5h13M12.5 8.5l1-5.5h3"/><ellipse cx="12" cy="14.5" rx="1.7" ry="2.4"/>',
  energy: `<path d="M8 3.5h8l1 3v12l-1 2H8l-1-2v-12z"/><path ${F} d="M13 7.5 9 13h2.5l-.8 4 4.3-5.7h-2.6z"/>`,
  energy0: '<path d="M8 3.5h8l1 3v12l-1 2H8l-1-2v-12z"/><path d="M12.7 8.5 10 12.5h4l-2.7 4"/>',
  beer: `<path d="M5.5 8h10v12.5h-10zM15.5 10.5H18a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-2.5M9 12v5M12 12v5"/><path ${F} d="M4.5 8.5a2.5 2.5 0 0 1 2-4 3.5 3.5 0 0 1 6.3-.7A2.5 2.5 0 0 1 16.5 6c0 1.5-.8 2.5-2 2.5z"/>`,
  // screens and settings
  today: '<circle cx="12" cy="12" r="7.5" stroke-width="4" stroke-dasharray="37 10.1" transform="rotate(-10 12 12)"/>',
  idea: '<path d="M9 17.5h6M10 20.5h4M8.5 14.5a6 6 0 1 1 7 0c-.6.5-.8 1.2-.8 3H9.3c0-1.8-.2-2.5-.8-3z"/>',
  chart: '<path d="M5 20v-7M12 20V4M19 20V9.5" stroke-width="3.2"/>',
  sliders: `<path d="M4 7.5h7M17 7.5h3M4 16.5h3M13 16.5h7"/><circle cx="14" cy="7.5" r="2.7" ${F}/><circle cx="10" cy="16.5" r="2.7" ${F}/>`,
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17"/>',
  look: `<circle cx="12" cy="12" r="8.5"/><path ${F} d="M12 3.5a8.5 8.5 0 0 1 0 17z"/>`,
  ruler: '<path d="M4 15.5 15.5 4 20 8.5 8.5 20zM8 11.5l2 2M11 8.5l2.5 2.5M14 5.5l2 2"/>',
  drop: '<path d="M12 3.5s6.5 6.4 6.5 10.8a6.5 6.5 0 0 1-13 0C5.5 9.9 12 3.5 12 3.5z"/><path d="M12 17.3a3 3 0 0 1-3-3"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.8h4"/>',
  target: `<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.2" ${F}/>`,
  person: `<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-4 3.6-6 7.5-6s6.7 2 7.5 6"/>`,
  phone: '<rect x="6.5" y="3" width="11" height="18" rx="2.8"/><path d="M10.8 17.8h2.4"/>',
  link: '<path d="M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7L12 17"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 11a3.8 3.8 0 0 1-.5 7.5zM12 16v-4.5M10 13.3l2-2 2 2"/>',
  data: '<ellipse cx="12" cy="6" rx="7.5" ry="2.8"/><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/>',
  bolt: `<path ${F} d="M13.5 2.5 5 13.5h5.5L9.5 21.5 19 10h-6z"/>`,
  flame: `<path ${F} d="M12.5 2.5c.4 3.6 6 5.6 6 11.2A6.3 6.3 0 0 1 12 20.5a6.3 6.3 0 0 1-6.5-6.6c0-2.8 1.6-4.3 2.5-6 .7 1.4 1.3 2 2.1 2.3 0-2.7.6-6 2.4-7.7z"/>`,
  lock: `<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/><circle cx="12" cy="15.5" r="1.3" ${F}/>`,
  scan: '<path d="M3.5 7.5V4h3.5M17 4h3.5v3.5M20.5 16.5V20H17M7 20H3.5v-3.5M7.5 8.5v7M10.5 8.5v7M13.5 8.5v7M16.5 8.5v7"/>'
};
export const G = k => `<svg class="g" viewBox="0 0 24 24" aria-hidden="true">${D[k] || ""}</svg>`;
// A pictogram on its coloured tile. Text (like "3–4×") works in place of a drawing.
export const tile = (k, c = "pis", cls = "") => `<span class="tile t-${c} ${cls}" aria-hidden="true">${D[k] ? G(k) : `<b>${k}</b>`}</span>`;

// The big bitten ring in the black heads. f = how much of it is eaten through (0–1, the bite sits at its end),
// inside it a pictogram. Same geometry as the ring on Today.
let n = 0;
export function bigRing(k, f = .86, c = "pis") {
  const id = "br" + n++, R = 80, L = 2 * Math.PI * R, deg = -90 + 360 * f;
  const b = [-14, 0, 14].map(o => { const a = (deg + o) * Math.PI / 180; return `<circle cx="${(100 + 97 * Math.cos(a)).toFixed(1)}" cy="${(100 + 97 * Math.sin(a)).toFixed(1)}" r="14"/>`; }).join("");
  return `<span class="bring t-${c}" aria-hidden="true"><svg viewBox="0 0 200 200"><mask id="${id}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="240" height="240"><rect x="-20" y="-20" width="240" height="240" fill="#fff"/><g class="bb">${b}</g></mask><circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--line)" stroke-width="26"/><circle class="ra" cx="100" cy="100" r="${R}" fill="none" stroke="var(--tc)" stroke-width="26" stroke-linecap="round" stroke-dasharray="${(L * f).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 100 100)" mask="url(#${id})"/></svg>${k ? G(k) : ""}</span>`;
}

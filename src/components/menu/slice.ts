// Draws a pizza al trancio cross-section from its toppings: baked crust, San Marzano, mozzarella, then each topping.
// Deterministic per dish (seeded), so a pizza always looks the same. Width grows with the portion (1 = normal slice).

const rng = (seed: number) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
const f = (n: number) => Math.round(n * 10) / 10;

/* Each topping: how it is drawn and its main colour (also used for the swatch next to its name). */
const disc = (fill: string, speck: string, ring?: string) => `<ellipse rx="6.6" ry="3" fill="${fill}"${ring ? ` stroke="${ring}" stroke-width=".9"` : ''}/><circle cx="-2.3" cy="-.5" r=".9" fill="${speck}"/><circle cx="1.8" cy=".6" r=".8" fill="${speck}"/><circle cx="3.4" cy="-.7" r=".6" fill="${speck}"/>`;
const ribbon = (fill: string, edge: string) => `<path d="M-9 0q4.5-4 9 0t9 0l-.6 3.2q-4.2-3.6-8.4 0t-8.4 0Z" fill="${fill}"/><path d="M-9 0q4.5-4 9 0t9 0" fill="none" stroke="${edge}" stroke-width="1"/>`;
const crumble = (fill: string, dark: string) => `<circle r="2.6" fill="${fill}"/><circle cx="3.6" cy=".8" r="2.1" fill="${fill}"/><circle cx="-3.2" cy="1" r="1.8" fill="${dark}"/><circle cx="1" cy="-1.6" r="1.1" fill="${dark}"/>`;
const leaf = (fill: string, vein: string) => `<path d="M-7 0C-4-3.4 3-3.6 7 0 3 3.2-4 3.2-7 0Z" fill="${fill}"/><path d="M-6 0H6" stroke="${vein}" stroke-width=".7"/>`;
const blob = (fill: string, mark?: string) => `<path d="M-6 1.6C-6.6-1.6-2-3.6 1-3s5.8 1.4 5.2 3.8-3.8 2.4-6.4 2.2-5.2-.4-5.8-2.4Z" fill="${fill}"/>${mark ? `<circle cx="-1.6" cy="-.6" r=".8" fill="${mark}"/><circle cx="2" cy=".4" r=".7" fill="${mark}"/><circle cx=".2" cy="1.4" r=".6" fill="${mark}"/>` : ''}`;
const TOPPINGS: Record<string, { color: string; art: string }> = {
  cotto: { color: '#EBA3A0', art: ribbon('#F0B4B0', '#D98884') },
  crudo: { color: '#D9727A', art: ribbon('#E28A90', '#C65A62') },
  speck: { color: '#A94A44', art: ribbon('#B85A52', '#7E302C') },
  bresaola: { color: '#8C2A30', art: ribbon('#9A3138', '#6A1C22') },
  pancetta: { color: '#E8B2A2', art: ribbon('#F1C6B6', '#C9705E') },
  'pancetta affumicata': { color: '#C98468', art: ribbon('#D99A7E', '#9E5238') },
  lardo: { color: '#F7EEE6', art: ribbon('#FBF4EE', '#EBC9C2') },
  salame: { color: '#B53A3F', art: disc('#C2454A', '#F3C3B8') },
  'salame piccante': { color: '#9E2226', art: disc('#A8282C', '#F2A089', '#7A1518') },
  spianata: { color: '#B32F2B', art: disc('#BE3630', '#F4B89E') },
  'spianata Calabra': { color: '#B32F2B', art: disc('#BE3630', '#F4B89E') },
  wurstel: { color: '#D99560', art: disc('#E3A36D', '#F3CFA6', '#B9733E') },
  salsiccia: { color: '#A65A44', art: crumble('#B66A50', '#8E4532') },
  "'nduja": { color: '#C8401E', art: crumble('#D24A22', '#A83414') },
  tonno: { color: '#BFA88C', art: crumble('#CDB79C', '#A88E70') },
  grana: { color: '#EFD9A0', art: `<path d="M-4 1 0-3 4 .5 1 2.6Z" fill="#F2DEA8"/><path d="M3 2.4 6-.4 7.4 2Z" fill="#E7CE8E"/>` },
  acciughe: { color: '#6F675A', art: `<ellipse rx="8" ry="1.3" fill="#7A6F60"/><path d="M-7 0H7" stroke="#B9B0A2" stroke-width=".4"/>` },
  funghi: { color: '#A57B52', art: `<path d="M-5.6 0a5.6 4.2 0 0 1 11.2 0Z" fill="#B48A60"/><rect x="-1.6" y="-.2" width="3.2" height="3.6" rx="1" fill="#E9D3B3"/>` },
  olive: { color: '#3A2A30', art: `<ellipse rx="3.3" ry="2.6" fill="none" stroke="#3A2A30" stroke-width="1.9"/>` },
  capperi: { color: '#6E7F3C', art: `<circle r="1.7" fill="#71833E"/><circle cx="3.4" cy="1" r="1.5" fill="#5F7033"/>` },
  carciofi: { color: '#8FA14E', art: `<path d="M-5 1C-3-3 3-3 5 1 2 3-2 3-5 1Z" fill="#97A95A"/><path d="M-2.6 1.2C-1.4-1.4 1.4-1.4 2.6 1.2" fill="none" stroke="#D8DFA6" stroke-width=".8"/>` },
  carciofini: { color: '#8FA14E', art: `<path d="M-4 1C-2.4-2.4 2.4-2.4 4 1 1.6 2.6-1.6 2.6-4 1Z" fill="#97A95A"/><path d="M-2 1.1C-1-1 1-1 2 1.1" fill="none" stroke="#D8DFA6" stroke-width=".7"/>` },
  'verdure grigliate': { color: '#6E9A3C', art: `<rect x="-7" y="-1.6" width="14" height="3.2" rx="1.6" fill="#7DA548"/><path d="M-4-1.6-5.4 1.6M0-1.6-1.4 1.6M4-1.6 2.6 1.6" stroke="#3E5520" stroke-width=".8"/>` },
  zucchine: { color: '#6C9A3B', art: `<ellipse rx="5" ry="2.6" fill="#5E8C30"/><ellipse rx="3.6" ry="1.7" fill="#E7EDB8"/>` },
  melanzane: { color: '#4C2F52', art: `<ellipse rx="5.4" ry="2.8" fill="#4C2F52"/><ellipse rx="4.2" ry="1.9" fill="#E9DDB8"/>` },
  trevisana: { color: '#7D1F3E', art: leaf('#8A2547', '#F3D6DF') },
  rucola: { color: '#3E7D2E', art: `<path d="M-7 0-5-1.6-3.6-.2-2-2.2-.4-.4 1.4-2.4 2.8-.4 4.6-1.8 7 0 4.4 1.6 1 2.2-3 1.8Z" fill="#45882F"/>` },
  friarielli: { color: '#2F5D2A', art: leaf('#356A2E', '#86B06E') },
  pomodorini: { color: '#E0352B', art: `<path d="M-4.4 0a4.4 4.4 0 0 1 8.8 0Z" fill="#E43B2E"/><circle cx="-1.4" cy="-1.2" r=".6" fill="#F7D26B"/><circle cx="1.4" cy="-1.4" r=".6" fill="#F7D26B"/>` },
  peperoni: { color: '#E04B2B', art: `<rect x="-6" y="-1.5" width="12" height="3" rx="1.5" fill="#E2512E"/><rect x="-2" y=".2" width="10" height="2.6" rx="1.3" fill="#F0B531"/>` },
  cipolle: { color: '#B98BB4', art: `<ellipse rx="5" ry="1.8" fill="none" stroke="#C69CC2" stroke-width="1.1"/>` },
  peperoncino: { color: '#C1121F', art: `<path d="M-5 0C-2-2 3-1.6 5 .4 2 1.6-2 1.6-5 0Z" fill="#C8161F"/><path d="M5 .4 6.6-1" stroke="#3E7D2E" stroke-width=".9"/>` },
  origano: { color: '#5D7A3A', art: `<circle r=".8" fill="#5D7A3A"/><circle cx="3" cy="-.6" r=".7" fill="#5D7A3A"/><circle cx="-3" cy=".5" r=".7" fill="#5D7A3A"/>` },
  zola: { color: '#E9E1C6', art: blob('#F1E9CF', '#7D8FA8') },
  scamorza: { color: '#D9B072', art: blob('#E3BC7E', '#B98A45') },
  brié: { color: '#F3EBD6', art: `<path d="M-6 2 6 2 0-3Z" fill="#F7F0DD" stroke="#E2D3B0" stroke-width="1"/>` },
  briè: { color: '#F3EBD6', art: `<path d="M-6 2 6 2 0-3Z" fill="#F7F0DD" stroke="#E2D3B0" stroke-width="1"/>` },
  bufala: { color: '#FFFFFF', art: blob('#FFFFFF') + '<path d="M-6 1.6C-6.6-1.6-2-3.6 1-3s5.8 1.4 5.2 3.8" fill="none" stroke="#E7DFCC" stroke-width=".8"/>' },
  'mozzarella di bufala': { color: '#FFFFFF', art: blob('#FFFFFF') + '<path d="M-6 1.6C-6.6-1.6-2-3.6 1-3s5.8 1.4 5.2 3.8" fill="none" stroke="#E7DFCC" stroke-width=".8"/>' },
};
const ALIAS: Record<string, string> = { 'spianata calabra': 'spianata', brie: 'brié', gorgonzola: 'zola', alici: 'acciughe', 'prosciutto cotto': 'cotto', 'prosciutto crudo': 'crudo', radicchio: 'trevisana', würstel: 'wurstel', nduja: "'nduja", cipolla: 'cipolle' };
const known = (name: string) => { const key = name.trim().toLowerCase(); return TOPPINGS[ALIAS[key] ?? key]; };
/** Tomato and mozzarella are drawn as layers, not as toppings. */
export const BASE = ['pomodoro', 'mozzarella'];
export const toppingColor = (name: string) => known(name)?.color || (name.toLowerCase() === 'pomodoro' ? '#C92A1F' : name.toLowerCase() === 'mozzarella' ? '#FFF4DC' : '#CDBBA0');

/**
 * @param ingredients Italian ingredient names, or 'any' for a build-your-own slice (empty dashed spots on top).
 * Tomato draws the sauce layer and mozzarella the cheese layer; everything else becomes toppings.
 */
export function slice(ingredients: string[] | 'any', { seed, portion = 1, compact = false }: { seed: string; portion?: number; compact?: boolean }) {
  const lower = ingredients === 'any' ? BASE : ingredients.map(x => x.trim().toLowerCase());
  const toppings = ingredients === 'any' ? 'any' : ingredients.filter(x => !BASE.includes(x.trim().toLowerCase()));
  const sauceOn = lower.includes('pomodoro'), cheeseOn = lower.includes('mozzarella');
  const k = compact ? 1.6 : 1; // small drawings get fewer, bigger toppings so they still read
  const r = rng(hash(seed)), W = Math.round(120 * portion), H = 84;
  let s = `<svg class="art-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true" focusable="false">`;
  // Crust: tall and airy, darker where it met the tray.
  s += `<g class="crust"><rect x="2" y="42" width="${W - 4}" height="38" rx="8" fill="#DDA54E"/><rect x="2" y="70" width="${W - 4}" height="10" rx="5" fill="#B57A2E"/><rect x="4" y="44" width="${W - 8}" height="3" rx="1.5" fill="#E9BC68"/>`;
  for (let i = 0, n = Math.round(9 * portion); i < n; i++) s += `<ellipse cx="${f(8 + r() * (W - 16))}" cy="${f(50 + r() * 17)}" rx="${f(1.2 + r() * 2.6)}" ry="${f(.9 + r() * 1.6)}" fill="#F3D493" opacity=".85"/>`;
  s += '</g>';
  // San Marzano: a wavy red layer.
  let path = `M2 47 L2 ${f(39 + r() * 2)}`;
  for (let x = 12; x <= W - 2; x += 10) path += ` Q${x - 5} ${f(37 + r() * 3)} ${Math.min(x, W - 2)} ${f(39 + r() * 2)}`;
  s += `<path class="sauce" d="${path} L${W - 2} 47 Z" fill="${sauceOn ? '#C92A1F' : '#E9BC68'}"/>`;
  // Mozzarella: melted, with a few drips into the sauce.
  let top = `M3 ${f(37 + r())}`, bottom = '';
  for (let x = 9; x <= W - 3; x += 8) top += ` Q${x - 4} ${f(31.5 + r() * 2.5)} ${Math.min(x, W - 3)} ${f(34 + r() * 2)}`;
  for (let x = W - 3; x >= 3; x -= 8) { const drip = r() < .22; bottom += ` Q${x + 3} ${f(drip ? 46 + r() * 3 : 41 + r() * 1.5)} ${Math.max(x - 6, 3)} ${f(40 + r() * 1.5)}`; }
  if (cheeseOn) s += `<g class="cheese"><path d="${top} L${W - 3} 40${bottom} Z" fill="#FFF4DC"/><ellipse cx="${f(W * .3)}" cy="35.6" rx="6" ry="1" fill="#FFFDF6"/><ellipse cx="${f(W * .72)}" cy="35.2" rx="4" ry=".8" fill="#FFFDF6"/></g>`;
  // Toppings, mixed across the slice; build-your-own shows empty dashed spots instead.
  s += '<g class="layer-tops">';
  if (toppings === 'any') {
    const n = Math.round(4 * portion);
    for (let i = 0; i < n; i++) { const x = f(14 + i * (W - 28) / (n - 1)), y = f(26 + (i % 2) * 4); s += `<g class="p" style="--i:${i}"><g transform="translate(${x} ${y})"><circle r="6" fill="none" stroke="#231F1B" stroke-opacity=".38" stroke-width="1" stroke-dasharray="2.2 2"/><path d="M-2.4 0h4.8M0-2.4v4.8" stroke="#231F1B" stroke-opacity=".45" stroke-width="1"/></g></g>`; }
  } else if (toppings.length) {
    const per = Math.max(compact ? 1 : 2, Math.round((compact ? 7 : 13) / toppings.length)), pieces: string[] = [];
    toppings.forEach((name: string) => { for (let k = 0; k < Math.round(per * portion); k++) pieces.push(name); });
    for (let i = pieces.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pieces[i], pieces[j]] = [pieces[j], pieces[i]]; }
    const step = (W - 20) / Math.max(1, pieces.length - 1);
    pieces.map((name, i) => ({ name, x: f(10 + i * step + (r() - .5) * 5), y: f(compact ? 27 + r() * 5 : 24 + r() * 9), a: Math.round((r() - .5) * 40) }))
      .sort((a, b) => a.y - b.y)
      .forEach((p, i) => { s += `<g class="p" style="--i:${i}"><g transform="translate(${p.x} ${p.y}) rotate(${p.a}) scale(${k})">${known(p.name)?.art || blob('#CDBBA0')}</g></g>`; });
  }
  return `${s}</g></svg>`;
}

// Draws each drink as a see-through cup with its real layers, bottom to top. The drawing explains the drink.

const C: Record<string, string> = {
  espresso: '#3A2216', crema: '#C98B3F', milk: '#F6EEDF', foam: '#FFFDF8', cocoa: '#5A2E1C', liqueur: '#E2B95A',
  shaken: '#5B3A26', shakenFoam: '#D7AE78', cream: '#CDA57C', americano: '#6E4529', orzo: '#7A4E2D', ginseng: '#C9A06F',
  tea: '#C27A2E', chocolate: '#4A2414', milkCoffee: '#C8A27C', ice: '#E8F3F1',
  spritz: '#EC6A2C', wine: '#7A1A2A', sparkling: '#F1DD9B', amaro: '#4A1C12', orangeJuice: '#F7A12A', juice: '#E9B44C', water: '#D6ECF1',
};
export const LAYER_NAMES: Record<string, { it: string; en: string }> = {
  espresso: { it: 'espresso', en: 'espresso' }, crema: { it: 'crema', en: 'crema' }, milk: { it: 'latte caldo', en: 'hot milk' },
  foam: { it: 'schiuma di latte', en: 'milk foam' }, cocoa: { it: 'cacao', en: 'cocoa' }, liqueur: { it: 'liquore', en: 'liqueur' },
  shaken: { it: 'caffè shakerato', en: 'shaken coffee' }, shakenFoam: { it: 'schiuma di caffè', en: 'coffee foam' }, cream: { it: 'crema di caffè montata', en: 'whipped coffee cream' },
  americano: { it: 'espresso e acqua calda', en: 'espresso and hot water' }, orzo: { it: 'orzo', en: 'barley coffee' }, ginseng: { it: 'ginseng', en: 'ginseng coffee' },
  tea: { it: 'tè', en: 'tea' }, chocolate: { it: 'cioccolata', en: 'chocolate' }, milkCoffee: { it: 'latte e caffè', en: 'milk and coffee' }, ice: { it: 'ghiaccio', en: 'ice' },
  spritz: { it: 'spritz', en: 'spritz' }, wine: { it: 'vino', en: 'wine' }, sparkling: { it: 'spumante', en: 'sparkling wine' }, amaro: { it: 'amaro', en: 'amaro' },
  orangeJuice: { it: 'spremuta', en: 'fresh juice' }, juice: { it: 'succo di frutta', en: 'fruit juice' }, water: { it: 'acqua', en: 'water' },
};
export const layerColor = (key: string) => C[key];

// Vessels: the liquid area (also the clip) and how far up it fills (y top..bottom of the inside).
type Vessel = { body: string; top: number; bottom: number; handle?: string; saucer?: boolean; glass?: boolean; stem?: number };
const V: Record<string, Vessel> = {
  wine: { body: 'M24 12H76C76 42 67 57 50 57C33 57 24 42 24 12Z', top: 12, bottom: 57, glass: true, stem: 57 },
  flute: { body: 'M38 6H62L58.5 55C57.8 61 42.2 61 41.5 55Z', top: 6, bottom: 60, glass: true, stem: 60 },
  tumbler: { body: 'M24 32H76L72 86H28Z', top: 32, bottom: 86, glass: true },
  tazzina: { body: 'M24 40H76L72.5 72C71.6 79 67 82 60 82H40C33 82 28.4 79 27.5 72Z', top: 40, bottom: 82, handle: 'M75.5 48C86 47 89 54 86 60C83.5 65 78 66 73.5 65', saucer: true },
  tazza: { body: 'M14 34H86L81 70C79.5 80 73 85 62 85H38C27 85 20.5 80 19 70Z', top: 34, bottom: 85, handle: 'M84.5 44C96 43 99 52 95.5 59C92.5 65 86 67 80.5 66', saucer: true },
  tall: { body: 'M30 8H70L66.5 88H33.5Z', top: 8, bottom: 88, glass: true },
  small: { body: 'M28 30H72L68.5 84H31.5Z', top: 30, bottom: 84, glass: true },
  coppa: { body: 'M14 24H86L50 62Z', top: 24, bottom: 62, glass: true, stem: 62 },
  mug: { body: 'M20 30H80L77 78C76.4 83 72 86 66 86H34C28 86 23.6 83 23 78Z', top: 30, bottom: 86, handle: 'M79.5 40C92 39 95 50 91 58C88 64 82 66 77.5 65' },
};

// Recipes: vessel, how full (0–1) and the layers bottom → top as [colour key, share].
type Recipe = { v: string; fill: number; layers?: [string, number][]; split?: [string, string]; steam?: boolean; ice?: boolean; dollop?: boolean; dust?: boolean; tag?: boolean; orange?: boolean; fizz?: boolean; pulp?: boolean };
export const CUPS: Record<string, Recipe> = {
  espresso: { v: 'tazzina', fill: .55, layers: [['espresso', .8], ['crema', .2]], steam: true },
  corretto: { v: 'tazzina', fill: .62, layers: [['liqueur', .28], ['espresso', .56], ['crema', .16]], steam: true },
  shakerato: { v: 'coppa', fill: .96, layers: [['shaken', .55], ['shakenFoam', .45]], ice: true },
  shakeratoCorretto: { v: 'coppa', fill: .96, layers: [['liqueur', .22], ['shaken', .42], ['shakenFoam', .36]], ice: true },
  crema: { v: 'small', fill: .78, layers: [['cream', 1]], dollop: true },
  americano: { v: 'tazza', fill: .82, layers: [['americano', .9], ['crema', .1]], steam: true },
  orzo: { v: 'tazzina', fill: .58, split: ['orzo', 'ginseng'], steam: true },
  orzoGrande: { v: 'tazza', fill: .78, split: ['orzo', 'ginseng'], steam: true },
  latte: { v: 'tall', fill: .84, layers: [['milk', 1]], steam: true },
  macchiato: { v: 'tall', fill: .92, layers: [['milk', .5], ['milkCoffee', .1], ['espresso', .12], ['foam', .28]] },
  cappuccino: { v: 'tazza', fill: .97, layers: [['espresso', .3], ['milk', .33], ['foam', .37]] },
  marocchino: { v: 'small', fill: .9, layers: [['cocoa', .16], ['espresso', .34], ['foam', .5]], dust: true },
  tea: { v: 'mug', fill: .8, layers: [['tea', 1]], tag: true, steam: true },
  chocolate: { v: 'tazza', fill: .86, layers: [['chocolate', 1]], steam: true },
  spritz: { v: 'wine', fill: .78, layers: [['spritz', 1]], ice: true, orange: true, fizz: true },
  wine: { v: 'wine', fill: .5, layers: [['wine', 1]] },
  sparkling: { v: 'flute', fill: .82, layers: [['sparkling', 1]], fizz: true },
  amaro: { v: 'tumbler', fill: .38, layers: [['amaro', 1]], ice: true },
  orangeJuice: { v: 'tall', fill: .86, layers: [['orangeJuice', 1]], orange: true, pulp: true },
  juice: { v: 'tumbler', fill: .72, layers: [['juice', 1]] },
  water: { v: 'tall', fill: .8, layers: [['water', 1]] },
};

/*
 * Food is drawn whole, not as layers: the menu names say what it is ("brioche farcite"), not what is inside,
 * so the drawings stay neutral about fillings.
 */
const INK = '#2E1B12';
const FOOD: Record<string, string> = {
  brioche: `<path d="M14 66C18 46 34 34 50 34S82 46 86 66C78 62 70 62 64 66C60 58 40 58 36 66C30 62 22 62 14 66Z" fill="#D99A4E" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M36 66C38 52 44 44 50 42M64 66C62 52 56 44 50 42M26 63C28 54 34 46 40 42M74 63C72 54 66 46 60 42" fill="none" stroke="#A86A2A" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="50" cy="72" rx="40" ry="4" fill="${INK}" opacity=".1"/>`,
  briocheFilled: `<path d="M14 66C18 46 34 34 50 34S82 46 86 66C78 62 70 62 64 66C60 58 40 58 36 66C30 62 22 62 14 66Z" fill="#D99A4E" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M36 66C38 52 44 44 50 42M64 66C62 52 56 44 50 42" fill="none" stroke="#A86A2A" stroke-width="1.6" stroke-linecap="round"/><path class="dust" style="--i:0" d="M40 62C44 56 56 56 60 62C56 66 44 66 40 62Z" fill="#F4DDA6" stroke="${INK}" stroke-width="1.2"/><ellipse cx="50" cy="72" rx="40" ry="4" fill="${INK}" opacity=".1"/>`,
  bombolone: `<circle cx="50" cy="52" r="28" fill="#D99A4E" stroke="${INK}" stroke-width="2"/><path d="M24 54C30 60 70 60 76 54" fill="none" stroke="#F3E3C0" stroke-width="5" stroke-linecap="round"/><path class="dust" style="--i:0" d="M70 44C80 42 86 48 82 54C78 58 72 56 70 52Z" fill="#F4DDA6" stroke="${INK}" stroke-width="1.2"/>${[[38, 36], [48, 32], [58, 37], [42, 44], [54, 42], [62, 48], [34, 48]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#FFF8EA"/>`).join('')}<ellipse cx="50" cy="84" rx="30" ry="3.5" fill="${INK}" opacity=".1"/>`,
  toast: `<path d="M18 70L50 30L82 70Z" fill="#F0D29A" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M18 70L50 30L82 70" fill="none" stroke="#C98A45" stroke-width="5" stroke-linejoin="round" opacity=".7"/><path d="M36 58L46 46M48 60L58 48M60 62L66 54" stroke="#B87A3A" stroke-width="2.4" stroke-linecap="round"/><path d="M14 76H86" stroke="${INK}" stroke-width="2" stroke-linecap="round" opacity=".25"/>`,
  panino: `<path d="M16 56C16 38 32 28 50 28S84 38 84 56Z" fill="#D9A05B" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M30 40l3-2M44 35l3-1M58 36l3 1M70 42l2 2" stroke="#F3DDB0" stroke-width="2" stroke-linecap="round"/><path class="dust" style="--i:0" d="M14 58H86C84 64 16 64 14 58Z" fill="#EAD7B4" stroke="${INK}" stroke-width="1.4"/><path d="M16 64H84V70C84 76 16 76 16 70Z" fill="#C98A45" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`,
};
export const CUP_KEYS = [...Object.keys(CUPS), ...Object.keys(FOOD)];
/** Drinks list what's inside; food has no layers to show. */
export const layersOf = (key: string): [string, number][] => { const c = CUPS[key]; return !c ? [] : c.split ? c.split.map(k => [k, 1] as [string, number]) : c.layers!; };
/** What the console calls each drawing when the owner picks one for a drink. */
export const CUP_LABELS: Record<string, { it: string; en: string }> = {
  espresso: { it: 'Espresso', en: 'Espresso' }, corretto: { it: 'Caffè corretto', en: 'Coffee with liqueur' }, shakerato: { it: 'Shakerato', en: 'Shaken iced coffee' },
  shakeratoCorretto: { it: 'Shakerato corretto', en: 'Shaken coffee with liqueur' }, crema: { it: 'Crema caffè', en: 'Whipped coffee cream' }, americano: { it: 'Americano', en: 'Americano' },
  orzo: { it: 'Orzo / ginseng', en: 'Barley / ginseng' }, orzoGrande: { it: 'Orzo / ginseng grande', en: 'Large barley / ginseng' }, latte: { it: 'Latte', en: 'Milk' },
  macchiato: { it: 'Latte macchiato', en: 'Latte macchiato' }, cappuccino: { it: 'Cappuccino', en: 'Cappuccino' }, marocchino: { it: 'Marocchino', en: 'Marocchino' },
  tea: { it: 'Tè', en: 'Tea' }, chocolate: { it: 'Cioccolata', en: 'Hot chocolate' },
  spritz: { it: 'Spritz', en: 'Spritz' }, wine: { it: 'Calice di vino', en: 'Glass of wine' }, sparkling: { it: 'Spumante', en: 'Sparkling wine' }, amaro: { it: 'Amaro', en: 'Amaro' },
  orangeJuice: { it: 'Spremuta', en: 'Fresh juice' }, juice: { it: 'Succo di frutta', en: 'Fruit juice' }, water: { it: 'Acqua', en: 'Water' },
  brioche: { it: 'Brioche', en: 'Croissant' }, briocheFilled: { it: 'Brioche farcita', en: 'Filled croissant' }, bombolone: { it: 'Bombolone', en: 'Doughnut' },
  toast: { it: 'Toast', en: 'Toasted sandwich' }, panino: { it: 'Panino', en: 'Sandwich' },
};

let uid = 0;
/** `id` keeps clip-path ids unique and stable between the server paint and the phone's re-renders. */
export function cup(key: string, { steam = false, id = `cup${++uid}` }: { steam?: boolean; id?: string } = {}) {
  if (FOOD[key]) return `<svg class="cup-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><g class="liquid"><g class="layer" style="--i:0">${FOOD[key]}</g></g></svg>`;
  const r = CUPS[key]; if (!r) return '';
  const v = V[r.v];
  const inner = v.bottom - v.top, filled = inner * r.fill, surface = v.bottom - filled;
  let liquid = '';
  if (r.split) {
    liquid = `<g class="layer" style="--i:0"><rect x="0" y="${surface}" width="50" height="${filled}" fill="${C[r.split[0]]}"/><rect x="50" y="${surface}" width="50" height="${filled}" fill="${C[r.split[1]]}"/><path d="M50 ${surface}V${v.bottom}" stroke="#FFFBF2" stroke-width="1.2" stroke-dasharray="2.4 2"/></g>`;
  } else {
    let y = v.bottom;
    r.layers!.forEach(([k, share], i) => {
      const h = filled * share; y -= h;
      const foam = k === 'foam' || k === 'shakenFoam';
      liquid += `<g class="layer" style="--i:${i}"><rect x="0" y="${(y - .3).toFixed(2)}" width="100" height="${(h + .6).toFixed(2)}" fill="${C[k]}"/>`;
      if (foam) for (let b = 0; b < 9; b++) liquid += `<circle cx="${12 + (b * 37) % 78}" cy="${(y + 2 + ((b * 13) % Math.max(2, h - 4))).toFixed(1)}" r="${1 + (b % 3) * .5}" fill="none" stroke="${k === 'foam' ? '#E8DCC6' : '#B88E58'}" stroke-width=".6"/>`;
      if (k === 'liqueur') liquid += `<path d="M10 ${(y + h * .5).toFixed(1)}h80" stroke="#F3D79A" stroke-width=".8" stroke-dasharray="3 3"/>`;
      liquid += '</g>';
    });
  }
  if (r.dust) for (let d = 0; d < 14; d++) liquid += `<circle class="dust" style="--i:${d}" cx="${30 + (d * 23) % 40}" cy="${(surface + .6 + (d % 3) * .7).toFixed(1)}" r=".9" fill="${C.cocoa}"/>`;
  if (r.fizz) for (let d = 0; d < 7; d++) liquid += `<circle class="bubble" style="--i:${d}" cx="${(v.top < 10 ? 44 : 36) + (d * 17) % (v.top < 10 ? 12 : 28)}" cy="${(v.bottom - 4 - (d * 7) % Math.max(4, filled - 6)).toFixed(1)}" r="${.8 + (d % 3) * .35}" fill="#FFFFFF" opacity=".75"/>`;
  if (r.pulp) for (let d = 0; d < 12; d++) liquid += `<circle cx="${36 + (d * 19) % 28}" cy="${(surface + 4 + (d * 11) % Math.max(4, filled - 8)).toFixed(1)}" r=".9" fill="#E4801A" opacity=".7"/>`;
  if (r.ice) for (let d = 0; d < 3; d++) liquid += `<rect class="dust" style="--i:${d}" x="${36 + d * 9}" y="${surface + 4 + (d % 2) * 3}" width="7" height="6" rx="1.4" fill="${C.ice}" opacity=".85" transform="rotate(${d * 14 - 10} ${40 + d * 9} ${surface + 7})"/>`;
  let s = `<svg class="cup-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><defs><clipPath id="${id}"><path d="${v.body}"/></clipPath></defs>`;
  if (v.saucer) s += '<ellipse cx="50" cy="87" rx="40" ry="5.5" fill="#FFFBF2" stroke="#2E1B12" stroke-width="1.6"/>';
  if (v.stem) s += `<path d="M50 ${v.stem}V86M36 88H64" stroke="#2E1B12" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  if (v.glass) s += `<path d="${v.body}" fill="#FFFFFF" opacity=".55"/>`;
  s += `<g clip-path="url(#${id})"><g class="liquid">${liquid}</g></g>`;
  if (r.dollop) s += `<path class="dust" style="--i:0" d="M34 ${surface}C34 ${surface - 9} 44 ${surface - 7} 46 ${surface - 13}C49 ${surface - 7} 60 ${surface - 10} 66 ${surface}Z" fill="${C.cream}"/>`;
  if (v.handle) s += `<path d="${v.handle}" fill="none" stroke="#2E1B12" stroke-width="2.2" stroke-linecap="round"/>`;
  s += `<path d="${v.body}" fill="none" stroke="#2E1B12" stroke-width="${v.glass ? 1.4 : 2.2}" stroke-linejoin="round"/>`;
  if (v.glass && v.top !== 6) s += `<path d="M${v.top === 8 ? 36 : 34} ${v.top + 6}V${v.bottom - 10}" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity=".8"/>`;
  // An orange wheel on the rim: spritz and fresh juice.
  if (r.orange) { const x = v.top < 10 ? 70 : 76, y = v.top + 2; s += `<g class="dust" style="--i:2"><circle cx="${x}" cy="${y}" r="9" fill="#F7A23B" stroke="#2E1B12" stroke-width="1.4"/><circle cx="${x}" cy="${y}" r="6.4" fill="#FBC56A"/>${[0, 60, 120].map(a => `<path d="M${x} ${y}l${(6.4 * Math.cos(a * Math.PI / 180)).toFixed(2)} ${(6.4 * Math.sin(a * Math.PI / 180)).toFixed(2)}M${x} ${y}l${(-6.4 * Math.cos(a * Math.PI / 180)).toFixed(2)} ${(-6.4 * Math.sin(a * Math.PI / 180)).toFixed(2)}" stroke="#F7A23B" stroke-width=".8"/>`).join('')}</g>`; }
  if (r.tag) s += '<path d="M60 30L66 6" stroke="#2E1B12" stroke-width=".9"/><rect x="62" y="0" width="10" height="8" rx="1" fill="#1E4A3A" transform="rotate(14 67 4)"/>';
  if (steam && r.steam) s += `<g class="steam" fill="none" stroke="#2E1B12" stroke-opacity=".28" stroke-width="1.6" stroke-linecap="round">${[38, 50, 62].map((x, i) => `<path style="--i:${i}" d="M${x} ${v.top - 4}c-4-5 4-8 0-13s4-8 0-12"/>`).join('')}</g>`;
  return `${s}</svg>`;
}

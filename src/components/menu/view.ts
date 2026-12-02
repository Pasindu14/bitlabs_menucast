import { ALLERGENS, ALLERGENS_SHORT, formatPrice, pick, sharedOf, type Lang, type PublicItem, type PublicMenu, type PublicSection, type TagKey } from '@/lib/menu';
import { BASE, slice, toppingColor } from './slice';

/*
 * The guest page as HTML strings. The server uses it for the first paint; the phone re-renders with the same functions
 * when the guest changes language, searches or filters. Everything owner-typed is escaped.
 */

export const UI = {
  it: {
    search: 'Cerca', searchPh: 'Pizza, ingrediente…', allergens: 'Allergeni', close: 'Chiudi', cancel: 'Annulla', lang: 'Lingua',
    each: 'ognuna', allWith: (list: string[]) => `Tutte con ${join(list, 'e')}.`, allContain: (list: string[]) => `Tutte contengono ${join(list, 'e')}.`,
    none: (q: string) => `Nessun piatto con “${q}”.`, hiddenAll: 'Con questi filtri non resta nessun piatto.', showAll: 'Mostra tutto', quick: 'Cerca per ingrediente',
    filterTitle: 'Senza allergeni', filterText: 'Tocca quello che non puoi mangiare: nascondiamo i piatti che lo contengono.',
    hidden: (n: number) => n === 1 ? '1 piatto nascosto' : `${n} piatti nascosti`, reset: 'Azzera',
    ingredients: 'Ingredienti', contains: 'Allergeni', noAllergens: 'Nessun allergene dichiarato.', maybe: 'L’asterisco (*) dipende da quello che scegli.',
    base: 'Base pomodoro e mozzarella', table: 'Tabella allergeni', reg: 'Reg. UE 1169/2011 · per ogni dubbio chiedi al personale.',
    insta: 'Scatta il tuo trancio e taggaci nelle Stories!', madeBy: 'Menu digitale MenuCast by Bitlabs', menu: 'Menu',
    tags: { must: 'Must try', popular: 'Popolare', spicy: 'Piccante', veg: 'Veg', creative: 'Creativa' } as Record<TagKey, string>,
  },
  en: {
    search: 'Search', searchPh: 'Pizza, ingredient…', allergens: 'Allergens', close: 'Close', cancel: 'Cancel', lang: 'Language',
    each: 'each', allWith: (list: string[]) => `All with ${join(list, 'and')}.`, allContain: (list: string[]) => `All contain ${join(list, 'and')}.`,
    none: (q: string) => `No dish with “${q}”.`, hiddenAll: 'No dish is left with these filters.', showAll: 'Show everything', quick: 'Search by ingredient',
    filterTitle: 'Allergen free', filterText: 'Tap what you can’t eat and we hide every dish that contains it.',
    hidden: (n: number) => n === 1 ? '1 dish hidden' : `${n} dishes hidden`, reset: 'Reset',
    ingredients: 'Ingredients', contains: 'Allergens', noAllergens: 'No allergens declared.', maybe: 'The asterisk (*) depends on what you choose.',
    base: 'Tomato and mozzarella base', table: 'Allergen table', reg: 'EU Reg. 1169/2011 · ask our staff if in doubt.',
    insta: 'Snap your slice and tag us in your Stories!', madeBy: 'Digital menu by MenuCast Bitlabs', menu: 'Menu',
    tags: { must: 'Must try', popular: 'Popular', spicy: 'Spicy', veg: 'Veg', creative: 'Make it yours' } as Record<TagKey, string>,
  },
};
const TAG_STYLE: Record<TagKey, { tone: string; icon: string }> = {
  must: { tone: 'red', icon: '★' }, popular: { tone: 'red', icon: '★' }, spicy: { tone: 'chili', icon: '🌶' }, veg: { tone: 'basil', icon: '🌱' }, creative: { tone: 'gold', icon: '✦' },
};
/** Every guest menu credits Bitlabs and links to its site. */
export const BITLABS_URL = 'https://bitlabs.it.com';
export const creditHtml = (text: string) => `<p class="made"><a href="${BITLABS_URL}" target="_blank" rel="noopener">${esc(text)}</a></p>`;
function join(list: string[], and: string) { return list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${and} ${list[list.length - 1]}`; }

export const esc = (s: string) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const lower = (list: string[]) => list.map(x => x.trim().toLowerCase());

/* ---------- Model: each dish with what its row shows, and what its section says once ---------- */
export type Dish = PublicItem & { key: string; section: PublicSection; hay: string; extra: { it: string[]; en: string[] }; extraAllergens: number[] };
export type SectionInfo = { section: PublicSection; same?: number; base: { it: string[]; en: string[] }; sharedAllergens: number[] };
export type Model = { menu: PublicMenu; dishes: Dish[]; byKey: Map<string, Dish>; sections: SectionInfo[]; quick: { it: string; en: string; color: string }[] };

export function buildModel(menu: PublicMenu): Model {
  const sections = menu.sections.map(section => {
    const pizzas = section.kind === 'pizzas';
    const prices = [...new Set(section.items.map(i => i.price))];
    const baseIt = pizzas ? sharedOf(section.items.map(i => lower(i.ingredients.it))) : [];
    const base = { it: [] as string[], en: [] as string[] };
    section.items[0]?.ingredients.it.forEach((x, k) => { if (baseIt.includes(x.trim().toLowerCase())) { base.it.push(x); base.en.push(section.items[0].ingredients.en[k]); } });
    return { section, same: pizzas && prices.length === 1 && section.items.length > 1 ? prices[0] : undefined, base, sharedAllergens: pizzas ? sharedOf(section.items.map(i => i.allergens)) : [] };
  });
  const dishes: Dish[] = sections.flatMap(info => info.section.items.map((item, i) => {
    const keep = (_: string, k: number) => !lower(info.base.it).includes(item.ingredients.it[k].trim().toLowerCase());
    const extra = { it: item.ingredients.it.filter(keep), en: item.ingredients.en.filter(keep) };
    const hay = fold([item.name.it, item.name.en, item.size?.it, item.size?.en, item.description?.it, item.description?.en, ...item.ingredients.it, ...item.ingredients.en, ...item.tags.flatMap(k => [UI.it.tags[k], UI.en.tags[k]])].filter(Boolean).join(' '));
    return { ...item, key: `${info.section.id}-${i}`, section: info.section, hay, extra, extraAllergens: item.allergens.filter(n => !info.sharedAllergens.includes(n)) };
  }));
  // The most common toppings become one-tap searches.
  const counts = new Map<string, { it: string; en: string; n: number }>();
  dishes.filter(d => d.section.kind === 'pizzas').forEach(d => d.ingredients.it.forEach((x, k) => {
    if (BASE.includes(x.trim().toLowerCase())) return;
    const key = x.trim().toLowerCase(); const c = counts.get(key) ?? { it: x, en: d.ingredients.en[k], n: 0 }; c.n++; counts.set(key, c);
  }));
  const quick = [...counts.values()].filter(c => c.n > 1).sort((a, b) => b.n - a.n).slice(0, 12).map(c => ({ it: c.it, en: c.en, color: toppingColor(c.it) }));
  return { menu, dishes, byKey: new Map(dishes.map(d => [d.key, d])), sections, quick };
}

/* ---------- Pieces ---------- */
export type ViewState = { lang: Lang; query: string };
const money = (cents: number, lang: Lang) => `<small>€</small>${formatPrice(cents, lang)}`;
const plainMoney = (cents: number, lang: Lang) => `€ ${formatPrice(cents, lang)}`;
export function highlight(text: string, s: ViewState) {
  if (!s.query) return esc(text);
  const f = fold(text), q = fold(s.query), i = f.indexOf(q);
  return i < 0 || !q ? esc(text) : esc(text.slice(0, i)) + `<mark>${esc(text.slice(i, i + q.length))}</mark>` + esc(text.slice(i + q.length));
}
const tagPills = (d: Dish, lang: Lang) => d.tags.map(k => `<span class="tag ${TAG_STYLE[k].tone}"><span aria-hidden="true">${TAG_STYLE[k].icon}</span>${esc(UI[lang].tags[k])}</span>`).join('');
const alWords = (d: Dish, list: number[], lang: Lang) => list.length
  ? `<span class="alw"><span class="sr">${esc(UI[lang].contains)}: </span>${list.map(n => `<span>${esc(ALLERGENS_SHORT[lang][n - 1])}${d.maybe.includes(n) ? '*' : ''}</span>`).join('')}</span>` : '';
export const drawingOf = (d: Dish) => d.custom ? 'any' as const : d.ingredients.it;
export const artOf = (d: Dish, cls = '', compact = false) => `<span class="art ${cls}" aria-hidden="true">${slice(drawingOf(d), { seed: d.key + d.name.it, portion: d.portion, compact })}</span>`;
export const extraText = (d: Dish, s: ViewState) => highlight(d.extra[s.lang].join(', '), s);

const slab = (d: Dish, s: ViewState) => `<button type="button" class="slab" data-id="${d.key}" style="--portion:${d.portion}">
    ${artOf(d, 'wait')}
    <span><span class="slab-name" data-vt>${highlight(pick(d.name, s.lang), s)}</span>${d.size ? `<span class="slab-size">${esc(pick(d.size, s.lang))}</span>` : ''}</span>
    <span class="slab-price tnum">${money(d.price, s.lang)}</span>
    <span class="slab-meta">${tagPills(d, s.lang)}${alWords(d, d.allergens, s.lang)}</span>
  </button>`;
const row = (d: Dish, s: ViewState, showPrice: boolean) => `<li><button type="button" class="dish${showPrice ? ' priced' : ''}" data-id="${d.key}">
    ${artOf(d, '', true)}
    <span class="dish-body"><span class="dish-head"><span class="dish-name" data-vt>${highlight(pick(d.name, s.lang), s)}</span>${tagPills(d, s.lang)}</span>
    <span class="dish-tops">${extraText(d, s)}</span>${alWords(d, d.extraAllergens, s.lang)}</span>
    ${showPrice ? `<span class="price tnum">${money(d.price, s.lang)}</span>` : ''}
  </button></li>`;
const drink = (d: Dish, s: ViewState) => `<li><button type="button" class="drink" data-id="${d.key}">
    <span class="drink-name" data-vt>${highlight(pick(d.name, s.lang), s)}</span>${d.size ? `<span class="drink-size">${esc(pick(d.size, s.lang))}</span>` : ''}${alWords(d, d.allergens, s.lang)}
    <span class="price tnum">${money(d.price, s.lang)}</span>
  </button></li>`;

function sectionHtml(info: SectionInfo, model: Model, s: ViewState) {
  const { section } = info; const t = UI[s.lang];
  const items = model.dishes.filter(d => d.section === section);
  const lines = [pick(section.sub, s.lang), info.base.it.length ? t.allWith(info.base[s.lang]) : '', info.sharedAllergens.length ? t.allContain(info.sharedAllergens.map(n => ALLERGENS_SHORT[s.lang][n - 1])) : ''].filter(Boolean);
  const head = `<div class="sec-head"><div><h2 class="sec-title" id="h-${section.id}">${esc(pick(section.title, s.lang))}</h2>${lines.length ? `<p class="sec-sub">${lines.map(esc).join('<br>')}</p>` : ''}</div>
    ${info.same !== undefined ? `<p class="same"><b class="tnum">${money(info.same, s.lang)}</b><small>${esc(t.each)}</small></p>` : ''}</div>`;
  const body = section.kind === 'tray' ? `<div class="tray">${items.map(d => slab(d, s)).join('')}</div>`
    : section.kind === 'list' ? `<ul class="drinks">${items.map(d => drink(d, s)).join('')}</ul>`
    : `<ul class="list">${items.map(d => row(d, s, info.same === undefined)).join('')}</ul>`;
  return `<section class="sec" id="s-${section.id}" aria-labelledby="h-${section.id}">${head}${body}</section>`;
}

export const chipsHtml = (model: Model, s: ViewState) => '<span class="ind" aria-hidden="true"></span>' + model.sections.map(i => `<button type="button" class="chip" role="listitem" data-target="s-${i.section.id}">${esc(pick(i.section.title, s.lang))}</button>`).join('');
export const menuHtml = (model: Model, s: ViewState) => model.sections.map(info => sectionHtml(info, model, s)).join('');
export const quickHtml = (model: Model, s: ViewState) => model.quick.length ? `<p>${esc(UI[s.lang].quick)}</p><div>${model.quick.map(q => `<button type="button" data-q="${esc(q[s.lang])}"><span class="sw" style="background:${q.color}"></span>${esc(q[s.lang])}</button>`).join('')}</div>` : '';
export function footHtml(model: Model, s: ViewState) {
  const t = UI[s.lang], ig = model.menu.instagram;
  return `${ig ? `<a class="insta" href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener"><p>${esc(t.insta)}</p><strong>@${esc(ig)}</strong></a>` : ''}
    <section class="legal" aria-labelledby="h-legal"><h2 id="h-legal">${esc(t.table)}</h2>
      <ol>${ALLERGENS[s.lang].map((a, i) => `<li><b>${i + 1}</b>${esc(a)}</li>`).join('')}</ol><p>${esc(t.reg)}</p></section>
    ${creditHtml(t.madeBy)}`;
}

/** Everything below the hero, first painted on the server. */
export function bodyHtml(model: Model, s: ViewState) {
  const t = UI[s.lang];
  const search = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>';
  return `<nav class="rail" aria-label="${esc(t.menu)}">
    <div class="chips" role="list">${chipsHtml(model, s)}</div>
    <div class="find">${search}<input type="search" enterkeyhint="search" autocomplete="off" spellcheck="false" placeholder="${esc(t.searchPh)}" aria-label="${esc(t.search)}"><button type="button" class="find-cancel">${esc(t.cancel)}</button></div>
  </nav>
  <div class="quick" hidden>${quickHtml(model, s)}</div>
  <main class="mm-menu">${menuHtml(model, s)}</main>
  <p class="empty" hidden></p>
  <footer class="foot">${footHtml(model, s)}</footer>
  <div class="dock" role="toolbar">
    <button type="button" class="dock-btn" data-act="search">${search}<span>${esc(t.search)}</span></button>
    <button type="button" class="dock-btn" data-act="filter"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>${esc(t.allergens)}</span><b class="count" hidden></b></button>
    <div class="lang" role="group" aria-label="${esc(t.lang)}" data-on="${s.lang}"><button type="button" data-lang="it" aria-pressed="${s.lang === 'it'}">IT</button><button type="button" data-lang="en" aria-pressed="${s.lang === 'en'}">EN</button><span class="lang-ind" aria-hidden="true"></span></div>
  </div>
  <div class="scrim" hidden></div>
  <section class="sheet" role="dialog" aria-modal="true" hidden><div class="grab" aria-hidden="true"></div><div class="sheet-body"></div></section>`;
}

/* ---------- Sheets ---------- */
export function dishSheetHtml(d: Dish, s: ViewState, build: boolean) {
  const t = UI[s.lang];
  const drawn = d.section.kind !== 'list';
  const art = drawn ? `<div class="s-art" style="--portion:${d.portion}">${artOf(d, build ? 'build' : '', true)}</div>` : '<div class="s-pad"></div>';
  const ings = d.ingredients.it.length && !d.custom ? `<p class="s-label">${esc(t.ingredients)}</p><div class="ings">${d.ingredients[s.lang].map((x, k) => {
    const it = d.ingredients.it[k]; return `<span class="${BASE.includes(it.trim().toLowerCase()) ? 'base' : ''}"><span class="sw" style="background:${toppingColor(it)}"></span>${esc(x)}</span>`;
  }).join('')}</div>` : '';
  const desc = d.description?.it ? `<p class="s-desc">${esc(pick(d.description, s.lang))}</p>` : '';
  const al = d.allergens.length ? `<ul class="s-al">${d.allergens.map(n => `<li><i>${n}${d.maybe.includes(n) ? '*' : ''}</i>${esc(ALLERGENS[s.lang][n - 1])}</li>`).join('')}</ul>${d.maybe.length ? `<p class="s-note">${esc(t.maybe)}</p>` : ''}` : `<p class="s-note">${esc(t.noAllergens)}</p>`;
  const sub = d.size ? pick(d.size, s.lang) : '';
  return `${art}${d.tags.length ? `<div class="s-tags">${tagPills(d, s.lang)}</div>` : ''}
    <h2 class="s-name" id="s-title">${esc(pick(d.name, s.lang))}</h2>
    <div class="s-row"><p class="s-size">${esc(sub)}</p><p class="s-price tnum">${money(d.price, s.lang)}</p></div>${desc}${ings}
    <p class="s-label">${esc(t.contains)}</p>${al}
    <button type="button" class="s-close" data-act="close">${esc(t.close)}</button>`;
}
export function filterSheetHtml(excluded: Set<number>, s: ViewState) {
  const t = UI[s.lang];
  return `<div class="f-head"><h2 id="s-title">${esc(t.filterTitle)}</h2><button type="button" data-act="reset">${esc(t.reset)}</button></div>
    <p class="f-text">${esc(t.filterText)}</p>
    <div class="f-grid">${ALLERGENS[s.lang].map((a, i) => `<button type="button" class="f-opt" data-al="${i + 1}" aria-pressed="${excluded.has(i + 1)}"><i>${i + 1}</i>${esc(a)}</button>`).join('')}</div>
    <p class="f-status" role="status"></p>
    <button type="button" class="s-close" data-act="close">${esc(t.close)}</button>`;
}
export { plainMoney };

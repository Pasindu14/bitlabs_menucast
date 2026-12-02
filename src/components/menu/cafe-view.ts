import { ALLERGENS, formatPrice, pick, type Lang, type PublicItem, type PublicMenu, type PublicSection } from '@/lib/menu';
import { cup, layerColor, layersOf, LAYER_NAMES } from './cups';
import { creditHtml, esc } from './view';

/*
 * The café look of the guest page: sections of drinks and food on milk-white cards, and every coffee drawn as a
 * see-through cup showing its layers. Strings only, so the server paints it and the phone re-renders it on a language change.
 */
export const CAFE_UI = {
  it: { lang: 'Lingua', close: 'Chiudi', inside: 'Cosa c’è nella tazza', menu: 'Menu', madeBy: 'Menu digitale MenuCast by Bitlabs', ask: 'Allergeni e ingredienti: chiedi al banco.', contains: 'Allergeni', maybe: 'L’asterisco (*) dipende da quello che scegli.' },
  en: { lang: 'Language', close: 'Close', inside: 'What’s in the cup', menu: 'Menu', madeBy: 'Digital menu by MenuCast Bitlabs', ask: 'Allergens and ingredients: please ask at the counter.', contains: 'Allergens', maybe: 'The asterisk (*) depends on what you choose.' },
};
export type CafeItem = PublicItem & { key: string; section: PublicSection };
export type CafeModel = { menu: PublicMenu; items: CafeItem[]; byKey: Map<string, CafeItem>; anyAllergens: boolean };

export function buildCafe(menu: PublicMenu): CafeModel {
  const items = menu.sections.flatMap(section => section.items.map((item, i) => ({ ...item, key: `${section.id}-${i}`, section })));
  return { menu, items, byKey: new Map(items.map(i => [i.key, i])), anyAllergens: items.some(i => i.allergens.length) };
}

const money = (cents: number, lang: Lang) => `<small>€</small>${formatPrice(cents, lang)}`;
const groupKey = (item: PublicItem) => item.group?.it?.trim() || '';

function itemHtml(item: CafeItem, lang: Lang) {
  const desc = pick(item.description, lang) || pick(item.size, lang);
  return `<li><button type="button" class="item${item.cup ? ' has-cup' : ''}" data-id="${item.key}">
    ${item.cup ? `<span class="cup" aria-hidden="true">${cup(item.cup, { id: `c-${item.key}` })}</span>` : ''}
    <span><span class="item-name" data-vt>${esc(pick(item.name, lang))}</span>${desc ? `<span class="item-desc">${esc(desc)}</span>` : ''}</span>
    <span class="price tnum">${money(item.price, lang)}</span></button></li>`;
}

/** A section's dishes, split into cards wherever the owner's group heading changes. */
function sectionHtml(section: PublicSection, model: CafeModel, lang: Lang) {
  const items = model.items.filter(i => i.section === section);
  const groups: CafeItem[][] = [];
  items.forEach((item, i) => { if (i === 0 || groupKey(item) !== groupKey(items[i - 1])) groups.push([]); groups[groups.length - 1].push(item); });
  const sub = pick(section.sub, lang);
  return `<section class="sec" id="s-${section.id}" aria-labelledby="h-${section.id}"><h2 class="sec-title" id="h-${section.id}">${esc(pick(section.title, lang))}</h2>${sub ? `<p class="sec-sub">${esc(sub)}</p>` : ''}
    ${groups.map(group => `<div class="group">${groupKey(group[0]) ? `<h3 class="group-title">${esc(pick(group[0].group, lang))}</h3>` : ''}<ul class="list">${group.map(i => itemHtml(i, lang)).join('')}</ul></div>`).join('')}</section>`;
}

export const cafeChips = (model: CafeModel, lang: Lang) => '<span class="ind" aria-hidden="true"></span>' + model.menu.sections.map(s => `<button type="button" class="chip" role="listitem" data-target="s-${s.id}">${esc(pick(s.title, lang))}</button>`).join('');
export const cafeMenu = (model: CafeModel, lang: Lang) => model.menu.sections.map(s => sectionHtml(s, model, lang)).join('');
export function cafeFoot(model: CafeModel, lang: Lang) {
  const t = CAFE_UI[lang], ig = model.menu.instagram;
  return `${model.anyAllergens ? '' : `<p>${esc(t.ask)}</p>`}${ig ? `<p><a href="https://www.instagram.com/${encodeURIComponent(ig)}/" target="_blank" rel="noopener">@${esc(ig)}</a></p>` : ''}${creditHtml(t.madeBy)}`;
}

/** Everything below the hero, first painted on the server. */
export function cafeBody(model: CafeModel, lang: Lang) {
  const t = CAFE_UI[lang];
  return `<nav class="rail" aria-label="${esc(t.menu)}"><div class="chips" role="list">${cafeChips(model, lang)}</div></nav>
    <main class="mc-menu">${cafeMenu(model, lang)}</main>
    <footer class="foot">${cafeFoot(model, lang)}</footer>
    <div class="lang" role="group" aria-label="${esc(t.lang)}" data-on="${lang}"><button type="button" data-lang="it" aria-pressed="${lang === 'it'}">IT</button><button type="button" data-lang="en" aria-pressed="${lang === 'en'}">EN</button><span class="lang-ind" aria-hidden="true"></span></div>
    <div class="scrim" hidden></div>
    <section class="sheet" role="dialog" aria-modal="true" hidden><div class="grab" aria-hidden="true"></div><div class="sheet-body"></div></section>`;
}

export function cafeSheet(item: CafeItem, lang: Lang) {
  const t = CAFE_UI[lang];
  // The layer key only helps when there is more than one layer (a spritz is just spritz).
  const inside = item.cup && layersOf(item.cup).length > 1 ? `<p class="s-label">${esc(t.inside)}</p><ul class="layers">${layersOf(item.cup).map(([k]) => `<li><i style="background:${layerColor(k)}"></i>${esc(LAYER_NAMES[k]?.[lang] ?? k)}</li>`).join('')}</ul>` : '';
  const al = item.allergens.length ? `<p class="s-label">${esc(t.contains)}</p><ul class="s-al">${item.allergens.map(n => `<li><i>${n}${item.maybe.includes(n) ? '*' : ''}</i>${esc(ALLERGENS[lang][n - 1])}</li>`).join('')}</ul>${item.maybe.length ? `<p class="s-note">${esc(t.maybe)}</p>` : ''}` : '';
  const desc = pick(item.description, lang), size = pick(item.size, lang);
  return `${item.cup ? `<div class="s-cup"><span class="cup pour">${cup(item.cup, { steam: true, id: `s-${item.key}` })}</span></div>` : '<div class="s-pad"></div>'}
    <h2 class="s-name" id="s-title">${esc(pick(item.name, lang))}</h2><p class="s-price tnum">${money(item.price, lang)}</p>
    ${size ? `<p class="s-size">${esc(size)}</p>` : ''}${desc ? `<p class="s-desc">${esc(desc)}</p>` : ''}${inside}${al}
    <button type="button" class="s-close" data-act="close">${esc(t.close)}</button>`;
}
export const heroCup = (key = 'espresso') => cup(key, { steam: true, id: 'hero' });

/** The drink the hero shows at this hour in Rome: cappuccino for breakfast, espresso by day, spritz from aperitivo time. */
export function heroForNow(model: CafeModel, now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Rome' }).format(now));
  const wanted = hour >= 5 && hour < 11 ? 'cappuccino' : hour >= 17 || hour < 2 ? 'spritz' : 'espresso';
  return model.items.some(i => i.cup === wanted) ? wanted : 'espresso';
}

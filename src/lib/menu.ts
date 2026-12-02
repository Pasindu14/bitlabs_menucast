import { z } from 'zod';

/*
 * The guest menu a QR code opens. The owner edits a draft (kept in the restaurant's workspace); publishing turns it into a
 * public snapshot at /m/<slug>. Words are Italian first; English is optional per field and falls back to Italian.
 */

export type Lang = 'it' | 'en';
export type Txt = { it: string; en?: string };
export const SECTION_KINDS = ['tray', 'pizzas', 'list'] as const;
export type SectionKind = typeof SECTION_KINDS[number];
export const TAG_KEYS = ['must', 'popular', 'spicy', 'veg', 'creative'] as const;
export type TagKey = typeof TAG_KEYS[number];
export const PORTIONS = [1, 1.5, 2] as const;
/** The look of the guest page: pizza slices drawn from ingredients, or coffee cups drawn from their layers. */
export const MENU_STYLES = ['pizzeria', 'caffe'] as const;
export type MenuStyle = typeof MENU_STYLES[number];
export const CUP_IDS = ['espresso', 'corretto', 'shakerato', 'shakeratoCorretto', 'crema', 'americano', 'orzo', 'orzoGrande', 'latte', 'macchiato', 'cappuccino', 'marocchino', 'tea', 'chocolate', 'spritz', 'wine', 'sparkling', 'amaro', 'orangeJuice', 'juice', 'water', 'brioche', 'briocheFilled', 'bombolone', 'toast', 'panino'] as const;

export type MenuSection = { id: string; kind: SectionKind; title: Txt; sub?: Txt };
export type MenuItem = {
  id: string; sectionId: string; name: Txt; size?: Txt; description?: Txt;
  /** Italian ingredient names, in order. Pizzas are drawn from these. */
  ingredients: string[];
  /** Euro cents. */
  price: number;
  /** EU allergen numbers 1–14. `maybe` marks the ones that depend on what the guest chooses (shown with *). */
  allergens: number[]; maybe: number[];
  tags: TagKey[];
  /** Tray slices only: 1 = a normal slice, 1.5 = one and a half. `custom` = the guest picks the toppings. */
  portion: number; custom: boolean;
  /** Sold out today: kept in the draft, left out of the published menu. */
  hidden: boolean;
  /** Café style: the cup drawing for a drink, and a small heading that groups dishes in a section ("Con il latte"). */
  cup?: string; group?: Txt;
};
export type MenuDraft = {
  style?: MenuStyle; slug: string; since: Txt; tagline: Txt; instagram: string; coverMediaId?: string;
  sections: MenuSection[]; items: MenuItem[]; updatedAt?: string; publishedAt?: string;
};

/** What guests download: only visible dishes, English ingredients already filled in, no internal ids beyond what the page needs. */
export type PublicItem = Omit<MenuItem, 'sectionId' | 'hidden' | 'ingredients'> & { ingredients: { it: string[]; en: string[] } };
export type PublicSection = MenuSection & { items: PublicItem[] };
export type PublicMenu = { style?: MenuStyle; slug: string; name: string; since: Txt; tagline: Txt; instagram: string; cover?: string; sections: PublicSection[]; publishedAt: string };

export const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;
export const slugify = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');
export const pick = (text: Txt | undefined, lang: Lang) => text ? (lang === 'en' && text.en?.trim() ? text.en : text.it) : '';

export const ALLERGENS: Record<Lang, string[]> = {
  it: ['Cereali con glutine', 'Crostacei', 'Uova', 'Pesce', 'Arachidi', 'Soia', 'Latte e lattosio', 'Frutta a guscio', 'Sedano', 'Senape', 'Semi di sesamo', 'Solfiti (>10 mg/kg)', 'Lupini', 'Molluschi'],
  en: ['Cereals with gluten', 'Crustaceans', 'Eggs', 'Fish', 'Peanuts', 'Soy', 'Milk and lactose', 'Tree nuts', 'Celery', 'Mustard', 'Sesame seeds', 'Sulphites (>10 mg/kg)', 'Lupin', 'Molluscs'],
};
export const ALLERGENS_SHORT: Record<Lang, string[]> = {
  it: ['glutine', 'crostacei', 'uova', 'pesce', 'arachidi', 'soia', 'latte', 'frutta a guscio', 'sedano', 'senape', 'sesamo', 'solfiti', 'lupini', 'molluschi'],
  en: ['gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk', 'tree nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'],
};

/** English for common Italian pizza ingredients. Unknown words stay in Italian, which guests still understand. */
const ING_EN: Record<string, string> = {
  pomodoro: 'tomato', mozzarella: 'mozzarella', cotto: 'cooked ham', 'prosciutto cotto': 'cooked ham', funghi: 'mushrooms', crudo: 'prosciutto crudo', 'prosciutto crudo': 'prosciutto crudo',
  acciughe: 'anchovies', alici: 'anchovies', origano: 'oregano', basilico: 'basil', 'verdure grigliate': 'grilled vegetables', trevisana: 'radicchio', radicchio: 'radicchio', tonno: 'tuna',
  cipolle: 'onions', cipolla: 'onion', carciofi: 'artichokes', carciofini: 'baby artichokes', olive: 'olives', capperi: 'capers', 'salame piccante': 'spicy salami', salame: 'salami',
  zola: 'gorgonzola', gorgonzola: 'gorgonzola', speck: 'speck', wurstel: 'frankfurter', würstel: 'frankfurter', scamorza: 'smoked scamorza', pomodorini: 'cherry tomatoes', rucola: 'rocket',
  salsiccia: 'sausage', zucchine: 'courgettes', pancetta: 'pancetta', 'pancetta affumicata': 'smoked pancetta', bufala: 'buffalo mozzarella', 'mozzarella di bufala': 'buffalo mozzarella',
  peperoni: 'peppers', peperoncino: 'chilli', lardo: 'lardo', grana: 'grana', parmigiano: 'parmesan', spianata: 'spianata (spicy Calabrian salami)', 'spianata calabra': 'spianata (spicy Calabrian salami)',
  brie: 'brie', 'brié': 'brie', 'briè': 'brie', bresaola: 'bresaola', "'nduja": "'nduja", nduja: "'nduja", melanzane: 'aubergine', friarielli: 'friarielli (broccoli rabe)', patatine: 'chips',
  patate: 'potatoes', ricotta: 'ricotta', stracciatella: 'stracciatella', burrata: 'burrata', mortadella: 'mortadella', pistacchio: 'pistachio', 'granella di pistacchio': 'crushed pistachio',
  uovo: 'egg', gamberetti: 'prawns', frutti_di_mare: 'seafood', 'frutti di mare': 'seafood', aglio: 'garlic', 'olio piccante': 'chilli oil', provola: 'provola', fontina: 'fontina', emmental: 'emmental',
};
export const ingredientEn = (it: string) => ING_EN[it.trim().toLowerCase()] ?? it;

/* ---------- Validation (the draft the console sends) ---------- */
const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
const txt = (max: number, required = true) => z.object({ it: required ? z.string().trim().min(1).max(max) : z.string().trim().max(max), en: z.string().trim().max(max).optional() });
const allergen = z.number().int().min(1).max(14);
export const menuItemSchema = z.object({
  id, sectionId: id, name: txt(80), size: txt(60, false).optional(), description: txt(400, false).optional(),
  ingredients: z.array(z.string().trim().min(1).max(60)).max(20),
  price: z.number().int().min(0).max(100000),
  allergens: z.array(allergen).max(14), maybe: z.array(allergen).max(14),
  tags: z.array(z.enum(TAG_KEYS)).max(5),
  portion: z.number().refine(value => (PORTIONS as readonly number[]).includes(value), 'Choose a slice size.'), custom: z.boolean(), hidden: z.boolean(),
  cup: z.enum(CUP_IDS).optional(), group: txt(40, false).optional(),
});
export const menuSectionSchema = z.object({ id, kind: z.enum(SECTION_KINDS), title: txt(60), sub: txt(120, false).optional() });
export const menuDraftSchema = z.object({
  style: z.enum(MENU_STYLES).optional(),
  slug: z.string().trim().toLowerCase().refine(value => value === '' || SLUG.test(value), 'Use 3–48 lowercase letters, numbers and dashes.'),
  since: txt(60, false), tagline: txt(140, false), instagram: z.string().trim().regex(/^@?[A-Za-z0-9._]{0,30}$/, 'Type the Instagram name without spaces.').transform(value => value.replace(/^@/, '')),
  coverMediaId: z.string().max(100).optional(),
  sections: z.array(menuSectionSchema).max(30), items: z.array(menuItemSchema).max(400),
}).superRefine((menu, ctx) => {
  const sections = new Set(menu.sections.map(s => s.id));
  if (sections.size !== menu.sections.length) ctx.addIssue({ code: 'custom', path: ['sections'], message: 'Two sections share an id.' });
  const items = new Set(menu.items.map(i => i.id));
  if (items.size !== menu.items.length) ctx.addIssue({ code: 'custom', path: ['items'], message: 'Two dishes share an id.' });
  menu.items.forEach((item, index) => { if (!sections.has(item.sectionId)) ctx.addIssue({ code: 'custom', path: ['items', index, 'sectionId'], message: 'A dish points to a missing section.' }); });
});
export type MenuDraftInput = z.infer<typeof menuDraftSchema>;

export const newId = () => Math.random().toString(36).slice(2, 10);
export function emptyMenu(): MenuDraft {
  return { slug: '', since: { it: '' }, tagline: { it: '' }, instagram: '', sections: [], items: [] };
}
export function newItem(sectionId: string): MenuItem {
  return { id: newId(), sectionId, name: { it: '' }, ingredients: [], price: 0, allergens: [], maybe: [], tags: [], portion: 1, custom: false, hidden: false };
}

/** Parses "7,50", "7.50" or "€ 7" into cents; NaN when it is not a price. */
export function parsePrice(value: string) {
  const clean = value.replace(/[€\s]/g, '').replace(',', '.');
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(clean)) return NaN;
  return Math.round(Number(clean) * 100);
}
export const formatPrice = (cents: number, lang: Lang = 'it') => (cents / 100).toFixed(2).replace('.', lang === 'it' ? ',' : '.');

/** The public snapshot: hidden dishes and empty sections left out, English ingredients filled in. */
export function buildPublicMenu(draft: MenuDraft, name: string, slug: string, cover: string | undefined, publishedAt: string): PublicMenu {
  const sections = draft.sections.map(section => ({
    ...section,
    items: draft.items.filter(item => item.sectionId === section.id && !item.hidden).map(({ sectionId: _s, hidden: _h, ingredients, ...item }) => {
      void _s; void _h;
      return { ...item, ingredients: { it: ingredients, en: ingredients.map(ingredientEn) } };
    }),
  })).filter(section => section.items.length);
  return { style: draft.style ?? 'pizzeria', slug, name, since: draft.since, tagline: draft.tagline, instagram: draft.instagram, cover, sections, publishedAt };
}

/** Words every visible dish in a section shares, so the page says them once in the section header. */
export function sharedOf<T>(lists: T[][]) {
  return lists.length < 2 ? [] : lists.reduce((shared, list) => shared.filter(x => list.includes(x)));
}

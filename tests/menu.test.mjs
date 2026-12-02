// The guest menu: the draft format, what gets published, what each section says once, and that owner text is escaped.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = (await build({
  stdin: { contents: "export * from './src/lib/menu'; export { buildModel, bodyHtml, dishSheetHtml } from './src/components/menu/view'; export { slice } from './src/components/menu/slice';", resolveDir: root, loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', alias: { '@': `${root}src` },
})).outputFiles[0].text;
const { menuDraftSchema, buildPublicMenu, parsePrice, formatPrice, slugify, SLUG, ingredientEn, buildModel, bodyHtml, dishSheetHtml, slice } = await import(`data:text/javascript,${encodeURIComponent(output)}`);
const bonola = JSON.parse(readFileSync(new URL('../docs/menus/il-trancio-di-bonola.json', import.meta.url), 'utf8'));

test('the Bonola menu file is a valid draft with every dish from the PDF', () => {
  const parsed = menuDraftSchema.parse(bonola);
  assert.equal(parsed.sections.length, 4);
  assert.equal(parsed.items.length, 67);
  assert.equal(parsed.items.find(i => i.name.it === 'Farcita').maybe[0], 7);
});

test('publishing leaves out hidden dishes and empty sections and adds English ingredients', () => {
  const draft = structuredClone(bonola);
  draft.items = draft.items.map(i => i.sectionId === 'bibite' ? { ...i, hidden: true } : i);
  draft.items[3].hidden = true;
  const menu = buildPublicMenu(draft, 'Il Trancio di Bonola', 'il-trancio-di-bonola', undefined, '2026-12-02T10:00:00Z');
  assert.deepEqual(menu.sections.map(s => s.id), ['tranci', 'classiche', 'speciali']);
  assert.equal(menu.sections[1].items.length, 11);
  const pugliese = menu.sections[1].items.find(i => i.name.it === 'Pugliese');
  assert.deepEqual(pugliese.ingredients.en, ['tomato', 'mozzarella', 'tuna', 'onions']);
  assert.equal(pugliese.hidden, undefined);
});

test('a pizza section says its shared price, base and allergens once; rows keep only what differs', () => {
  const model = buildModel(buildPublicMenu(bonola, 'Il Trancio di Bonola', 'il-trancio-di-bonola', undefined, '2026-12-02T10:00:00Z'));
  const classiche = model.sections.find(s => s.section.id === 'classiche');
  assert.equal(classiche.same, 750);
  assert.deepEqual(classiche.base.it, ['pomodoro', 'mozzarella']);
  assert.deepEqual(classiche.sharedAllergens, [1, 7]);
  const napoli = model.dishes.find(d => d.name.it === 'Napoli');
  assert.deepEqual(napoli.extra.en, ['anchovies', 'oregano']);
  assert.deepEqual(napoli.extraAllergens, [4]);
  // Searching works in both languages.
  assert.ok(model.dishes.find(d => d.name.it === 'Pugliese').hay.includes('tuna'));
});

test('prices and links', () => {
  assert.equal(parsePrice('7,50'), 750);
  assert.equal(parsePrice('€ 10'), 1000);
  assert.ok(Number.isNaN(parsePrice('sette')));
  assert.equal(formatPrice(110, 'it'), '1,10');
  assert.equal(formatPrice(110, 'en'), '1.10');
  assert.equal(slugify('Il Trancio di Bonola!'), 'il-trancio-di-bonola');
  assert.ok(SLUG.test('uruguay-cafe') && !SLUG.test('-bad') && !SLUG.test('ab'));
  assert.equal(ingredientEn('Tonno'), 'tuna');
  assert.equal(ingredientEn('salsa segreta'), 'salsa segreta');
});

test('owner-typed text is escaped on the guest page', () => {
  const draft = structuredClone(bonola);
  draft.items[0].name.it = '<img src=x onerror=alert(1)>';
  draft.items[0].description = { it: '"><script>bad()</script>' };
  const model = buildModel(buildPublicMenu(draft, 'X', 'x-y', undefined, '2026-12-02T10:00:00Z'));
  const html = bodyHtml(model, { lang: 'it', query: '' }) + dishSheetHtml(model.dishes[0], { lang: 'it', query: '' }, false);
  assert.ok(!html.includes('<img src=x') && !html.includes('<script>'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('the slice drawing is stable per dish and draws unknown toppings safely', () => {
  const a = slice(['pomodoro', 'mozzarella', 'funghi'], { seed: 'x' }), b = slice(['pomodoro', 'mozzarella', 'funghi'], { seed: 'x' });
  assert.equal(a, b);
  assert.ok(slice(['"><b>'], { seed: 'y' }).startsWith('<svg') && !slice(['"><b>'], { seed: 'y' }).includes('<b>'));
});

test('the café menu file is valid and its page draws a cup for every coffee', async () => {
  const cafeOut = (await build({
    stdin: { contents: "export { buildCafe, cafeBody, cafeSheet } from './src/components/menu/cafe-view'; export { cup, CUP_KEYS } from './src/components/menu/cups';", resolveDir: root, loader: 'ts' },
    bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent', alias: { '@': `${root}src` },
  })).outputFiles[0].text;
  const { buildCafe, cafeBody, cafeSheet, cup, CUP_KEYS } = await import(`data:text/javascript,${encodeURIComponent(cafeOut)}`);
  const cafe = menuDraftSchema.parse(JSON.parse(readFileSync(new URL('../docs/menus/uruguay-cafe.json', import.meta.url), 'utf8')));
  assert.equal(cafe.style, 'caffe');
  assert.equal(cafe.items.length, 28);
  assert.equal(cafe.items.find(i => i.name.it === 'Marocchino').price, 170);
  const model = buildCafe(buildPublicMenu(cafe, 'Uruguay Cafe', 'uruguay-cafe', undefined, '2026-12-02T10:00:00Z'));
  const html = cafeBody(model, 'en');
  assert.equal((html.match(/class="group"/g) || []).length, 9); // four coffee groups + one card per other section
  assert.ok(html.includes('Con il latte') === false && html.includes('With milk'));
  assert.equal((html.match(/class="cup-svg"/g) || []).length, 28); // every item is drawn
  for (const key of CUP_KEYS) assert.ok(cup(key, { id: key }).startsWith('<svg'));
  const draft = structuredClone(cafe); draft.items[0].name.it = '<script>x()</script>';
  const evil = buildCafe(buildPublicMenu(draft, 'X', 'x-y', undefined, '2026-12-02T10:00:00Z'));
  assert.ok(!cafeBody(evil, 'it').includes('<script>') && !cafeSheet(evil.items[0], 'it').includes('<script>'));
});

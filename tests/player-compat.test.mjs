// The TV player must run on LG webOS 5+ (Chromium 68): no syntax or APIs newer than that without a polyfill.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = name => readFile(new URL(`../public/player/${name}`, import.meta.url), 'utf8');
const scripts = ['player.js', 'schedule.js', 'sw.js'];

test('built player scripts use no syntax newer than Chromium 68', async () => {
  for (const name of scripts) {
    const code = await read(name);
    assert.doesNotMatch(code, /\?\.[A-Za-z_$[(]/, `${name} still contains optional chaining`);
    assert.doesNotMatch(code, /\?\?/, `${name} still contains nullish coalescing`);
    assert.doesNotMatch(code, /\.(at|replaceAll|flat|flatMap)\(/, `${name} uses a method newer than Chromium 68`);
  }
});

test('player scripts load the polyfills that cover newer APIs', async () => {
  assert.match(await read('player.js'), /import ["']\.\/polyfills\.js["']/);
  assert.match(await read('schedule.js'), /import ["']\.\/polyfills\.js["']/);
  assert.match(await read('sw.js'), /\/player\/polyfills\.js/);
  const polyfills = await read('polyfills.js');
  for (const api of ['AbortSignal.timeout', 'replaceChildren', 'fromEntries']) assert.ok(polyfills.includes(api), `polyfill missing for ${api}`);
});

test('player stylesheet avoids CSS that older TVs drop silently', async () => {
  const css = await read('player.css');
  assert.doesNotMatch(css, /(^|[;{\s])inset\s*:/, 'inset shorthand needs Chromium 87');
  assert.doesNotMatch(css, /:focus-visible/, ':focus-visible needs Chromium 86');
  assert.doesNotMatch(css, /display:\s*flex[^}]*[;\s]gap:/, 'flex gap needs Chromium 84');
});

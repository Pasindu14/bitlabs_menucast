// Boots the real player source in a fake TV and checks what survives without a network.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const source = await readFile(new URL('../player-src/player.js', import.meta.url), 'utf8');
const hooks = `
globalThis.player = { sync, playOrder, advance, note: text => { lastError = text; }, state: () => ({ active, stopped, status, lastError }) };`;
const bundle = (await build({
  stdin: { contents: source + hooks, resolveDir: fileURLToPath(new URL('../player-src/', import.meta.url)), loader: 'js' },
  bundle: true, write: false, format: 'iife', logLevel: 'silent',
})).outputFiles[0].text;

// Hashing runs on another thread and takes as long as the machine needs, so waiting a fixed number of ticks is not enough.
let hashing = 0;
const crypto = { subtle: { digest: async (...args) => { hashing++; try { return await webcrypto.subtle.digest(...args); } finally { hashing--; } } } };
const settle = async () => { for (let quiet = 0; quiet < 60; quiet = hashing ? 0 : quiet + 1) await new Promise(resolve => setImmediate(resolve)); };
const sha = text => createHash('sha256').update(text).digest('hex');
const OLD = 'a'.repeat(64), NEW = 'b'.repeat(64);
const media = (id, type = 'image') => ({ id, name: id, type, mime: type === 'video' ? 'video/mp4' : 'image/png', size: id.length, sha256: sha(id), duration: 10 });
const manifest = (version, items) => ({ version, items, schedule: { enabled: false }, fit: 'contain', muted: true });
const key = item => `/player/media/${item.sha256}`;
const offline = async () => { throw new TypeError('Failed to fetch'); };
const reply = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });

/** `stored` is what a previous run left on the TV. */
async function boot({ stored, files = [], token = OLD, hash = '', fetch = offline, local = {}, controlled = true, answersClaim = true, session = new Map(), persist = async () => true, estimate = true } = {}) {
  const elements = new Map(), timers = [], intervals = [], registrations = [], workerListeners = [];
  // After Ctrl+F5 the page has no controller until the active worker is asked to claim it.
  const worker = {
    controller: controlled ? {} : null,
    addEventListener: (type, fn) => { if (type === 'controllerchange') workerListeners.push(fn); },
    ready: Promise.resolve({ active: { postMessage: text => { if (text !== 'claim' || !answersClaim) return; worker.controller = {}; setImmediate(() => workerListeners.splice(0).forEach(fn => fn())); } } }),
    register: async (url, options) => { registrations.push({ url, scope: options.scope }); return { addEventListener() {}, update: async () => {} }; },
  };
  const saved = new Map(Object.entries({ tokenHash: sha(token), playlists: stored }));
  const storage = new Map(Object.entries({ 'menucast-screen-key': token, ...local }));
  const cached = new Map(files.map(item => [key(item), new Response(item.id)]));
  let reloads = 0, wiped = 0;
  const element = () => ({
    hidden: false, textContent: '', value: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, paused: true, src: '', complete: true, naturalWidth: 1,
    pause() {}, load() {}, focus() {}, replaceChildren() {}, append() {}, removeAttribute(name) { this[name] = ''; }, getAttribute(name) { return this[name]; }, addEventListener() {}, canPlayType: () => 'probably', play() { return Promise.resolve(); }, decode: () => Promise.resolve(),
  });
  const $ = id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  $('setup').hidden = false;
  const body = element();
  const db = { transaction: () => { const tx = { objectStore: () => ({
    put: (value, name) => { saved.set(name, value); setImmediate(() => tx.oncomplete?.()); },
    get: name => { const request = {}; setImmediate(() => { request.result = saved.get(name); request.onsuccess?.(); }); return request; },
  }) }; return tx; } };
  const cache = {
    match: async name => cached.get(name)?.clone(), put: async (name, response) => { cached.set(name, response); },
    keys: async () => [...cached.keys()].map(name => ({ url: `https://tv.test${name}` })), delete: async request => cached.delete(new URL(request.url).pathname),
  };
  const calls = [];
  const sandbox = {
    console, URL, URLSearchParams, Response, TextEncoder, crypto, AbortSignal, Image: class { decode() { return Promise.resolve(); } },
    setTimeout: (fn, delay) => { timers.push({ fn, delay }); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].cleared = true; },
    setInterval: (fn, delay) => { intervals.push({ fn, delay }); return intervals.length; }, clearInterval() {},
    indexedDB: { open: () => { const request = {}; setImmediate(() => { request.result = db; request.onsuccess(); }); return request; } },
    caches: { open: async () => cache, delete: async () => { wiped++; cached.clear(); } },
    window: { isSecureContext: true, addEventListener() {} }, document: { getElementById: $, addEventListener() {}, body, documentElement: element(), head: element() },
    navigator: { onLine: true, storage: { estimate: estimate ? async () => ({ quota: 1e9, usage: 0 }) : undefined, persist }, serviceWorker: worker },
    sessionStorage: { getItem: name => session.get(name) ?? null, setItem: (name, value) => session.set(name, String(value)), removeItem: name => session.delete(name) },
    location: { hash, search: '', pathname: '/player/', reload: () => { reloads++; } }, history: { replaceState() {} }, performance: { now: () => 0 }, WebSocket: class { send() {} },
    localStorage: { getItem: name => storage.get(name) ?? null, setItem: (name, value) => storage.set(name, String(value)), removeItem: name => storage.delete(name) },
    fetch: async (url, init) => { calls.push({ url, auth: init?.headers?.Authorization }); return fetch(url, init); },
  };
  sandbox.window.caches = sandbox.caches;
  vm.runInNewContext(bundle, sandbox);
  await settle();
  /** Runs the pending playback timers with this delay, as the clock would. */
  const play = async delay => { const due = timers.filter(t => !t.cleared && !t.ran && t.delay === delay); for (const timer of due) { timer.ran = true; await timer.fn(); await settle(); } return due.length; };
  return { body, player: sandbox.player, cached, saved, storage, intervals, registrations, calls, timers, $, play, sync: async urgent => { await sandbox.player.sync(urgent); await settle(); }, reloads: () => reloads, wiped: () => wiped };
}

test('one lost file and no server: nothing is deleted and the rest keeps playing', async () => {
  const items = [media('one'), media('two'), media('three')];
  const tv = await boot({ stored: { active: manifest('v1', items), previous: null }, files: [items[1], items[2]] });
  await tv.sync(true);
  assert.equal(tv.cached.size, 2, 'both remaining files survive failed syncs');
  assert.equal(tv.player.state().active.version, 'v1');
  assert.equal(await tv.play(0), 1, 'the missing file is skipped without waiting');
  assert.equal(tv.player.state().status, 'Playing');
  assert.equal(await tv.play(10000), 1);
  assert.equal(tv.player.state().status, 'Playing', 'the next cached file follows');
});

test('with every file lost the screen says why instead of staying black', async () => {
  const tv = await boot({ stored: { active: manifest('v1', [media('one')]), previous: null }, files: [] });
  assert.equal(tv.$('setup').hidden, false);
  assert.match(tv.$('message').textContent, /missing/i);
});

test('falling back to the older playlist keeps the newer files for repair', async () => {
  const old = media('old'), a = media('new-a'), b = media('new-b');
  const record = { active: manifest('v2', [a, b]), previous: manifest('v1', [old]) };
  const tv = await boot({ stored: record, files: [old, a] });
  await tv.sync(true);
  assert.equal(tv.player.state().active.version, 'v1');
  assert.equal(tv.cached.size, 2);
  assert.equal(tv.saved.get('playlists').active.version, 'v2', 'the stored record is not overwritten');
});

test('a new key opened without a server leaves the key and the content alone', async () => {
  const item = media('one');
  const tv = await boot({ stored: { active: manifest('v1', [item]), previous: null }, files: [item], hash: `#key=${NEW}` });
  assert.equal(tv.wiped(), 0);
  assert.equal(tv.cached.size, 1);
  assert.equal(tv.storage.get('menucast-screen-key'), OLD);
  assert.equal(tv.storage.get('menucast-next-key'), NEW);
  assert.equal(tv.player.state().status, 'Playing');
});

test('a refused new key is dropped; an accepted one is adopted', async () => {
  const item = media('one'), stored = { active: manifest('v1', [item]), previous: null };
  const server = status => async (url, init) => init.headers.Authorization === `Bearer ${NEW}` ? reply(status === 200 ? manifest('v9', [item]) : { error: 'no' }, status) : reply(manifest('v1', [item]));
  const refused = await boot({ stored, files: [item], hash: `#key=${NEW}`, fetch: server(401) });
  assert.equal(refused.storage.get('menucast-screen-key'), OLD);
  assert.equal(refused.storage.has('menucast-next-key'), false);
  assert.equal(refused.cached.size, 1);
  const accepted = await boot({ stored, files: [item], hash: `#key=${NEW}`, fetch: server(200) });
  assert.equal(accepted.storage.get('menucast-screen-key'), NEW);
  assert.equal(accepted.reloads(), 1);
});

test('a captive portal page does not count as an accepted key', async () => {
  const item = media('one');
  const portal = async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('<html>'); } });
  const tv = await boot({ stored: { active: manifest('v1', [item]), previous: null }, files: [item], hash: `#key=${NEW}`, fetch: portal });
  assert.equal(tv.storage.get('menucast-screen-key'), OLD);
  assert.equal(tv.cached.size, 1);
});

test('timers are running while the first download is still going', async () => {
  const item = media('one'), added = media('two');
  const hanging = async url => url === '/api/device/manifest' ? reply(manifest('v2', [item, added])) : new Promise(() => {});
  const tv = await boot({ stored: { active: manifest('v1', [item]), previous: null }, files: [item], fetch: hanging });
  assert.deepEqual(tv.intervals.map(i => i.delay).sort((a, b) => a - b).filter(d => [1000, 15000, 30000].includes(d)), [1000, 15000, 30000]);
});

test('the connection error clears once the internet is back, and the dashboard is told', async () => {
  const item = media('one');
  let online = false;
  const fetch = async url => { if (!online) throw new TypeError('Failed to fetch'); return reply(url === '/api/device/manifest' ? manifest('v1', [item]) : {}); };
  const tv = await boot({ stored: { active: manifest('v1', [item]), previous: null }, files: [item], fetch });
  assert.equal(tv.player.state().lastError, 'Failed to fetch');
  online = true; tv.calls.length = 0;
  await tv.sync(true);
  assert.equal(tv.player.state().lastError, '');
  assert.ok(tv.calls.some(call => call.url === '/api/device/heartbeat'));
});

test('a successful check leaves playback problems on the dashboard', async () => {
  const item = media('one');
  let online = false;
  const fetch = async () => { if (!online) throw new TypeError('Failed to fetch'); return reply(manifest('v1', [item])); };
  const tv = await boot({ stored: { active: manifest('v1', [item]), previous: null }, files: [item], fetch });
  tv.player.note('Playback needs permission.');
  online = true; await tv.sync(true);
  assert.equal(tv.player.state().lastError, 'Playback needs permission.');
});

test('after Ctrl+F5 the player asks its worker to take over and keeps playing', async () => {
  const item = media('one');
  const tv = await boot({ stored: { active: manifest('v1', [item]), previous: null }, files: [item], controlled: false });
  assert.equal(tv.player.state().status, 'Playing');
  assert.equal(tv.reloads(), 0);
});

test('a worker that does not take over gets one quick reload, then slow retries', async () => {
  const item = media('one'), session = new Map();
  const stuck = () => boot({ stored: { active: manifest('v1', [item]), previous: null }, files: [item], controlled: false, answersClaim: false, session });
  const first = await stuck();
  assert.equal(await first.play(5000), 1);
  assert.equal(first.reloads(), 1);
  const second = await stuck();
  await second.play(5000);
  assert.equal(second.reloads(), 0, 'no reload loop');
  assert.match(second.$('message').textContent, /Restarting/);
  await second.play(60000);
  assert.equal(second.reloads(), 1);
  assert.equal(second.cached.size, 1, 'content is untouched');
});

test('video only and image only play just their kind', async () => {
  const photo = media('photo'), clip = media('clip', 'video');
  for (const [type, expected] of [['only-image', 'photo'], ['only-video', 'clip']]) {
    const active = { ...manifest('v1', [photo, clip]), layout: { type } };
    const tv = await boot({ stored: { active, previous: null }, files: [photo, clip] });
    assert.equal(tv.player.state().status, 'Playing');
    assert.equal(tv.$(expected === 'clip' ? 'video' : 'imageNext').src, key(expected === 'clip' ? clip : photo));
    assert.equal(tv.$(expected === 'clip' ? 'imageNext' : 'video').src || '', '', `${type} leaves the other kind alone`);
  }
});

test('the screen turns to the saved orientation, even while closed', async () => {
  const photo = media('photo');
  const closed = { enabled: true, timezone: 'Europe/Rome', days: Array.from({ length: 7 }, () => ({ enabled: false, open: '08:00', close: '22:00' })), exceptions: [] };
  for (const extra of [{ orientation: 'portrait-right' }, { orientation: 'portrait-right', schedule: closed }, {}]) {
    const tv = await boot({ stored: { active: { ...manifest('v1', [photo]), ...extra }, previous: null }, files: [photo] });
    assert.equal(tv.body.dataset.orientation, extra.orientation || 'landscape');
  }
});

test('a TV that never answers the storage permission still shows a pairing code', async () => {
  const fetch = async url => url === '/api/device/pair/start' ? reply({ code: 'ABC234', secret: 'f'.repeat(64), expiresIn: 900 }) : reply({ status: 'pending' });
  const tv = await boot({ stored: null, token: '', fetch, persist: () => new Promise(() => {}) });
  assert.equal(tv.$('pairCode').textContent, 'ABC-234');
});

test('a TV without a storage estimate still downloads', async () => {
  const item = media('one');
  const fetch = async url => url === '/api/device/manifest' ? reply(manifest('v1', [item]))
    : url.includes('media-url') ? reply({ url: 'https://storage.test/one', direct: true })
    : { ok: true, status: 200, json: async () => ({}), arrayBuffer: async () => new TextEncoder().encode(item.id).buffer };
  const tv = await boot({ stored: null, fetch, estimate: false });
  assert.equal(tv.player.state().active?.version, 'v1');
});

test('the start-up check explains a stuck or unsupported player and stays quiet otherwise', async () => {
  const html = await readFile(new URL('../player-src/index.html', import.meta.url), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const run = (status, step, failed) => {
    const elements = { connection: { textContent: status }, message: { textContent: 'before' }, setup: { hidden: true } };
    let check;
    vm.runInNewContext(script, { document: { getElementById: id => elements[id] }, navigator: { userAgent: 'TestTV/1' }, window: { menucastStep: step, addEventListener: (type, fn) => { if (failed) fn({ target: { src: failed } }); } }, setTimeout: fn => { check = fn; } });
    check();
    return elements.message.textContent;
  };
  assert.match(run('Starting…'), /did not run.*TestTV\/1/);
  assert.match(run('Starting…', 'installing the offline worker'), /stuck while installing the offline worker/);
  assert.match(run('Starting…', undefined, 'https://tv.test/player/player.js'), /could not be downloaded.*player.js/);
  assert.equal(run('Online · Playing', 'x'), 'before');
  assert.doesNotMatch(script, /=>|\bconst\b|\blet\b|`/, 'must run on old browsers');
});

test('a decode error moves on to the next way of playing the video', async () => {
  const clip = media('clip', 'video');
  const tv = await boot({ stored: { active: manifest('v1', [clip]), previous: null }, files: [clip] });
  const video = tv.$('video'), tried = [];
  // Seen on a Samsung TV: the cached file fails with an AbortError and media error 3.
  video.play = function () {
    tried.push(this.src);
    const direct = this.src === key(clip);
    this.error = direct ? { code: 3, message: '' } : null;
    return direct ? Promise.reject(Object.assign(new Error(), { name: 'AbortError' })) : Promise.resolve();
  };
  const step = tv.player.advance();
  for (let i = 0; i < 4; i++) { await settle(); await tv.play(400); }
  await step;
  assert.equal(tv.player.state().status, 'Playing');
  assert.match(tried.at(-1), /^blob:/);
  assert.match(tv.player.state().lastError, /memory copy/);
});

test('video modes flagged as unusable are still tried after streaming', async () => {
  const now = Date.now();
  const tv = await boot({ stored: null, local: { 'menucast-bad-modes-1': JSON.stringify({ cache: now, blob: now, mse: now }) } });
  assert.deepEqual([...tv.player.playOrder()], ['stream', 'cache', 'blob', 'mse']);
});

test('a flagged mode that works again is trusted again', async () => {
  const clip = media('clip', 'video'), now = Date.now();
  const tv = await boot({ stored: { active: manifest('v1', [clip]), previous: null }, files: [clip], local: { 'menucast-bad-modes-1': JSON.stringify({ cache: now, blob: now, mse: now }) } });
  assert.equal(tv.player.state().status, 'Playing');
  assert.deepEqual([...tv.player.playOrder()], ['cache', 'stream', 'blob', 'mse']);
});

test('"/player" without the slash has its own offline redirect', async () => {
  const tv = await boot({ stored: null });
  assert.ok(tv.registrations.some(r => r.url === '/player-alias-sw.js' && r.scope === '/player'));
  const handlers = {};
  const alias = await readFile(new URL('../public/player-alias-sw.js', import.meta.url), 'utf8');
  vm.runInNewContext(alias, { URL, Response: { redirect: (location, status) => ({ location, status }) }, self: { location: { origin: 'https://tv.test' }, skipWaiting() {}, addEventListener: (type, fn) => { handlers[type] = fn; } } });
  const answer = path => { let response; handlers.fetch({ request: { url: `https://tv.test${path}` }, respondWith: value => { response = value; } }); return response; };
  assert.deepEqual(answer('/player?mode=blob'), { location: '/player/?mode=blob', status: 302 });
  assert.equal(answer('/player/index.html'), undefined);
  assert.equal(answer('/players'), undefined);
});

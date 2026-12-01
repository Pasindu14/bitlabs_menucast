// Runs the real player source against a minimal fake browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createHash, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const source = await readFile(new URL('../player-src/player.js', import.meta.url), 'utf8');
const hooks = `
globalThis.player = {
  sync, activate, advance, stop, evaluateSchedule, connectLive,
  setup: (nextDb, nextCache) => { db = nextDb; cache = nextCache; token = 'a'.repeat(64); },
  set: values => { if ('active' in values) active = values.active; if ('pending' in values) pending = values.pending; },
  state: () => ({ active, pending, stopped, status, lastError }),
};`;
const bundle = (await build({
  stdin: { contents: source + hooks, resolveDir: fileURLToPath(new URL('../player-src/', import.meta.url)), loader: 'js' },
  bundle: true, write: false, format: 'iife', logLevel: 'silent',
})).outputFiles[0].text;

const settle = () => new Promise(resolve => setImmediate(resolve));
const sha = text => createHash('sha256').update(text).digest('hex');
const media = (id, body, type = 'image') => ({ id, name: id, type, mime: type === 'video' ? 'video/mp4' : 'image/png', size: Buffer.byteLength(body), sha256: sha(body), duration: 10, body });
const manifest = (version, items) => ({ version, items, schedule: { enabled: false }, fit: 'contain', muted: true });

function harness({ fetch } = {}) {
  const elements = new Map(), timers = [], sockets = [], stored = new Map(), files = new Map();
  let clock = 1000000;
  const element = () => ({
    hidden: false, textContent: '', style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, paused: true, src: '', plays: 0,
    pause() {}, load() {}, focus() {}, replaceChildren() {}, removeAttribute(name) { this[name] = ''; }, getAttribute(name) { return this[name]; }, addEventListener() {}, canPlayType: () => 'probably',
    play() { this.plays++; this.paused = false; return Promise.resolve(); },
  });
  const $ = id => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  const db = {
    transaction: () => {
      const tx = { objectStore: () => ({
        put: (value, key) => { stored.set(key, value); setImmediate(() => tx.oncomplete?.()); },
        get: key => { const request = {}; setImmediate(() => { request.result = stored.get(key); request.onsuccess?.(); }); return request; },
      }) };
      return tx;
    },
  };
  const cache = {
    match: async key => files.get(key)?.clone(),
    put: async (key, response) => { files.set(key, response); },
    keys: async () => [...files.keys()].map(key => ({ url: `https://tv.test${key}` })),
    delete: async request => files.delete(new URL(request.url).pathname),
  };
  class FakeSocket { constructor(url) { this.url = url; this.readyState = 1; sockets.push(this); } send() {} }
  const sandbox = {
    console, URL, URLSearchParams, Response, TextEncoder, crypto: webcrypto, AbortSignal,
    Date: class extends Date { static now() { return clock; } },
    setTimeout: (fn, delay) => { timers.push({ fn, delay }); return timers.length; }, clearTimeout: id => { if (timers[id - 1]) timers[id - 1].cleared = true; },
    setInterval: () => 0, clearInterval: () => {},
    window: { isSecureContext: false, addEventListener() {} }, document: { getElementById: $, addEventListener() {}, body: element(), documentElement: element(), head: element() },
    navigator: { onLine: true, storage: { estimate: async () => ({ quota: 1e9, usage: 0 }) } },
    location: { hash: '', search: '', pathname: '/player/' }, localStorage: { getItem: () => '', setItem() {}, removeItem() {} }, history: { replaceState() {} },
    performance: { now: () => 0 }, caches: {}, WebSocket: FakeSocket, Image: class {}, fetch,
  };
  vm.runInNewContext(bundle, sandbox);
  sandbox.player.setup(db, cache);
  return { player: sandbox.player, files, sockets, timers, $, tick: ms => { clock += ms; } };
}

/** Serves one manifest and its media; `broken` holds ids whose download currently fails. */
function server(current) {
  const calls = [], broken = new Set();
  const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
  return {
    calls, broken,
    fetch: async url => {
      calls.push(url);
      if (url === '/api/device/manifest') return current.status ? json({ error: 'no' }, current.status) : json(current.manifest);
      const located = url.match(/media-url\/(.+)$/);
      if (located) return json({ url: `https://storage.test/${located[1]}`, direct: true });
      const id = url.split('/').at(-1), item = current.manifest.items.find(m => m.id === id);
      if (broken.has(id)) return { ok: false, status: 500 };
      return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(item.body).buffer };
    },
  };
}
const downloads = (calls, id) => calls.filter(url => url === `https://storage.test/${id}`).length;

test('a failed sync keeps the files it already verified and backs off', async () => {
  const state = { manifest: manifest('v2', [media('one', 'first'), media('two', 'second')]) };
  const api = server(state); api.broken.add('two');
  const tv = harness({ fetch: api.fetch });
  await tv.player.sync();
  assert.equal(tv.files.size, 1, 'the verified file survives the failure');
  await tv.player.sync();
  assert.equal(downloads(api.calls, 'two'), 1, 'no immediate retry');
  tv.tick(15001); await tv.player.sync();
  assert.equal(downloads(api.calls, 'two'), 2, 'retried after the delay');
  tv.tick(15001); await tv.player.sync();
  assert.equal(downloads(api.calls, 'two'), 2, 'the delay doubled');
  api.broken.clear(); await tv.player.sync(true);
  assert.equal(downloads(api.calls, 'one'), 1, 'the first file was downloaded only once');
  assert.equal(tv.player.state().active.version, 'v2');
});

test('a new version is downloaded at once even while an old one is backing off', async () => {
  const state = { manifest: manifest('v2', [media('one', 'first')]) };
  const api = server(state); api.broken.add('one');
  const tv = harness({ fetch: api.fetch });
  await tv.player.sync();
  state.manifest = manifest('v3', [media('three', 'third')]);
  await tv.player.sync();
  assert.equal(tv.player.state().active.version, 'v3');
});

test('a revoked key keeps the playlist and says the screen was disconnected', async () => {
  const old = manifest('v1', [media('one', 'first')]);
  const tv = harness({ fetch: server({ status: 401 }).fetch });
  tv.player.set({ active: old });
  await tv.player.sync();
  assert.equal(tv.player.state().active, old);
  assert.match(tv.player.state().lastError, /disconnected/);
  assert.match(tv.$('connection').textContent, /Disconnected/);
});

test('two switches at the same time never leave the screen without a playlist', async () => {
  const tv = harness();
  const next = manifest('v2', []);
  tv.player.set({ active: manifest('v1', []), pending: next });
  await Promise.all([tv.player.activate(), tv.player.activate()]);
  assert.equal(tv.player.state().active, next);
  assert.equal(tv.player.state().pending, null);
});

test('a video that is still loading does not start after playback was stopped', async () => {
  const clip = media('clip', 'video-bytes', 'video');
  const tv = harness();
  let release; const gate = new Promise(resolve => { release = resolve; });
  tv.player.setup(null, { match: async () => { await gate; return new Response('video-bytes'); } });
  tv.player.set({ active: manifest('v1', [clip]) });
  const step = tv.player.advance();
  await settle();
  tv.player.stop(); release(); await step;
  assert.equal(tv.$('video').plays, 0);
  assert.equal(tv.player.state().stopped, true);
});

test('live push keeps a single socket through errors and repeated connects', async () => {
  const tv = harness({ fetch: async () => ({ ok: true, status: 200, json: async () => ({ realtime: { url: 'https://p.test', key: 'k', topic: 't' } }) }) });
  await Promise.all([tv.player.connectLive(), tv.player.connectLive()]);
  assert.equal(tv.sockets.length, 1);
  const before = tv.timers.length;
  tv.sockets[0].onerror?.(); tv.sockets[0].onclose();
  tv.sockets[0].onclose();
  assert.equal(tv.timers.slice(before).filter(timer => !timer.cleared).length, 1, 'one reconnect scheduled');
});

const picture = (body = 'first') => media('one', body);
const stored = () => ({ match: async () => new Response('bytes') });

test('a picture waits for its decode, and a broken one is retried instead of shown', async () => {
  const tv = harness();
  tv.player.setup(null, stored());
  const incoming = tv.$('imageNext');
  incoming.hidden = true; incoming.decode = () => Promise.reject(new Error('broken')); incoming.complete = false;
  tv.player.set({ active: manifest('v1', [picture()]) });
  await tv.player.advance();
  assert.equal(incoming.hidden, true);
  assert.equal(tv.player.state().lastError, 'Image could not be displayed.');
  assert.ok(tv.timers.some(timer => timer.delay === 3000 && !timer.cleared));
});

test('a picture that is still decoding does not appear after playback was stopped', async () => {
  const tv = harness();
  tv.player.setup(null, stored());
  const incoming = tv.$('imageNext');
  let release; incoming.decode = () => new Promise(resolve => { release = resolve; });
  tv.player.set({ active: manifest('v1', [picture()]) });
  const step = tv.player.advance();
  while (!release) await settle();
  tv.player.stop(); release(); await step;
  assert.equal(incoming.hidden, true);
  assert.equal(tv.timers.filter(timer => timer.delay === 10000 && !timer.cleared).length, 0, 'no next picture scheduled');
});

test('switching playlists reports to the dashboard straight away', async () => {
  const calls = [];
  const tv = harness({ fetch: async url => { calls.push(url); return { ok: true }; } });
  tv.player.setup({ transaction: () => { const tx = { objectStore: () => ({ put: () => setImmediate(() => tx.oncomplete()) }) }; return tx; } }, { keys: async () => [] });
  tv.player.set({ active: manifest('v1', []), pending: manifest('v2', []) });
  await tv.player.activate(); await settle();
  assert.deepEqual(calls, ['/api/device/heartbeat']);
});

const dual = items => ({ ...manifest('v1', items), layout: { type: 'dual-video' } });
const wide = media('wide', 'wide-bytes', 'video');
const tall = { ...media('tall', 'tall-bytes', 'video'), zone: 'side' };
const drain = async () => { for (let i = 0; i < 20; i++) await settle(); };

test('the wide + vertical layout plays one video on each side', async () => {
  const tv = harness();
  tv.player.setup(null, stored());
  tv.player.set({ active: dual([wide, tall]) });
  await tv.player.advance(); await drain();
  assert.match(tv.$('video').src, new RegExp(wide.sha256));
  assert.match(tv.$('side').src, new RegExp(tall.sha256));
  assert.equal(tv.$('side').muted, true);
});

test('a TV that cannot play the second video falls back to one after another', async () => {
  const tv = harness();
  tv.player.setup(null, { match: async () => new Response('bytes') });
  tv.$('side').play = () => Promise.reject(new Error('no decoder'));
  tv.player.set({ active: dual([wide, tall]) });
  await tv.player.advance(); await drain();
  assert.match(tv.player.state().lastError, /two videos/);
  assert.equal(tv.$('side').hidden, true);
  await tv.player.advance();
  assert.match(tv.$('video').src, new RegExp(tall.sha256), 'the vertical video still plays, full screen');
});

test('a layout fit wins over the screen fit, separately for video and pictures', async () => {
  const tv = harness();
  tv.player.setup(null, stored());
  const layout = { type: 'fullscreen', videoFit: 'fill' };
  tv.player.set({ active: { ...manifest('v1', [media('clip', 'bytes', 'video'), picture()]), layout } });
  await tv.player.advance();
  assert.equal(tv.$('video').style.objectFit, 'fill');
  await tv.player.advance();
  assert.equal(tv.$('imageNext').style.objectFit, 'contain');
});

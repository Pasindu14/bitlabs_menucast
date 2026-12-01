// Publish rules, input validation and the pairing limiter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('../', import.meta.url));
// Server modules import Next-only packages that these rules never touch.
const stubs = {
  name: 'stubs',
  setup(api) {
    api.onResolve({ filter: /^server-only$|utils\/supabase\/server$/ }, args => ({ path: args.path, namespace: 'stub' }));
    api.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export const createClient = () => { throw new Error("not available in tests"); };' }));
  },
};
const output = (await build({
  stdin: { contents: "export * from './src/lib/actions'; export * from './src/lib/rate-limit'; export * from './src/lib/local-access'; export { defaultSchedule } from './src/lib/types';", resolveDir: root, loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', packages: 'external', plugins: [stubs], logLevel: 'silent',
})).outputFiles[0].text;
const file = new URL('../node_modules/.cache/menucast-actions.test.mjs', import.meta.url);
await mkdir(new URL('./', file), { recursive: true });
await writeFile(file, output);
const { actionSchema, applyAction, layoutSchema, createRateLimiter, localAllowed, defaultSchedule } = await import(file.href);
await rm(file);

const item = (id, type) => ({ id, name: id, type, mime: '', size: 1, sha256: id, storagePath: id, createdAt: '' });
const workspace = () => ({
  media: [item('photo', 'image'), item('clip', 'video')],
  playlists: [{ id: 'list', name: 'Menu', description: '', items: [{ mediaId: 'photo', duration: 5 }], updatedAt: '', version: 0 }],
  screens: [], schedule: structuredClone(defaultSchedule), settings: { name: 'Test' }, activity: [],
});
const screen = { type: 'createScreen', name: 'Counter', location: '', playlistId: 'list', fit: 'contain', muted: true };

test('a new screen receives the published playlist and only a hash of its key', () => {
  const state = workspace();
  const { token } = applyAction(state, screen);
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(state.screens[0].tokenHash, token);
  assert.deepEqual(state.screens[0].manifest.items.map(i => i.id), ['photo']);
});

test('saving a draft leaves screens unchanged until it is published', () => {
  const state = workspace();
  applyAction(state, screen);
  const version = state.screens[0].manifest.version;
  applyAction(state, { type: 'savePlaylist', id: 'list', name: 'Menu', description: '', items: [{ mediaId: 'clip', duration: 5 }] });
  assert.equal(state.screens[0].manifest.version, version);
  applyAction(state, { type: 'publish', id: 'list' });
  assert.notEqual(state.screens[0].manifest.version, version);
  assert.deepEqual(state.screens[0].manifest.items.map(i => i.id), ['clip']);
});

test('split layouts need both a video and an image; used media cannot be deleted', () => {
  const state = workspace();
  const layout = { type: 'video-top', split: 65, carousel: 'scroll', speed: 'slow' };
  assert.throws(() => applyAction(state, { ...screen, layout }), /at least one video and one image/);
  assert.throws(() => applyAction(state, { type: 'deleteMedia', id: 'photo' }), /Remove this item/);
});

test('vertical video layouts are accepted and need both a video and an image', () => {
  for (const type of ['video-portrait-left', 'video-portrait-right']) {
    const layout = { type, split: 65, carousel: 'slide', speed: 'medium' };
    assert.equal(layoutSchema.safeParse(layout).success, true);
    const state = workspace();
    assert.throws(() => applyAction(state, { ...screen, layout }), /at least one video and one image/);
    state.playlists[0].items.push({ mediaId: 'clip', duration: 5 });
    applyAction(state, { ...screen, layout });
    assert.equal(state.screens.at(-1).manifest.layout.type, type);
  }
});

test('the wide + vertical layout keeps each video on its side and needs both sides', () => {
  const state = workspace();
  const layout = { type: 'dual-video', split: 65, carousel: 'scroll', speed: 'medium' };
  const items = [{ mediaId: 'photo', duration: 5 }, { mediaId: 'clip', duration: 5 }];
  const save = { type: 'savePlaylist', id: 'list', name: 'Menu', description: '', layout, items };
  applyAction(state, save);
  assert.throws(() => applyAction(state, { ...screen, layout }), /video on the right side/);
  const sided = actionSchema.parse({ ...save, items: [items[0], { ...items[1], zone: 'side' }] });
  applyAction(state, sided);
  applyAction(state, { ...screen, layout });
  assert.deepEqual(state.screens.at(-1).manifest.items.map(i => i.zone), [undefined, 'side']);
  applyAction(state, { ...save, items: [{ ...items[1], zone: 'side' }] });
  assert.throws(() => applyAction(state, { type: 'publish', id: 'list' }), /something for the left/);
});

test('a screen can fit, crop or stretch its content', () => {
  for (const fit of ['contain', 'cover', 'fill']) {
    const state = workspace();
    applyAction(state, actionSchema.parse({ ...screen, fit }));
    assert.equal(state.screens[0].manifest.fit, fit);
  }
});

test('a layout keeps its own video and picture fit', () => {
  const layout = { type: 'fullscreen', split: 65, carousel: 'scroll', speed: 'medium', videoFit: 'fill', imageFit: 'cover' };
  assert.deepEqual(layoutSchema.parse(layout), layout);
  assert.equal(layoutSchema.safeParse({ ...layout, videoFit: 'zoom' }).success, false);
  const state = workspace();
  applyAction(state, actionSchema.parse({ ...screen, layout }));
  assert.equal(state.screens[0].manifest.layout.videoFit, 'fill');
});

test('video only and image only layouts need that kind of media', () => {
  const layout = type => ({ type, split: 65, carousel: 'scroll', speed: 'medium' });
  const state = workspace();
  assert.throws(() => applyAction(state, actionSchema.parse({ ...screen, layout: layout('only-video') })), /at least one video/);
  const images = workspace();
  applyAction(images, actionSchema.parse({ ...screen, layout: layout('only-image') }));
  assert.equal(images.screens[0].manifest.layout.type, 'only-image');
  const videos = workspace();
  videos.playlists[0].items = [{ mediaId: 'clip', duration: 5 }];
  assert.throws(() => applyAction(videos, actionSchema.parse({ ...screen, layout: layout('only-image') })), /at least one image/);
  applyAction(videos, actionSchema.parse({ ...screen, layout: layout('only-video') }));
});

test('a screen keeps its orientation, also when an older dashboard saves it', () => {
  const state = workspace();
  const { screenId } = applyAction(state, actionSchema.parse({ ...screen, orientation: 'portrait-left' }));
  assert.equal(state.screens[0].manifest.orientation, 'portrait-left');
  applyAction(state, actionSchema.parse({ ...screen, type: 'updateScreen', id: screenId }));
  assert.equal(state.screens[0].manifest.orientation, 'portrait-left');
  applyAction(state, actionSchema.parse({ ...screen, type: 'updateScreen', id: screenId, orientation: 'landscape' }));
  assert.equal(state.screens[0].manifest.orientation, 'landscape');
  assert.equal(actionSchema.safeParse({ ...screen, orientation: 'diagonal' }).success, false);
});

test('layouts and actions from the network are validated', () => {
  assert.equal(layoutSchema.safeParse({ type: 'sideways', split: 65, carousel: 'scroll', speed: 'slow' }).success, false);
  assert.equal(layoutSchema.safeParse({ type: 'fullscreen', split: 5, carousel: 'scroll', speed: 'slow' }).success, false);
  assert.equal(actionSchema.safeParse({ ...screen, fit: 'stretch' }).success, false);
});

test('the pairing limiter blocks one address and resets after its window', () => {
  let time = 0;
  const allow = createRateLimiter(2, 1000, () => time);
  assert.deepEqual([allow('a'), allow('a'), allow('a'), allow('b')], [true, true, false, true]);
  time = 1001;
  assert.equal(allow('a'), true);
});

test('the local demo is refused unless enabled and requested from this computer', () => {
  const request = (url, headers = {}) => new Request(url, { headers });
  const before = process.env.MENUCAST_LOCAL_DEMO;
  try {
    process.env.MENUCAST_LOCAL_DEMO = 'false';
    assert.equal(localAllowed(request('http://localhost:3000/')), false);
    process.env.MENUCAST_LOCAL_DEMO = 'true';
    assert.equal(localAllowed(request('http://localhost:3000/')), true);
    assert.equal(localAllowed(request('https://menu.example.com/')), false);
    assert.equal(localAllowed(request('http://localhost:3000/', { 'x-forwarded-for': '203.0.113.2' })), false);
  } finally {
    if (before === undefined) delete process.env.MENUCAST_LOCAL_DEMO; else process.env.MENUCAST_LOCAL_DEMO = before;
  }
});

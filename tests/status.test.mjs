// What the dashboard says about playlists, screens, uploads and dates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const output = (await build({
  stdin: { contents: "export * from './src/lib/status';", resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
})).outputFiles[0].text;
const { playlistState, screenHealth, isSynced, timeAgo, todayIn, uploadProblem, mimeOf, setupSteps, mediaRemovalBlock, playlistRemovalBlock, screenNote, MAX_FILE_BYTES } = await import(`data:text/javascript,${encodeURIComponent(output)}`);

const NOW = Date.parse('2026-12-01T10:00:00Z');
const seen = minutes => new Date(NOW - minutes * 60000).toISOString();
const screen = { id: 's', name: 'Counter', playlistId: 'p', manifest: { version: 'v2', items: [{ id: 'photo' }] } };
const report = (changes = {}) => ({ id: 's', lastSeen: seen(0), version: 'v2', cached: 1, total: 1, ...changes });

test('notes from a TV that is still playing are not shown as errors', () => {
  assert.equal(screenNote(undefined), undefined);
  assert.equal(screenNote(''), undefined);
  for (const report of ['Playing via media source. Tried: ', 'Playing via memory copy. Tried: cache: NotSupportedError code 4']) {
    assert.equal(screenNote(report).tone, 'ok');
    assert.match(screenNote(report).text, /downloaded video/);
  }
  assert.equal(screenNote('Playing via ONLINE stream (needs internet). Tried: cache: x').tone, 'warning');
  assert.equal(screenNote('Playing without sound because the browser blocked audio. Press a key or click for sound.').tone, 'warning');
  for (const report of ['Failed to fetch', 'Cached file missing: menu', 'Video could not start (Error). Tried: stream']) assert.deepEqual(screenNote(report), { tone: 'error', text: report });
});

test('a playlist is live only while its published copy is the latest edit', () => {
  assert.equal(playlistState({ updatedAt: 'a' }), 'draft');
  assert.equal(playlistState({ updatedAt: 'a', publishedAt: 'a' }), 'live');
  assert.equal(playlistState({ updatedAt: 'b', publishedAt: 'a' }), 'changes');
});

test('an offline screen is never shown as live, even with every file cached', () => {
  assert.equal(screenHealth(screen, undefined, NOW), 'waiting');
  assert.equal(screenHealth(screen, report({ lastSeen: seen(10) }), NOW), 'offline');
  assert.equal(screenHealth(screen, report({ version: 'v1' }), NOW), 'updating');
  assert.equal(screenHealth(screen, report({ cached: 0 }), NOW), 'updating');
  assert.equal(screenHealth(screen, report(), NOW), 'live');
  assert.equal(isSynced({ ...screen, manifest: undefined }, undefined), false);
});

test('last-seen times read naturally', () => {
  assert.deepEqual([0, 5, 130, 3000].map(m => timeAgo(seen(m), NOW)), ['just now', '5m ago', '2h ago', '2d ago']);
});

test('a new holiday starts on the restaurant’s date, not the UTC date', () => {
  const lateEvening = new Date('2026-12-01T20:00:00Z'); // already 2 December in Colombo
  assert.equal(todayIn('Asia/Colombo', lateEvening), '2026-12-02');
  assert.equal(todayIn('Europe/Rome', lateEvening), '2026-12-01');
  assert.match(todayIn('Not/AZone', lateEvening), /^\d{4}-\d{2}-\d{2}$/);
});

test('uploads are checked one file at a time', () => {
  const file = (name, type, size = 10) => ({ name, type, size });
  assert.equal(uploadProblem(file('a.jpg', 'image/jpeg')), undefined);
  assert.equal(uploadProblem(file('clip.MP4', '')), undefined);
  assert.equal(mimeOf(file('clip.webm', '')), 'video/webm');
  assert.match(uploadProblem(file('menu.pdf', 'application/pdf')), /supported/);
  assert.match(uploadProblem(file('empty.png', 'image/png', 0)), /empty/);
  assert.match(uploadProblem(file('big.mp4', 'video/mp4', MAX_FILE_BYTES + 1)), /100 MB/);
});

const state = () => ({
  media: [{ id: 'demo', demo: true }, { id: 'photo' }],
  playlists: [{ id: 'p', name: 'Lunch', items: [{ mediaId: 'demo' }], updatedAt: 'a' }],
  screens: [],
});

test('setup progress follows what the restaurant has really done', () => {
  const value = state(); value.media = [value.media[0]];
  assert.deepEqual(setupSteps(value, []).map(s => s.done), [false, false, false, false]);
  const done = { media: state().media, playlists: [{ id: 'p', items: [{ mediaId: 'photo' }], publishedAt: 'a', updatedAt: 'a' }], screens: [screen] };
  assert.deepEqual(setupSteps(done, []).map(s => s.done), [true, true, true, false]);
  assert.deepEqual(setupSteps(done, [report()]).map(s => s.done), [true, true, true, true]);
});

test('removal is explained up front when the server would refuse it', () => {
  const value = state();
  assert.match(mediaRemovalBlock(value, 'demo'), /Lunch/);
  assert.equal(mediaRemovalBlock(value, 'photo'), undefined);
  assert.equal(playlistRemovalBlock(value, 'p'), undefined);
  value.screens = [screen];
  assert.match(mediaRemovalBlock(value, 'photo'), /Counter/);
  assert.match(playlistRemovalBlock(value, 'p'), /Counter/);
});

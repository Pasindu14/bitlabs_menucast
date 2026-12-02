// What the dashboard says about playlists, screens, uploads and dates.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const output = (await build({
  stdin: { contents: "export * from './src/lib/status'; export { isBusinessOpen } from './player-src/schedule.js';", resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'ts' },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
})).outputFiles[0].text;
const { playlistState, screenHealth, isSynced, timeAgo, todayIn, uploadProblem, mimeOf, setupSteps, mediaRemovalBlock, playlistRemovalBlock, screenNote, businessStatus, isBusinessOpen, attention, screenState, stateCounts, lastPublished, isResting, MAX_FILE_BYTES } = await import(`data:text/javascript,${encodeURIComponent(output)}`);

const NOW = Date.parse('2026-12-01T10:00:00Z');
const seen = minutes => new Date(NOW - minutes * 60000).toISOString();
const screen = { id: 's', name: 'Counter', playlistId: 'p', manifest: { version: 'v2', items: [{ id: 'photo' }] } };
const report = (changes = {}) => ({ id: 's', lastSeen: seen(0), version: 'v2', cached: 1, total: 1, ...changes });

test('notes from a TV that is still playing are not shown as errors', () => {
  assert.equal(screenNote(undefined), undefined);
  assert.equal(screenNote(''), undefined);
  for (const report of ['Playing via media source. Tried: ', 'Playing via memory copy. Tried: cache: NotSupportedError code 4']) {
    assert.equal(screenNote(report).tone, 'ok');
    assert.match(screenNote(report).text, /video saved on the TV/);
  }
  assert.equal(screenNote('Playing via ONLINE stream (needs internet). Tried: cache: x').tone, 'warning');
  assert.equal(screenNote('Playing without sound because the browser blocked audio. Press a key or click for sound.').tone, 'warning');
  assert.deepEqual(screenNote('Cached file missing: menu'), { tone: 'error', text: 'A file saved on the TV is missing (menu). It downloads again by itself once there’s internet.' });
  assert.match(screenNote('Failed to fetch').text, /internet/);
  assert.match(screenNote('Video could not start (Error). Tried: stream').text, /won’t start/);
  assert.match(screenNote('Something new').text, /details/);
});

const hours = (open, close, enabled = true) => ({ enabled, open, close });
const week = (open, close) => Array.from({ length: 7 }, () => hours(open, close));
const rome = (changes = {}) => ({ enabled: true, timezone: 'Europe/Rome', days: week('07:00', '22:30'), exceptions: [], ...changes });
const at = iso => new Date(iso);

test('business status says what the TV will do, and agrees with the player on every minute of a week', () => {
  const normal = rome();
  assert.deepEqual(businessStatus(normal, at('2026-12-01T10:00:00Z')), { open: true, text: 'closes at 22:30' }); // 11:00 in Rome
  assert.deepEqual(businessStatus(normal, at('2026-12-01T21:45:00Z')), { open: false, text: 'reopens tomorrow at 07:00' }); // 22:45
  assert.deepEqual(businessStatus(normal, at('2026-12-01T03:00:00Z')), { open: false, text: 'reopens at 07:00' }); // 04:00
  assert.deepEqual(businessStatus({ enabled: false }, at('2026-12-01T03:00:00Z')), { open: true, text: 'Screens stay on all day' });
  assert.equal(businessStatus(rome({ days: week('08:00', '08:00') }), at('2026-12-01T03:00:00Z')).text, 'Open all day');
  const overnight = rome({ days: week('18:00', '02:00') });
  assert.deepEqual(businessStatus(overnight, at('2026-12-01T23:30:00Z')), { open: true, text: 'closes at 02:00' }); // 00:30 after midnight
  const closedTuesday = rome({ days: normal.days.map((d, i) => i === 3 ? hours('07:00', '22:30', false) : d) });
  assert.equal(businessStatus(closedTuesday, at('2026-12-01T21:45:00Z')).text, 'reopens Thursday at 07:00');
  const holiday = rome({ exceptions: [{ date: '2026-12-01', closed: true, open: '08:00', close: '22:00' }] });
  assert.deepEqual(businessStatus(holiday, at('2026-12-01T10:00:00Z')), { open: false, text: 'reopens tomorrow at 07:00' });
  assert.equal(businessStatus(rome({ days: week('07:00', '22:30').map(d => ({ ...d, enabled: false })) }), at('2026-12-01T10:00:00Z')).text, 'Closed');
  const schedules = [normal, overnight, holiday, closedTuesday, rome({ timezone: 'Asia/Colombo' }), rome({ days: week('08:00', '08:00') }), rome({ exceptions: [{ date: '2026-12-02', closed: false, open: '12:00', close: '14:00' }] })];
  for (const schedule of schedules) for (let minutes = 0; minutes < 7 * 1440; minutes += 7) {
    const when = new Date(Date.parse('2026-11-29T00:00:00Z') + minutes * 60000);
    assert.equal(businessStatus(schedule, when).open, isBusinessOpen(schedule, when), `${schedule.timezone} ${when.toISOString()}`);
  }
});

test('the overview lists what needs a person, most urgent first', () => {
  const item = { version: 'v1', items: [{}] };
  const state = { playlists: [{ id: 'p', name: 'Aperitivo', publishedAt: 'a', updatedAt: 'b', version: 1, items: [] }, { id: 'q', name: 'Colazione', publishedAt: 'a', updatedAt: 'a', version: 1, items: [] }],
    screens: [{ id: 'a', name: 'Bancone', playlistId: 'q', manifest: item }, { id: 'b', name: 'Vetrina', playlistId: 'p', manifest: item }, { id: 'c', name: 'Terrazza', playlistId: 'q', manifest: item }, { id: 'd', name: 'Sala', playlistId: 'q', manifest: item }],
    media: [], activity: [], schedule: rome(), settings: { name: 'x' } };
  const statuses = [{ id: 'a', lastSeen: seen(0), version: 'v1', cached: 1, total: 1, state: 'Playing', error: 'Playing via media source. Tried: ' },
    { id: 'b', lastSeen: seen(0), version: 'v1', cached: 1, total: 1, state: 'Playing', error: 'Cached file missing: menu' },
    { id: 'c', lastSeen: seen(40), version: 'v1', cached: 1, total: 1, state: 'Playing' }];
  const items = attention(state, statuses, NOW);
  assert.deepEqual(items.map(i => i.kind), ['problem', 'offline', 'waiting', 'publish']);
  assert.match(items[0].text, /file saved on the TV is missing \(menu\)/);
  assert.equal(items.at(-1).playlistId, 'p');
  assert.equal(items[1].minutes, 40);
  assert.ok(items.every(i => Number.isFinite(i.minutes)));
  assert.deepEqual(attention({ ...state, playlists: [], screens: [] }, [], NOW), []);
});

test('every screen badge names one of the six states, problems before resting', () => {
  const published = { publishedAt: seen(14), updatedAt: seen(14), id: 'p', name: 'Menu', items: [], version: 1 };
  const live = (changes = {}) => ({ id: 's', lastSeen: seen(0), version: 'v2', cached: 1, total: 1, state: 'Playing', ...changes });
  assert.equal(screenState(screen, undefined, NOW), 'unpaired');
  assert.equal(screenState(screen, live({ lastSeen: seen(30) }), NOW), 'offline');
  assert.equal(screenState(screen, live({ error: 'Cached file missing: menu' }), NOW), 'review');
  assert.equal(screenState(screen, live({ error: 'Playing via media source. Tried: ' }), NOW), 'live');
  assert.equal(screenState(screen, live({ state: 'Outside business hours' }), NOW), 'paused');
  assert.equal(screenState(screen, live({ cached: 0 }), NOW), 'updating');
  assert.equal(screenState(screen, live(), NOW), 'live');
  const counts = stateCounts({ screens: [screen, { ...screen, id: 't' }] }, [live()], NOW);
  assert.deepEqual(counts, { live: 1, updating: 0, offline: 0, review: 0, paused: 0, unpaired: 1 });
  assert.equal(isResting({ lastSeen: seen(30), state: 'Outside business hours' }, NOW), false);
  assert.equal(lastPublished([published], NOW), '14 min ago');
  assert.equal(lastPublished([{ ...published, publishedAt: undefined }], NOW), undefined);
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
  assert.deepEqual([0, 5, 130, 3000].map(m => timeAgo(seen(m), NOW)), ['just now', '5 min ago', '2 hours ago', '2 days ago']);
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
  assert.match(uploadProblem(file('menu.pdf', 'application/pdf')), /isn’t supported/);
  assert.match(uploadProblem(file('IMG_2041.HEIC', '')), /HEIC/);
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

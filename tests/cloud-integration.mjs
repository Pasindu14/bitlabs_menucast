// End-to-end check of cloud mode: auth cookie, direct upload, signed downloads, device RPCs and Realtime push.
// Run the app first, then:
//   MENUCAST_TEST_EMAIL=... MENUCAST_TEST_PASSWORD=... node --env-file=.env.local tests/cloud-integration.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const base = process.env.MENUCAST_URL || 'http://127.0.0.1:3000';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { MENUCAST_TEST_EMAIL: email, MENUCAST_TEST_PASSWORD: password } = process.env;
assert(url && key && email && password, 'Set the Supabase variables and MENUCAST_TEST_EMAIL / MENUCAST_TEST_PASSWORD.');

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data: { session }, error } = await supabase.auth.signInWithPassword({ email, password });
assert(session, `Sign-in failed: ${error?.message}`);
// Same cookie format @supabase/ssr reads: base64url JSON, split into 3180-character chunks.
const cookieName = `sb-${new URL(url).hostname.split('.')[0]}-auth-token`;
const encoded = 'base64-' + Buffer.from(JSON.stringify(session)).toString('base64url');
const cookie = encoded.match(/.{1,3180}/g).map((chunk, i, all) => `${all.length > 1 ? `${cookieName}.${i}` : cookieName}=${chunk}`).join('; ');
let restaurant = ''; // sent as the restaurant-selection cookie when set
const admin = async (path, init = {}) => {
  const response = await fetch(`${base}/api/admin/${path}`, { ...init, redirect: 'manual', headers: { Cookie: restaurant ? `${cookie}; menucast-restaurant=${restaurant}` : cookie, 'Content-Type': 'application/json', ...init.headers } });
  const text = await response.text(); let body; try { body = JSON.parse(text); } catch { body = text; }
  return { status: response.status, body, response };
};
const action = payload => admin('action', { method: 'POST', body: JSON.stringify(payload) });
const post = (path, payload) => admin(path, { method: 'POST', body: JSON.stringify(payload) });
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const sha = buffer => createHash('sha256').update(buffer).digest('hex');
const put = (signedUrl, data) => fetch(signedUrl, { method: 'PUT', headers: { apikey: key, 'Content-Type': 'image/png', 'x-upsert': 'false' }, body: data });

let screenId, playlistId, mediaId, secondId, firstId, pairedScreenId;
try {
  let r = await admin('state'); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.mode, 'cloud');
  console.log('ok  cloud workspace loads (migration works)');
  firstId = r.body.restaurantId; assert(firstId); assert.equal(r.body.restaurants.length, 1);

  // Multi-restaurant: a second restaurant is a separate workspace owned by the same account.
  r = await post('restaurants/create', { name: 'E2E second restaurant' }); assert.equal(r.status, 201, JSON.stringify(r.body)); secondId = r.body.id;
  assert.match(r.response.headers.get('set-cookie') || '', new RegExp('menucast-restaurant=' + secondId));
  restaurant = secondId; r = await admin('state');
  assert.equal(r.body.restaurantId, secondId); assert.equal(r.body.state.settings.name, 'E2E second restaurant'); assert.equal(r.body.restaurants.length, 2);
  restaurant = ''; r = await admin('state'); assert.equal(r.body.restaurantId, firstId); assert.notEqual(r.body.state.settings.name, 'E2E second restaurant');
  assert.equal((await post('restaurants/select', { id: '00000000-0000-4000-8000-000000000000' })).status, 404);
  console.log('ok  second restaurant created and scoped by the selection cookie');

  // Rejected content must not stay in storage.
  r = await post('upload/init', { size: 10, mime: 'image/png' }); assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await put(r.body.signedUrl, Buffer.from('not an image'))).status, 200);
  const fakeId = r.body.id;
  assert.equal((await post('upload/complete', { id: fakeId, name: 'fake.png' })).status, 400); console.log('ok  disguised file rejected');
  assert.equal((await post('upload/complete', { id: fakeId, name: 'fake.png' })).status, 404); console.log('ok  rejected object was removed');

  r = await post('upload/init', { size: png.length, mime: 'image/png' });
  assert.equal((await put(r.body.signedUrl, png)).status, 200);
  const done = await post('upload/complete', { id: r.body.id, name: 'e2e-test.png' });
  assert.equal(done.status, 201, JSON.stringify(done.body)); mediaId = done.body.id;
  assert.equal(done.body.sha256, sha(png)); assert.equal(done.body.size, png.length); assert.equal(done.body.mime, 'image/png');
  console.log('ok  direct upload stored, hashed and registered');

  r = await admin(`media/${mediaId}`); assert.equal(r.status, 302); assert.match(r.response.headers.get('location'), /\/object\/sign\//);
  assert.equal(sha(Buffer.from(await (await fetch(r.response.headers.get('location'))).arrayBuffer())), sha(png)); console.log('ok  admin preview redirects to a signed URL');

  r = await action({ type: 'savePlaylist', name: 'E2E', description: '', items: [{ mediaId, duration: 5 }] }); assert.equal(r.status, 200, JSON.stringify(r.body));
  playlistId = (await admin('state')).body.state.playlists.find(p => p.name === 'E2E').id;
  r = await action({ type: 'createScreen', name: 'E2E screen', location: '', playlistId, fit: 'contain', muted: true }); assert.equal(r.status, 200, JSON.stringify(r.body));
  const { token } = r.body; screenId = r.body.screenId;
  const device = (path, init = {}) => fetch(`${base}/api/device/${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers } });

  const manifest = await (await device('manifest')).json(); assert.equal(manifest.items[0].id, mediaId); console.log('ok  screen reads its manifest through the RPC');
  const located = await (await device(`media-url/${mediaId}`)).json(); assert.equal(located.direct, true);
  assert.equal(sha(Buffer.from(await (await fetch(located.url)).arrayBuffer())), sha(png)); console.log('ok  screen downloads straight from Storage with a signed URL');
  assert.equal((await device('media-url/demo-morning')).status, 403); console.log('ok  unassigned media refused');
  assert.equal((await fetch(`${base}/api/device/manifest`, { headers: { Authorization: `Bearer ${'0'.repeat(64)}` } })).status, 401); console.log('ok  wrong screen key refused');

  const config = await (await device('config')).json(); assert(config.realtime?.topic, 'realtime config missing');
  const topic = `realtime:${config.realtime.topic}`;
  const socket = new WebSocket(`${config.realtime.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${config.realtime.key}&vsn=1.0.0`);
  const joined = new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('Realtime join timed out')), 10000);
    socket.onmessage = e => { const m = JSON.parse(e.data); if (m.event === 'phx_reply' && m.topic === topic) m.payload.status === 'ok' ? resolve() : reject(new Error(JSON.stringify(m.payload))); };
  });
  socket.onopen = () => socket.send(JSON.stringify({ topic, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { enabled: false }, private: false } }, ref: '1', join_ref: '1' }));
  await joined;
  const pushed = new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('No push received')), 10000);
    socket.onmessage = e => { const m = JSON.parse(e.data); if (m.event === 'broadcast' && m.payload?.event === 'sync') { clearTimeout(t); resolve(); } };
  });
  r = await action({ type: 'publish', id: playlistId }); assert.equal(r.status, 200); await pushed; socket.close();
  console.log('ok  publishing pushes a live sync message to the screen');

  r = await device('heartbeat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: manifest.version, state: 'Playing', cached: 1, total: 1, persistent: true }) }); assert.equal(r.status, 200);
  assert((await admin('state')).body.statuses.some(s => s.id === screenId)); console.log('ok  heartbeat appears in the dashboard');

  // Per-screen layout override and instant push.
  const screenFields = { type: 'updateScreen', id: screenId, name: 'E2E screen', location: '', playlistId, fit: 'contain', muted: true };
  const carouselLayout = { type: 'carousel', split: 65, carousel: 'scroll', speed: 'slow' };
  assert.equal((await action({ ...screenFields, layout: { ...carouselLayout, type: 'video-top' } })).status, 400); // playlist has no video
  assert.equal((await action({ ...screenFields, layout: carouselLayout })).status, 200);
  let live = await (await device('manifest')).json(); assert.equal(live.layout.type, 'carousel'); assert.equal(live.immediate, true);
  assert.equal((await action({ ...screenFields, layout: null })).status, 200);
  live = await (await device('manifest')).json(); assert.equal(live.layout.type, 'fullscreen');
  assert.equal((await action({ type: 'pushScreen', id: screenId })).status, 200);
  const afterPush = await (await device('manifest')).json(); assert.equal(afterPush.immediate, true); assert.notEqual(afterPush.version, live.version);
  console.log('ok  per-screen layout override and push-now work');

  // Pairing code: the TV asks for a code, the admin enters it, the TV receives a working screen key once.
  const start = await (await fetch(`${base}/api/device/pair/start`, { method: 'POST' })).json(); assert.match(start.code, /^[A-Z0-9]{6}$/);
  const poll = secret => fetch(`${base}/api/device/pair/poll`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: start.code, secret }) }).then(x => x.json());
  assert.equal((await poll(start.secret)).status, 'pending');
  const fields = { name: 'Paired TV', location: '', playlistId, fit: 'contain', muted: true };
  assert.equal((await post('pair', { ...fields, code: 'QQQQQQ' })).status, 404);
  r = await post('pair', { ...fields, code: `${start.code.slice(0, 3)}-${start.code.slice(3).toLowerCase()}` }); assert.equal(r.status, 201, JSON.stringify(r.body)); pairedScreenId = r.body.screenId;
  assert.equal((await poll('f'.repeat(64))).status, 'expired');
  const paired = await poll(start.secret); assert.equal(paired.status, 'paired'); assert.match(paired.token, /^[a-f0-9]{64}$/);
  assert.equal((await fetch(`${base}/api/device/manifest`, { headers: { Authorization: `Bearer ${paired.token}` } })).status, 200);
  console.log('ok  pairing code connects a TV and delivers its key');

  // Nothing from restaurant one may appear in restaurant two.
  restaurant = secondId; r = await admin('state'); const other = r.body.state;
  assert(!other.media.some(m => m.id === mediaId) && !other.screens.some(x => x.id === screenId) && !other.playlists.some(p => p.id === playlistId) && !r.body.statuses.some(x => x.id === screenId));
  console.log('ok  restaurant two shows nothing from restaurant one');
  restaurant = '';
} finally {
  restaurant = '';
  if (screenId) await action({ type: 'deleteScreen', id: screenId });
  if (pairedScreenId) await action({ type: 'deleteScreen', id: pairedScreenId });
  if (playlistId) await action({ type: 'deletePlaylist', id: playlistId });
  if (mediaId) await action({ type: 'deleteMedia', id: mediaId });
}
if (secondId) {
  assert.equal((await post('restaurants/delete', { id: secondId })).status, 200);
  assert.equal((await admin('state')).body.restaurants.length, 1);
  assert.equal((await post('restaurants/delete', { id: firstId })).status, 400);
  console.log('ok  a restaurant can be removed, but never the last one');
}
console.log('All cloud checks passed.');

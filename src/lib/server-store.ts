import 'server-only';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createClient as createPublicClient } from '@supabase/supabase-js';
import { createClient } from '@/utils/supabase/server';
import { localAllowed } from './local-access';
import { ONLINE_WINDOW_MS, defaultLayout, needsVideo, defaultSchedule, RESTAURANT_HEADER, RESTAURANT_PARAM, type AppState, type ScreenStatus, type Manifest, type RestaurantSummary } from './types';

export const dataRoot = path.join(process.cwd(), '.menucast');
export const hash = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');
export async function demoFile(storagePath: string) {
  if (!['demo/morning.svg', 'demo/matcha.svg', 'demo/kitchen.svg'].includes(storagePath)) throw new AppError('Unknown sample file.', 404);
  return readFile(path.join(process.cwd(), 'public', storagePath));
}
export class AppError extends Error { constructor(message: string, public status = 400) { super(message); } }
type Context = { mode: 'local' | 'cloud'; userId: string; client: SupabaseClient; email?: string; workspaceId?: string; pinned?: boolean };
export const RESTAURANT_COOKIE = 'menucast-restaurant';
const idPattern = /^[a-f0-9-]{36}$/;
function selectedRestaurant(request: Request) {
  const value = request.headers.get('cookie')?.split(/;\s*/).find(part => part.startsWith(`${RESTAURANT_COOKIE}=`))?.slice(RESTAURANT_COOKIE.length + 1);
  return value && idPattern.test(value) ? value : undefined;
}
export function withRestaurantCookie(response: Response, request: Request, id: string) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  response.headers.append('Set-Cookie', `${RESTAURANT_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure}`);
  return response;
}
export async function context(request: Request): Promise<Context> {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  // A tab names its restaurant on each request; the cookie only decides where a new tab starts.
  const named = request.headers.get(RESTAURANT_HEADER) || new URL(request.url).searchParams.get(RESTAURANT_PARAM);
  const pinned = !!named; const workspaceId = named || selectedRestaurant(request);
  if (user) return { mode: 'cloud', userId: user.id, client, email: user.email, workspaceId, pinned };
  if (localAllowed(request)) return { mode: 'local', userId: 'local', client, workspaceId, pinned };
  throw new AppError('Sign in to manage your MenuCast workspace.', 401);
}
export async function seed(name = 'My restaurant'): Promise<AppState> {
  const now = new Date().toISOString();
  const media = await Promise.all(['morning', 'matcha', 'kitchen'].map(async (file, index) => {
    const buffer = await readFile(path.join(process.cwd(), 'public', 'demo', `${file}.svg`));
    return { id: `demo-${file}`, name: ['The breakfast edit', 'A little matcha moment', 'Fresh from the kitchen'][index], type: 'image' as const, mime: 'image/svg+xml', size: buffer.length, sha256: hash(buffer), storagePath: `demo/${file}.svg`, createdAt: now, demo: true };
  }));
  return { media, playlists: [{ id: 'playlist-house', name: 'The daily menu', description: 'A little inspiration for your first screen.', items: media.map(m => ({ mediaId: m.id, duration: 12 })), updatedAt: now, version: 0 }], screens: [], schedule: structuredClone(defaultSchedule), settings: { name }, activity: [{ id: randomUUID(), text: 'Your workspace is ready. Make it yours.', at: now }] };
}

// Local demo storage: .menucast/state.json is the first restaurant ("default"); others are state-<uuid>.json.
const localFile = (id: string) => path.join(dataRoot, id === 'default' ? 'state.json' : `state-${id}.json`);
async function localIds() {
  const names = await readdir(dataRoot).catch(() => [] as string[]);
  const ids = names.flatMap(name => name === 'state.json' ? ['default'] : /^state-[a-f0-9-]{36}\.json$/.test(name) ? [name.slice(6, 42)] : []);
  return ids.length ? ids : ['default'];
}
// Never fall back to another restaurant when the request named one: that would save into the wrong place.
const restaurantGone = () => new AppError('That restaurant no longer exists. Nothing was saved.', 410);
async function localResolve(ctx: Context) {
  const ids = await localIds();
  if (ctx.pinned && !ids.includes(ctx.workspaceId!)) throw restaurantGone();
  ctx.workspaceId = ctx.workspaceId && ids.includes(ctx.workspaceId) ? ctx.workspaceId : ids.includes('default') ? 'default' : ids[0];
  return ctx.workspaceId;
}
async function readLocal(id: string) {
  try { return JSON.parse(await readFile(localFile(id), 'utf8')) as AppState; }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || id !== 'default') throw error; const state = await seed(); await saveLocal(id, state); return state; }
}
async function saveLocal(id: string, state: AppState) {
  await mkdir(dataRoot, { recursive: true });
  const temp = path.join(dataRoot, `state-${randomUUID()}.tmp`);
  await writeFile(temp, JSON.stringify(state));
  await rename(temp, localFile(id));
}
let queue = Promise.resolve();
export async function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const previous = queue;
  let release!: () => void;
  queue = new Promise<void>(resolve => { release = resolve; });
  await previous;
  try { return await fn(); } finally { release(); }
}
export function dbError(message: string): never { throw new AppError(`Supabase setup needed: ${message}. Run the SQL files in supabase/migrations, in number order, in your project's SQL editor.`, 503); }
type Row = { id: string; data: AppState; revision: number };
async function cloudRow(ctx: Context): Promise<Row> {
  if (ctx.pinned && !idPattern.test(ctx.workspaceId!)) throw restaurantGone();
  if (ctx.workspaceId) {
    const { data, error } = await ctx.client.from('menucast_workspaces').select('id,data,revision').eq('id', ctx.workspaceId).maybeSingle();
    if (error) dbError(error.message);
    if (data) return data as Row;
    if (ctx.pinned) throw restaurantGone();
  }
  // No (or a stale) selection: use the first restaurant, creating one on first sign-in.
  const ensured = await ctx.client.rpc('menucast_ensure_workspace', { p_data: await seed() });
  if (ensured.error) dbError(ensured.error.message);
  ctx.workspaceId = ensured.data as string;
  const result = await ctx.client.from('menucast_workspaces').select('id,data,revision').eq('id', ctx.workspaceId).single();
  if (result.error) dbError(result.error.message);
  return result.data as Row;
}
export async function readState(ctx: Context) {
  if (ctx.mode === 'cloud') return (await cloudRow(ctx)).data;
  return exclusive(async () => readLocal(await localResolve(ctx)));
}
export async function mutate<T>(ctx: Context, fn: (state: AppState) => T): Promise<T> {
  if (ctx.mode === 'local') return exclusive(async () => { const id = await localResolve(ctx); const state = await readLocal(id); const value = fn(state); await saveLocal(id, state); return value; });
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await cloudRow(ctx); const value = fn(row.data);
    const { data, error } = await ctx.client.from('menucast_workspaces').update({ data: row.data, revision: row.revision + 1 }).eq('id', row.id).eq('revision', row.revision).select('revision');
    if (error) dbError(error.message);
    if (data?.length) return value;
  }
  throw new AppError('Another update is in progress. Please retry.', 409);
}

export async function listRestaurants(ctx: Context): Promise<RestaurantSummary[]> {
  if (ctx.mode === 'cloud') {
    const { data, error } = await ctx.client.rpc('menucast_list_restaurants');
    if (error) dbError(error.message);
    return (data || []).map((r: Record<string, unknown>) => ({ id: r.id as string, name: (r.name as string) || 'Untitled restaurant', screens: r.screens as number, media: r.media as number, playlists: r.playlists as number, online: r.online as number, createdAt: r.created_at as string }));
  }
  return exclusive(async () => {
    const statuses = await localStatuses();
    return Promise.all((await localIds()).map(async id => {
      const state = await readLocal(id);
      return { id, name: state.settings.name || 'Untitled restaurant', screens: state.screens.length, media: state.media.length, playlists: state.playlists.length, online: state.screens.filter(s => { const seen = statuses.find(t => t.id === s.id)?.lastSeen; return !!seen && Date.now() - new Date(seen).getTime() < ONLINE_WINDOW_MS; }).length, createdAt: state.activity.at(-1)?.at || new Date(0).toISOString() };
    }));
  });
}
export async function createRestaurant(ctx: Context, name: string) {
  const state = await seed(name);
  if (ctx.mode === 'cloud') {
    const { data, error } = await ctx.client.from('menucast_workspaces').insert({ owner_id: ctx.userId, data: state, revision: 0 }).select('id').single();
    if (error) dbError(error.message);
    return data.id as string;
  }
  const id = randomUUID(); await exclusive(() => saveLocal(id, state)); return id;
}
export async function deleteRestaurant(ctx: Context, id: string) {
  if (!idPattern.test(id) && id !== 'default') throw new AppError('Restaurant not found.', 404);
  const all = await listRestaurants(ctx);
  if (!all.some(r => r.id === id)) throw new AppError('Restaurant not found.', 404);
  if (all.length < 2) throw new AppError('You need at least one restaurant. Add another before removing this one.');
  const state = ctx.mode === 'cloud'
    ? (await ctx.client.from('menucast_workspaces').select('data').eq('id', id).single()).data?.data as AppState
    : await exclusive(() => readLocal(id));
  const files = state.media.filter(m => !m.demo);
  const screenIds = state.screens.map(s => s.id);
  if (ctx.mode === 'cloud') {
    const { error } = await ctx.client.from('menucast_workspaces').delete().eq('id', id);
    if (error) throw new AppError(error.message);
    if (files.length) await ctx.client.storage.from(BUCKET).remove(files.map(m => m.storagePath));
    await removeStatuses(ctx, screenIds);
  } else {
    await exclusive(async () => {
      await unlink(localFile(id));
      for (const media of files) if (/^[a-f0-9-]{36}$/.test(media.id)) await unlink(path.join(dataRoot, 'media', media.id)).catch(() => {});
    });
    await removeStatuses(ctx, screenIds);
  }
  return all.filter(r => r.id !== id)[0].id;
}

export function activity(state: AppState, text: string) { state.activity = [{ id: randomUUID(), text, at: new Date().toISOString() }, ...state.activity].slice(0, 30); }
/** `immediate` makes the TV switch right away instead of waiting for the current item to finish. */
export function publishScreen(state: AppState, id: string, immediate = false) {
  const screen = state.screens.find(s => s.id === id)!;
  const playlist = state.playlists.find(p => p.id === screen.playlistId);
  if (!playlist?.items.length) throw new AppError('Add at least one item to this playlist before publishing.');
  const layout = screen.layout || playlist.layout || defaultLayout;
  const kinds = playlist.items.map(item => state.media.find(m => m.id === item.mediaId)?.type);
  if (needsVideo(layout.type) && !(kinds.includes('video') && kinds.includes('image'))) throw new AppError('This layout needs at least one video and one image. Change the layout or add the missing media.');
  if (layout.type === 'dual-video') {
    const side = playlist.items.filter((item, index) => item.zone === 'side' && kinds[index] === 'video').length;
    if (!side || side === playlist.items.length) throw new AppError('This layout needs a video on the right side and something for the left. Edit the playlist and choose each video’s side.');
  }
  if (layout.type === 'only-video' && !kinds.includes('video')) throw new AppError('The video only layout needs at least one video.');
  if (layout.type === 'only-image' && !kinds.includes('image')) throw new AppError('The image only layout needs at least one image.');
  if (layout.type === 'carousel' && !kinds.includes('image')) throw new AppError('The image carousel layout needs at least one image.');
  screen.manifest = { version: randomUUID(), screenId: screen.id, screenName: screen.name, playlistName: playlist.name, layout: structuredClone(layout), immediate, items: playlist.items.map(item => { const media = state.media.find(m => m.id === item.mediaId); if (!media) throw new AppError('Playlist contains missing media.'); return { ...media, duration: item.duration, ...(item.zone ? { zone: item.zone } : {}) }; }), schedule: structuredClone(state.schedule), fit: screen.fit, muted: screen.muted, orientation: screen.orientation };
}
export function deviceClient(token: string) { return createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { global: { headers: { 'x-menucast-device-token': token } }, auth: { persistSession: false, autoRefreshToken: false } }); }
export function deviceToken(request: Request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
  if (!/^[a-f0-9]{64}$/.test(token)) throw new AppError('Invalid screen key.', 401);
  return token;
}
async function localScreen(token: string) {
  const digest = hash(token);
  return exclusive(async () => { for (const id of await localIds()) { const found = (await readLocal(id)).screens.find(s => s.tokenHash === digest); if (found) return found; } });
}
// 401 means "this key is dead" to the TV, so an outage must never look like one.
function deviceUnavailable(message: string): never {
  console.error('MenuCast device request failed', message);
  throw new AppError('The server cannot be reached right now. The screen will retry.', 503);
}
export async function deviceManifest(request: Request): Promise<{ manifest: Manifest; mode: 'local' | 'cloud'; token: string }> {
  const token = deviceToken(request);
  if (localAllowed(request)) {
    const screen = await localScreen(token);
    if (screen) { if (!screen.manifest) throw new AppError('No playlist published to this screen yet.', 404); return { manifest: screen.manifest, mode: 'local', token }; }
  }
  const { data, error } = await deviceClient(token).rpc('menucast_device_manifest');
  if (error) deviceUnavailable(error.message);
  if (!data) throw new AppError('Screen key is invalid or no playlist is published.', 401);
  return { manifest: data as Manifest, mode: 'cloud', token };
}
async function localStatuses(): Promise<ScreenStatus[]> {
  try { return JSON.parse(await readFile(path.join(dataRoot, 'status.json'), 'utf8')); } catch { return []; }
}
/** Status rows belong to the owner account; only the selected restaurant's screens are returned. */
export async function getStatuses(ctx: Context, screenIds: string[]): Promise<ScreenStatus[]> {
  if (ctx.mode === 'cloud') { const { data, error } = await ctx.client.from('menucast_screen_status').select('status').eq('owner_id', ctx.userId); if (error) dbError(error.message); return (data || []).map(s => s.status).filter((s: ScreenStatus) => screenIds.includes(s.id)); }
  return (await localStatuses()).filter(s => screenIds.includes(s.id));
}
async function writeStatuses(statuses: ScreenStatus[]) { await mkdir(dataRoot, { recursive: true }); await writeFile(path.join(dataRoot, 'status.json'), JSON.stringify(statuses)); }
export async function saveStatus(request: Request, status: Omit<ScreenStatus, 'id' | 'lastSeen'>) {
  const token = deviceToken(request);
  const lastSeen = new Date().toISOString();
  if (localAllowed(request)) {
    const screen = await localScreen(token);
    if (screen) { await exclusive(async () => writeStatuses([...(await localStatuses()).filter(s => s.id !== screen.id), { ...status, id: screen.id, lastSeen }])); return; }
  }
  // The database function checks the key and fills in the screen id, so no manifest lookup is needed first.
  const { error } = await deviceClient(token).rpc('menucast_device_heartbeat', { p_status: { ...status, lastSeen } });
  if (error?.message.includes('Invalid screen key')) throw new AppError('Screen key is invalid.', 401);
  if (error) deviceUnavailable(error.message);
}
/** Best effort: a leftover status row is harmless, so a failure never blocks a removal. */
export async function removeStatuses(ctx: Context, screenIds: string[]) {
  if (!screenIds.length) return;
  if (ctx.mode === 'cloud') {
    const { error } = await ctx.client.from('menucast_screen_status').delete().eq('owner_id', ctx.userId).in('screen_id', screenIds);
    if (error) console.error('Screen status cleanup failed', error.message);
  } else await exclusive(async () => writeStatuses((await localStatuses()).filter(s => !screenIds.includes(s.id))));
}

export const BUCKET = 'menucast-media';
export const MAX_UPLOAD = 100 * 1024 * 1024;
export const realtimeTopic = (tokenHash: string) => `menucast:${tokenHash}`;
/** Best-effort push so screens sync immediately. Screens still poll, so failures are harmless. */
export async function notifyScreens(tokenHashes: string[]) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !tokenHashes.length) return;
  await fetch(`${url}/realtime/v1/api/broadcast`, { method: 'POST', headers: { apikey: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: tokenHashes.map(h => ({ topic: realtimeTopic(h), event: 'sync', payload: {}, private: false })) }), signal: AbortSignal.timeout(5000) }).catch(() => {});
}
export function detectMime(head: Uint8Array) {
  const ascii = (a: number, b: number) => String.fromCharCode(...head.subarray(a, b));
  if (head[0] === 255 && head[1] === 216 && head[2] === 255) return 'image/jpeg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => head[i] === v)) return 'image/png';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (ascii(4, 8) === 'ftyp') return 'video/mp4';
  if (head[0] === 26 && head[1] === 69 && head[2] === 223 && head[3] === 163) return 'video/webm';
  return '';
}

// ---- TV pairing codes -------------------------------------------------------------------------
// The TV shows a short code and holds a secret only it knows. A signed-in admin claims the code with a new
// screen key; the TV's next poll receives that key exactly once.
const PAIR_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PAIR_TTL_MS = 15 * 60 * 1000;
export const normalizeCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '');
type LocalPairing = { code: string; secretHash: string; token?: string; expiresAt: number };
const pairFile = () => path.join(dataRoot, 'pairings.json');
async function readPairings(): Promise<LocalPairing[]> {
  try { return (JSON.parse(await readFile(pairFile(), 'utf8')) as LocalPairing[]).filter(p => p.expiresAt > Date.now()); } catch { return []; }
}
async function writePairings(rows: LocalPairing[]) { await mkdir(dataRoot, { recursive: true }); await writeFile(pairFile(), JSON.stringify(rows)); }
const cloudConfigured = () => !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const anonClient = () => createPublicClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });

export async function pairStart(request: Request) {
  const code = Array.from({ length: 6 }, () => PAIR_ALPHABET[randomInt(PAIR_ALPHABET.length)]).join('');
  const secret = randomBytes(32).toString('hex'), secretHash = hash(secret);
  const local = localAllowed(request);
  if (local) await exclusive(async () => writePairings([...(await readPairings()), { code, secretHash, expiresAt: Date.now() + PAIR_TTL_MS }]));
  if (cloudConfigured()) {
    const { error } = await anonClient().rpc('menucast_pair_start', { p_code: code, p_secret_hash: secretHash });
    if (error && !local) throw new AppError(error.message.includes('Too many') ? error.message : 'Pairing is unavailable right now. Try again shortly.', 503);
  } else if (!local) throw new AppError('Pairing is not configured.', 503);
  return { code, secret, expiresIn: PAIR_TTL_MS / 1000 };
}
export async function pairPoll(request: Request, rawCode: string, secret: string): Promise<{ status: 'pending' | 'expired' } | { status: 'paired'; token: string }> {
  const code = normalizeCode(rawCode), secretHash = hash(secret);
  let pending = false;
  if (localAllowed(request)) {
    const found = await exclusive(async () => {
      const rows = await readPairings(); const row = rows.find(p => p.code === code && p.secretHash === secretHash);
      if (row?.token) { await writePairings(rows.filter(p => p !== row)); return { token: row.token }; }
      return row ? { pending: true } : null;
    });
    if (found && 'token' in found && found.token) return { status: 'paired', token: found.token };
    pending = !!found;
  }
  if (cloudConfigured()) {
    const { data } = await anonClient().rpc('menucast_pair_poll', { p_code: code, p_secret_hash: secretHash });
    if (data?.status === 'paired') return { status: 'paired', token: data.token };
    pending = pending || data?.status === 'pending';
  }
  return { status: pending ? 'pending' : 'expired' };
}
export async function pairCheck(ctx: Context, rawCode: string) {
  const code = normalizeCode(rawCode);
  const ok = ctx.mode === 'cloud'
    ? (await ctx.client.rpc('menucast_pair_check', { p_code: code })).data === true
    : await exclusive(async () => (await readPairings()).some(p => p.code === code && !p.token));
  if (!ok) throw new AppError('That code was not found or has expired. Check the code shown on the TV.', 404);
}
export async function pairClaim(ctx: Context, rawCode: string, token: string) {
  const code = normalizeCode(rawCode);
  if (ctx.mode === 'cloud') { const { error } = await ctx.client.rpc('menucast_pair_claim', { p_code: code, p_token: token }); if (error) throw new AppError(error.message, 404); return; }
  await exclusive(async () => {
    const rows = await readPairings(); const row = rows.find(p => p.code === code && !p.token);
    if (!row) throw new AppError('That code was not found or has expired. Check the code shown on the TV.', 404);
    row.token = token; row.expiresAt = Date.now() + 10 * 60 * 1000; await writePairings(rows);
  });
}

/** Rules that turn raw workspace data into what the dashboard says. Pure functions, so they are testable. */
import { ONLINE_WINDOW_MS, type AppState, type Playlist, type Screen, type ScreenStatus } from './types';

export const isOnline = (lastSeen?: string, now = Date.now()) => !!lastSeen && now - new Date(lastSeen).getTime() < ONLINE_WINDOW_MS;

export function timeAgo(at: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((now - new Date(at).getTime()) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d ago`;
  return new Date(at).toLocaleDateString();
}

export const plural = (count: number, word: string, many = `${word}s`) => `${count} ${count === 1 ? word : many}`;

/** `changes` means it was published once and edited since. */
export type PlaylistState = 'draft' | 'changes' | 'live';
export function playlistState(playlist: Playlist): PlaylistState {
  if (!playlist.publishedAt) return 'draft';
  return playlist.publishedAt === playlist.updatedAt ? 'live' : 'changes';
}

/** True once the screen reports that it holds every file of its current manifest. */
export function isSynced(screen: Screen, status?: ScreenStatus) {
  return !!status && !!screen.manifest && status.version === screen.manifest.version && status.total > 0 && status.cached === status.total;
}

/** `ok` is information, `warning` works but needs a look, `error` is a real problem. */
export type ScreenNote = { tone: 'ok' | 'warning' | 'error'; text: string };
// The TV reports technical notes in the same field as its errors. These are the ones where the menu is still playing.
const PLAYING_NOTES: [RegExp, ScreenNote][] = [
  [/^Playing via (media source|memory copy)/, { tone: 'ok', text: 'Playing the downloaded video. It keeps playing without internet.' }],
  [/^Playing via ONLINE stream/, { tone: 'warning', text: 'Streaming the video from the internet. It stops if the connection drops.' }],
  [/^Playing without sound/, { tone: 'warning', text: 'Playing without sound: the TV browser blocked audio.' }],
];
export function screenNote(report?: string): ScreenNote | undefined {
  if (!report) return;
  return PLAYING_NOTES.find(([pattern]) => pattern.test(report))?.[1] || { tone: 'error', text: report };
}

/** `waiting`: never reported. `updating`: online but not yet showing the newest content. */
export type ScreenHealth = 'waiting' | 'offline' | 'updating' | 'live';
export function screenHealth(screen: Screen, status?: ScreenStatus, now = Date.now()): ScreenHealth {
  if (!status) return 'waiting';
  if (!isOnline(status.lastSeen, now)) return 'offline';
  return isSynced(screen, status) ? 'live' : 'updating';
}

/** Why the server would refuse to remove this, or undefined when removal is allowed. */
export function mediaRemovalBlock(state: AppState, mediaId: string) {
  const playlists = state.playlists.filter(p => p.items.some(item => item.mediaId === mediaId));
  if (playlists.length) return `It is used in ${playlists.map(p => `“${p.name}”`).join(', ')}. Remove it there and publish, then try again.`;
  const screens = state.screens.filter(s => s.manifest?.items.some(item => item.id === mediaId));
  if (screens.length) return `${screens.map(s => `“${s.name}”`).join(', ')} still ${screens.length === 1 ? 'plays' : 'play'} it. Publish your playlist changes, then try again.`;
}

export function playlistRemovalBlock(state: AppState, playlistId: string) {
  const screens = state.screens.filter(s => s.playlistId === playlistId);
  if (screens.length) return `${screens.map(s => `“${s.name}”`).join(', ')} ${screens.length === 1 ? 'uses' : 'use'} this playlist. Give ${screens.length === 1 ? 'it' : 'them'} a different playlist first.`;
}

/** Today as YYYY-MM-DD where the restaurant is, which is how holiday closures are matched on the TV. */
export function todayIn(timezone: string, now = new Date()) {
  let parts: Intl.DateTimeFormatPart[];
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit' };
  try { parts = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: timezone }).formatToParts(now); }
  catch { parts = new Intl.DateTimeFormat('en-GB', options).formatToParts(now); }
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export type SetupStep = { id: 'upload' | 'playlist' | 'publish' | 'connect'; title: string; text: string; done: boolean };
export function setupSteps(state: AppState, statuses: ScreenStatus[]): SetupStep[] {
  const own = new Set(state.media.filter(m => !m.demo).map(m => m.id));
  return [
    { id: 'upload', title: 'Add your menu', text: 'Upload your own photos or videos.', done: own.size > 0 },
    { id: 'playlist', title: 'Build a playlist', text: 'Choose what plays, and in which order.', done: state.playlists.some(p => p.items.some(item => own.has(item.mediaId))) },
    { id: 'publish', title: 'Publish it', text: 'Publishing sends your playlist to screens.', done: state.playlists.some(p => !!p.publishedAt) },
    { id: 'connect', title: 'Connect a TV', text: 'Type the code your TV shows.', done: state.screens.some(s => statuses.some(t => t.id === s.id)) },
  ];
}

export const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm' };
const SUPPORTED = new Set(Object.values(MIME_BY_EXTENSION));
/** Some browsers leave `type` empty for videos, so fall back to the extension. */
export const mimeOf = (file: { name: string; type: string }) => file.type || MIME_BY_EXTENSION[file.name.split('.').pop()?.toLowerCase() || ''] || '';
/** The reason a file cannot be uploaded, or undefined when it can. */
export function uploadProblem(file: { name: string; type: string; size: number }) {
  if (!SUPPORTED.has(mimeOf(file))) return 'Not a supported type (JPG, PNG, WebP, MP4, WebM).';
  if (!file.size) return 'The file is empty.';
  if (file.size > MAX_FILE_BYTES) return 'Larger than 100 MB.';
}

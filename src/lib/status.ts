/** Rules that turn raw workspace data into what the console says. Pure functions, so they are testable. */
import { t } from '@/i18n';
import { ONLINE_WINDOW_MS, type AppState, type Playlist, type Schedule, type Screen, type ScreenStatus } from './types';

export const isOnline = (lastSeen?: string, now = Date.now()) => !!lastSeen && now - new Date(lastSeen).getTime() < ONLINE_WINDOW_MS;

/** Whole minutes between `at` and `now`, never negative. */
export const minutesSince = (at: string | undefined, now = Date.now()) => { const minutes = at ? Math.floor((now - new Date(at).getTime()) / 60000) : 0; return Number.isFinite(minutes) ? Math.max(0, minutes) : 0; };

/** "5 min fa", "2 ore fa"; older than a week becomes a date. */
export function timeAgo(at: string, now = Date.now()) {
  const minutes = minutesSince(at, now);
  return minutes < 10080 ? t.common.agoLong(minutes) : t.common.shortDate(at);
}

export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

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
  [/^Playing via (media source|memory copy)/, { tone: 'ok', text: t.status.notes.downloaded }],
  [/^Playing via ONLINE stream/, { tone: 'warning', text: t.status.notes.streaming }],
  [/^Playing without sound/, { tone: 'warning', text: t.status.notes.muted }],
];
const PROBLEMS: [RegExp, (match: RegExpMatchArray) => string][] = [
  [/^Cached file missing: (.+)/, m => t.status.problems.missing(m[1])],
  [/Failed to fetch|NetworkError|timed out|aborted|Could not reach/i, () => t.status.problems.unreachable],
  [/^Video could not start/, () => t.status.problems.videoStart],
  [/^Stalled video skipped/, () => t.status.problems.stalled],
  [/Not enough local storage|QuotaExceeded/i, () => t.status.problems.storage],
  [/^Verification failed/, () => t.status.problems.verification],
  [/disconnected in the dashboard/i, () => t.status.problems.disconnected],
  [/No media has been published/, () => t.status.problems.nothing],
];
/** A TV problem in plain Italian; unknown reports get a generic sentence (the raw text is shown in the details). */
export function problemText(report: string) {
  for (const [pattern, say] of PROBLEMS) { const match = report.match(pattern); if (match) return say(match); }
  return t.status.problems.other;
}
export function screenNote(report?: string): ScreenNote | undefined {
  if (!report) return;
  return PLAYING_NOTES.find(([pattern]) => pattern.test(report))?.[1] || { tone: 'error', text: problemText(report) };
}

/** `waiting`: never reported. `updating`: online but not yet showing the newest content. */
export type ScreenHealth = 'waiting' | 'offline' | 'updating' | 'live';
export function screenHealth(screen: Screen, status?: ScreenStatus, now = Date.now()): ScreenHealth {
  if (!status) return 'waiting';
  if (!isOnline(status.lastSeen, now)) return 'offline';
  return isSynced(screen, status) ? 'live' : 'updating';
}

/** Screens go dark outside business hours; they still report in, saying so. */
export const isResting = (status: ScreenStatus | undefined, now: number) => !!status && isOnline(status.lastSeen, now) && status.state === 'Outside business hours';

// ---- One status map, used by every badge ------------------------------------------------------------------------

/** The six states a screen can be in, as the design names them. */
export type ScreenState = 'live' | 'updating' | 'offline' | 'review' | 'paused' | 'unpaired';
export type Tone = ScreenState;
/** Tailwind classes for the dot, the text and the tint of each state. Text on its tint passes WCAG AA. */
export const STATUS: Record<Tone, { dot: string; text: string; tint: string; bar: string }> = {
  live: { dot: 'bg-live', text: 'text-live-ink', tint: 'bg-live-tint', bar: 'bg-live' },
  updating: { dot: 'bg-updating', text: 'text-updating-ink', tint: 'bg-updating-tint', bar: 'bg-updating' },
  offline: { dot: 'bg-offline', text: 'text-offline-ink', tint: 'bg-offline-tint', bar: 'bg-offline' },
  review: { dot: 'bg-review', text: 'text-review-ink', tint: 'bg-review-tint', bar: 'bg-review' },
  paused: { dot: 'bg-paused', text: 'text-paused-ink', tint: 'bg-paused-tint', bar: 'bg-paused' },
  unpaired: { dot: 'bg-unpaired', text: 'text-unpaired-ink', tint: 'bg-unpaired-tint', bar: 'bg-unpaired' },
};
export const SCREEN_STATES: ScreenState[] = ['live', 'updating', 'offline', 'review', 'paused', 'unpaired'];

/** What the screen badge says: problems first, then dark-by-design, then the download state. */
export function screenState(screen: Screen, status?: ScreenStatus, now = Date.now()): ScreenState {
  const health = screenHealth(screen, status, now);
  if (health === 'waiting') return 'unpaired';
  if (health === 'offline') return 'offline';
  if (screenNote(status?.error)?.tone === 'error') return 'review';
  if (isResting(status, now)) return 'paused';
  return health;
}

export const playlistTone: Record<PlaylistState, Tone> = { draft: 'unpaired', changes: 'review', live: 'live' };

// ---- Library rules ----------------------------------------------------------------------------------------------

/** Why the server would refuse to remove this, or undefined when removal is allowed. */
export function mediaRemovalBlock(state: AppState, mediaId: string) {
  const playlists = state.playlists.filter(p => p.items.some(item => item.mediaId === mediaId));
  if (playlists.length) return t.status.removal.mediaInPlaylists(playlists.map(p => p.name));
  const screens = state.screens.filter(s => s.manifest?.items.some(item => item.id === mediaId));
  if (screens.length) return t.status.removal.mediaOnScreens(screens.map(s => s.name));
}

export function playlistRemovalBlock(state: AppState, playlistId: string) {
  const screens = state.screens.filter(s => s.playlistId === playlistId);
  if (screens.length) return t.status.removal.playlistOnScreens(screens.map(s => s.name));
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
  const step = (id: SetupStep['id'], done: boolean): SetupStep => ({ id, ...t.status.setup[id], done });
  return [
    step('upload', own.size > 0),
    step('playlist', state.playlists.some(p => p.items.some(item => own.has(item.mediaId)))),
    step('publish', state.playlists.some(p => !!p.publishedAt)),
    step('connect', state.screens.some(s => statuses.some(t => t.id === s.id))),
  ];
}

export const MAX_FILE_BYTES = 100 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', webm: 'video/webm' };
const SUPPORTED = new Set(Object.values(MIME_BY_EXTENSION));
/** Some browsers leave `type` empty for videos, so fall back to the extension. */
export const mimeOf = (file: { name: string; type: string }) => file.type || MIME_BY_EXTENSION[file.name.split('.').pop()?.toLowerCase() || ''] || '';
/** The reason a file cannot be uploaded, or undefined when it can. */
export function uploadProblem(file: { name: string; type: string; size: number }) {
  if (/\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type)) return t.status.upload.heic;
  if (!SUPPORTED.has(mimeOf(file))) return t.status.upload.type;
  if (!file.size) return t.status.upload.empty;
  if (file.size > MAX_FILE_BYTES) return t.status.upload.tooBig;
}

// ---- Business hours ---------------------------------------------------------------------------------------------

const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const shiftDate = (date: string, days: number) => { const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };

/**
 * Whether the restaurant is open now and when that changes. Follows the same rules as the player
 * (player-src/schedule.js): holiday closures win, hours may run past midnight, equal times mean all day.
 */
export function businessStatus(schedule: Schedule, now = new Date()): { open: boolean; text: string } {
  const words = t.status.business;
  if (!schedule.enabled) return { open: true, text: words.allDay };
  const options: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' };
  let parts: Intl.DateTimeFormatPart[];
  try { parts = new Intl.DateTimeFormat('en-GB', { ...options, timeZone: schedule.timezone }).formatToParts(now); }
  catch { parts = new Intl.DateTimeFormat('en-GB', options).formatToParts(now); }
  const part = (type: string) => parts.find(p => p.type === type)!.value;
  const date = `${part('year')}-${part('month')}-${part('day')}`;
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part('weekday'));
  const minute = Number(part('hour')) * 60 + Number(part('minute'));
  const hoursOn = (key: string, day: number) => {
    const exception = schedule.exceptions.find(e => e.date === key);
    return exception ? { enabled: !exception.closed, open: exception.open, close: exception.close } : schedule.days[day];
  };
  if (!schedule.exceptions.some(e => e.date === date && e.closed)) {
    const today = hoursOn(date, weekday);
    if (today?.enabled) {
      const open = toMinutes(today.open), close = toMinutes(today.close);
      if (open === close) return { open: true, text: words.openAllDay };
      if (open < close ? minute >= open && minute < close : minute >= open) return { open: true, text: words.openUntil(today.close) };
    }
  }
  const yesterday = hoursOn(shiftDate(date, -1), (weekday + 6) % 7);
  if (yesterday?.enabled && toMinutes(yesterday.open) > toMinutes(yesterday.close) && minute < toMinutes(yesterday.close)) return { open: true, text: words.openUntil(yesterday.close) };
  for (let ahead = 0; ahead <= 7; ahead++) {
    const key = shiftDate(date, ahead), hours = hoursOn(key, (weekday + ahead) % 7);
    if (!hours?.enabled || (schedule.exceptions.some(e => e.date === key && e.closed))) continue;
    if (ahead === 0 && toMinutes(hours.open) <= minute) continue;
    return { open: false, text: ahead === 0 ? words.closedUntil(hours.open) : ahead === 1 ? words.closedUntilTomorrow(hours.open) : words.closedUntilDay(t.common.weekdays[(weekday + ahead) % 7], hours.open) };
  }
  return { open: false, text: words.closed };
}

/** When something was last published, in words; undefined if nothing ever was. */
export function lastPublished(playlists: Playlist[], now = Date.now()) {
  const latest = playlists.map(p => p.publishedAt).filter((at): at is string => !!at).sort().at(-1);
  return latest ? timeAgo(latest, now) : undefined;
}

// ---- What needs a person ----------------------------------------------------------------------------------------

export type Attention = { id: string; kind: 'publish' | 'offline' | 'waiting' | 'problem'; title: string; text: string; minutes: number; screenId?: string; playlistId?: string };
/** What the person has to act on, most urgent first: problems, dark screens, never-paired TVs, unpublished edits. */
export function attention(state: AppState, statuses: ScreenStatus[], now = Date.now()): Attention[] {
  const items: Attention[] = [];
  const words = t.status.attention;
  for (const screen of state.screens) {
    const status = statuses.find(s => s.id === screen.id);
    const health = screenHealth(screen, status, now);
    if (health === 'offline') items.push({ id: `offline-${screen.id}`, kind: 'offline', screenId: screen.id, title: words.offline(screen.name), text: words.offlineText, minutes: minutesSince(status!.lastSeen, now) });
    else if (health === 'waiting') items.push({ id: `waiting-${screen.id}`, kind: 'waiting', screenId: screen.id, title: words.waiting(screen.name), text: words.waitingText, minutes: minutesSince(screen.createdAt, now) });
    else if (screenNote(status?.error)?.tone === 'error') items.push({ id: `problem-${screen.id}`, kind: 'problem', screenId: screen.id, title: words.problem(screen.name), text: problemText(status!.error!), minutes: minutesSince(status!.lastSeen, now) });
  }
  for (const playlist of state.playlists) {
    if (playlistState(playlist) !== 'changes') continue;
    const users = state.screens.filter(s => s.playlistId === playlist.id).length;
    items.push({ id: `publish-${playlist.id}`, kind: 'publish', playlistId: playlist.id, title: words.publish(playlist.name), text: words.publishText(users), minutes: minutesSince(playlist.updatedAt, now) });
  }
  const order = { problem: 0, offline: 1, waiting: 2, publish: 3 };
  return items.sort((a, b) => order[a.kind] - order[b.kind]);
}

/** How many screens are in each state, in the design's order. */
export function stateCounts(state: AppState, statuses: ScreenStatus[], now = Date.now()) {
  const counts = Object.fromEntries(SCREEN_STATES.map(s => [s, 0])) as Record<ScreenState, number>;
  for (const screen of state.screens) counts[screenState(screen, statuses.find(s => s.id === screen.id), now)]++;
  return counts;
}

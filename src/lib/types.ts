import type { MenuDraft } from './menu';
export type Media = { id: string; name: string; type: 'image' | 'video'; mime: string; size: number; sha256: string; storagePath: string; createdAt: string; demo?: boolean };
/** `side` sends a video to the vertical column of the wide + vertical layout; other layouts ignore it. */
export type PlaylistItem = { mediaId: string; duration: number; zone?: 'side' };
export type LayoutType = 'fullscreen' | 'only-video' | 'only-image' | 'video-top' | 'video-bottom' | 'video-left' | 'video-right' | 'video-portrait-left' | 'video-portrait-right' | 'dual-video' | 'carousel';
/** `videoFit` and `imageFit` override the screen's own fit; leave them out to follow the screen. */
export type Layout = { type: LayoutType; split: number; carousel: 'scroll' | 'slide'; speed: 'slow' | 'medium' | 'fast'; videoFit?: Fit; imageFit?: Fit };
export const defaultLayout: Layout = { type: 'fullscreen', split: 65, carousel: 'scroll', speed: 'medium' };
export const layoutOptions: { type: LayoutType; name: string; description: string }[] = [
  { type: 'fullscreen', name: 'Full screen', description: 'One item at a time, edge to edge.' },
  { type: 'only-video', name: 'Video only', description: 'Videos full screen. A single video repeats without a pause.' },
  { type: 'only-image', name: 'Image only', description: 'Pictures full screen, one at a time.' },
  { type: 'video-top', name: 'Video on top', description: 'Videos play above a carousel of images.' },
  { type: 'video-bottom', name: 'Video at bottom', description: 'Images carousel above, videos below.' },
  { type: 'video-left', name: 'Video on left', description: 'Videos on the left, images carousel on the right.' },
  { type: 'video-right', name: 'Video on right', description: 'Images carousel on the left, videos on the right.' },
  { type: 'video-portrait-left', name: 'Vertical video + images', description: 'A 9:16 video on the left, full images on the right.' },
  { type: 'video-portrait-right', name: 'Images + vertical video', description: 'Full images on the left, a 9:16 video on the right.' },
  { type: 'dual-video', name: 'Wide + vertical', description: 'A wide video on the left, vertical videos taking turns on the right.' },
  { type: 'carousel', name: 'Image carousel', description: 'Only images, as a full-screen carousel.' },
];
export const needsVideo = (type: LayoutType) => type.startsWith('video-');
/** The video column is as wide as a 9:16 clip at full screen height, so `split` does not apply. */
export const isPortraitVideo = (type: LayoutType) => type.startsWith('video-portrait-');
export type Playlist = { id: string; name: string; description: string; layout?: Layout; items: PlaylistItem[]; updatedAt: string; publishedAt?: string; version: number };
export type DayHours = { enabled: boolean; open: string; close: string };
export type Schedule = { enabled: boolean; timezone: string; days: DayHours[]; exceptions: { date: string; closed: boolean; open: string; close: string }[]; restart?: { enabled: boolean; time: string } };
/** How pictures and videos fill their area: the CSS `object-fit` values the player applies. */
export const FITS = ['contain', 'cover', 'fill'] as const;
export type Fit = typeof FITS[number];
export const fitOptions: { value: Fit; label: string }[] = [
  { value: 'contain', label: 'Fit — show everything' },
  { value: 'cover', label: 'Fill — no bars, edges cropped' },
  { value: 'fill', label: 'Stretch — no bars, shapes distort' },
];
/** How the TV is mounted. The player turns everything it draws to match. */
export const ORIENTATIONS = ['landscape', 'portrait-right', 'portrait-left', 'upside-down'] as const;
export type Orientation = typeof ORIENTATIONS[number];
export const orientationOptions: { value: Orientation; label: string }[] = [
  { value: 'landscape', label: 'Landscape (normal)' },
  { value: 'portrait-right', label: 'Portrait — turned 90° clockwise' },
  { value: 'portrait-left', label: 'Portrait — turned 90° anticlockwise' },
  { value: 'upside-down', label: 'Landscape — upside down' },
];
export type Manifest = { version: string; screenId: string; screenName: string; playlistName: string; layout?: Layout; immediate?: boolean; items: (Media & { duration: number; zone?: 'side' })[]; schedule: Schedule; fit: Fit; muted: boolean; orientation?: Orientation };
export type Screen = { id: string; name: string; location: string; playlistId: string; tokenHash: string; createdAt: string; manifest?: Manifest; layout?: Layout; fit: Fit; muted: boolean; orientation?: Orientation };
export type ScreenStatus = { id: string; lastSeen: string; version: string; state: string; cached: number; total: number; persistent: boolean; error?: string };
/** `menu` is the guest menu draft (see lib/menu.ts); absent until the owner starts one. */
export type AppState = { media: Media[]; playlists: Playlist[]; screens: Screen[]; schedule: Schedule; settings: { name: string }; activity: { id: string; text: string; at: string }[]; menu?: MenuDraft };
export type RestaurantSummary = { id: string; name: string; screens: number; media: number; playlists: number; online: number; createdAt: string };
export type Workspace = { state: AppState; statuses: ScreenStatus[]; mode: 'local' | 'cloud'; email?: string; restaurants: RestaurantSummary[]; restaurantId: string };
export const defaultSchedule: Schedule = { enabled: false, timezone: 'Europe/Rome', days: Array.from({ length: 7 }, () => ({ enabled: true, open: '08:00', close: '22:00' })), exceptions: [], restart: { enabled: true, time: '04:00' } };
/** A screen counts as online while its last report is this recent. Matches menucast_list_restaurants. */
export const ONLINE_WINDOW_MS = 120000;
export function formatBytes(bytes: number) { return bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`; }
/** How the admin names the restaurant a request belongs to. */
export const RESTAURANT_HEADER = 'x-menucast-restaurant';
export const RESTAURANT_PARAM = 'restaurant';

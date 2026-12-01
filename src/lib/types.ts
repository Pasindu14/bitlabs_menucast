export type Media = { id: string; name: string; type: 'image' | 'video'; mime: string; size: number; sha256: string; storagePath: string; createdAt: string; demo?: boolean };
export type PlaylistItem = { mediaId: string; duration: number };
export type LayoutType = 'fullscreen' | 'video-top' | 'video-bottom' | 'video-left' | 'video-right' | 'carousel';
export type Layout = { type: LayoutType; split: number; carousel: 'scroll' | 'slide'; speed: 'slow' | 'medium' | 'fast' };
export const defaultLayout: Layout = { type: 'fullscreen', split: 65, carousel: 'scroll', speed: 'medium' };
export const layoutOptions: { type: LayoutType; name: string; description: string }[] = [
  { type: 'fullscreen', name: 'Full screen', description: 'One item at a time, edge to edge.' },
  { type: 'video-top', name: 'Video on top', description: 'Videos play above a carousel of images.' },
  { type: 'video-bottom', name: 'Video at bottom', description: 'Images carousel above, videos below.' },
  { type: 'video-left', name: 'Video on left', description: 'Videos on the left, images carousel on the right.' },
  { type: 'video-right', name: 'Video on right', description: 'Images carousel on the left, videos on the right.' },
  { type: 'carousel', name: 'Image carousel', description: 'Only images, as a full-screen carousel.' },
];
export const needsVideo = (type: LayoutType) => type.startsWith('video-');
export type Playlist = { id: string; name: string; description: string; layout?: Layout; items: PlaylistItem[]; updatedAt: string; publishedAt?: string; version: number };
export type DayHours = { enabled: boolean; open: string; close: string };
export type Schedule = { enabled: boolean; timezone: string; days: DayHours[]; exceptions: { date: string; closed: boolean; open: string; close: string }[]; restart?: { enabled: boolean; time: string } };
export type Manifest = { version: string; screenId: string; screenName: string; playlistName: string; layout?: Layout; immediate?: boolean; items: (Media & { duration: number })[]; schedule: Schedule; fit: 'contain' | 'cover'; muted: boolean };
export type Screen = { id: string; name: string; location: string; playlistId: string; tokenHash: string; createdAt: string; manifest?: Manifest; layout?: Layout; fit: 'contain' | 'cover'; muted: boolean };
export type ScreenStatus = { id: string; lastSeen: string; version: string; state: string; cached: number; total: number; persistent: boolean; error?: string };
export type AppState = { media: Media[]; playlists: Playlist[]; screens: Screen[]; schedule: Schedule; settings: { name: string }; activity: { id: string; text: string; at: string }[] };
export type RestaurantSummary = { id: string; name: string; screens: number; media: number; playlists: number; online: number; createdAt: string };
export type Workspace = { state: AppState; statuses: ScreenStatus[]; mode: 'local' | 'cloud'; email?: string; restaurants: RestaurantSummary[]; restaurantId: string };
export const defaultSchedule: Schedule = { enabled: false, timezone: 'Europe/Rome', days: Array.from({ length: 7 }, () => ({ enabled: true, open: '08:00', close: '22:00' })), exceptions: [], restart: { enabled: true, time: '04:00' } };
/** A screen counts as online while its last report is this recent. Matches menucast_list_restaurants. */
export const ONLINE_WINDOW_MS = 120000;
export function formatBytes(bytes: number) { return bytes < 1048576 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`; }
/** How the admin names the restaurant a request belongs to. */
export const RESTAURANT_HEADER = 'x-menucast-restaurant';
export const RESTAURANT_PARAM = 'restaurant';

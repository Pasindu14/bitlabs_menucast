import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AppState } from './types';
import { defaultLayout, FITS, ORIENTATIONS } from './types';
import { activity, AppError, hash, publishScreen } from './server-store';
import { restartClashMessage } from './restart';
import { menuDraftSchema } from './menu';

const id = z.string().min(1).max(100);
const name = z.string().trim().min(1).max(80);
export const layoutSchema = z.object({ type: z.enum(['fullscreen', 'only-video', 'only-image', 'video-top', 'video-bottom', 'video-left', 'video-right', 'video-portrait-left', 'video-portrait-right', 'dual-video', 'carousel']), split: z.number().int().min(30).max(80), carousel: z.enum(['scroll', 'slide']), speed: z.enum(['slow', 'medium', 'fast']), videoFit: z.enum(FITS).optional(), imageFit: z.enum(FITS).optional() });
const hours = z.object({ enabled: z.boolean(), open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) });
export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('savePlaylist'), id: id.optional(), name, description: z.string().max(240), layout: layoutSchema.optional(), items: z.array(z.object({ mediaId: id, duration: z.number().int().min(3).max(3600), zone: z.literal('side').optional() })).max(100) }),
  z.object({ type: z.literal('deletePlaylist'), id }),
  z.object({ type: z.literal('publish'), id }),
  z.object({ type: z.literal('createScreen'), name, location: z.string().max(100), playlistId: id, layout: layoutSchema.nullable().optional(), fit: z.enum(FITS), muted: z.boolean(), orientation: z.enum(ORIENTATIONS).optional() }),
  z.object({ type: z.literal('updateScreen'), id, name, location: z.string().max(100), playlistId: id, layout: layoutSchema.nullable().optional(), fit: z.enum(FITS), muted: z.boolean(), orientation: z.enum(ORIENTATIONS).optional() }),
  z.object({ type: z.literal('pushScreen'), id }),
  z.object({ type: z.literal('rotateScreen'), id }),
  z.object({ type: z.literal('deleteScreen'), id }),
  z.object({ type: z.literal('deleteMedia'), id }),
  z.object({ type: z.literal('saveSchedule'), schedule: z.object({ enabled: z.boolean(), timezone: z.string().refine(value => { try { new Intl.DateTimeFormat('en', { timeZone: value }); return true; } catch { return false; } }, 'Enter a valid IANA timezone.'), days: z.array(hours).length(7), exceptions: z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), closed: z.boolean(), open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) })).max(100), restart: z.object({ enabled: z.boolean(), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }).optional() }).superRefine((schedule, ctx) => { const message = restartClashMessage(schedule); if (message) ctx.addIssue({ code: 'custom', path: ['restart', 'time'], message }); }) }),
  z.object({ type: z.literal('saveSettings'), name }),
  z.object({ type: z.literal('saveMenu'), menu: menuDraftSchema }),
]);
export function applyAction(state: AppState, input: z.infer<typeof actionSchema>) {
  const now = new Date().toISOString();
  const foundScreen = 'id' in input ? state.screens.find(s => s.id === input.id) : undefined;
  if (['updateScreen', 'pushScreen', 'rotateScreen', 'deleteScreen'].includes(input.type) && !foundScreen) throw new AppError('Screen not found.', 404);
  switch (input.type) {
    case 'savePlaylist': {
      if (input.items.some(item => !state.media.some(m => m.id === item.mediaId))) throw new AppError('Choose media from your library.');
      const existing = state.playlists.find(p => p.id === input.id);
      if (input.id && !existing) throw new AppError('Playlist not found.', 404);
      const playlist = { id: existing?.id || randomUUID(), name: input.name, description: input.description, layout: input.layout || existing?.layout || { ...defaultLayout }, items: input.items, updatedAt: now, publishedAt: existing?.publishedAt, version: existing?.version || 0 };
      state.playlists = [playlist, ...state.playlists.filter(p => p.id !== playlist.id)];
      activity(state, `Saved “${input.name}” as a draft.`); return { id: playlist.id };
    }
    case 'deletePlaylist': {
      if (state.screens.some(s => s.playlistId === input.id)) throw new AppError('Assign a different playlist to connected screens first.');
      state.playlists = state.playlists.filter(p => p.id !== input.id); activity(state, 'Removed a playlist.'); return {};
    }
    case 'publish': {
      const playlist = state.playlists.find(p => p.id === input.id); if (!playlist) throw new AppError('Playlist not found.', 404);
      if (!playlist.items.length) throw new AppError('An empty playlist cannot be published.');
      for (const screen of state.screens.filter(s => s.playlistId === playlist.id)) publishScreen(state, screen.id);
      playlist.publishedAt = now; playlist.updatedAt = now; playlist.version++;
      activity(state, `Published “${playlist.name}” · version ${playlist.version}.`); return {};
    }
    case 'createScreen': {
      if (!state.playlists.some(p => p.id === input.playlistId)) throw new AppError('Choose an existing playlist.');
      const token = randomBytes(32).toString('hex');
      const screen = { id: randomUUID(), name: input.name, location: input.location, playlistId: input.playlistId, layout: input.layout || undefined, fit: input.fit, muted: input.muted, orientation: input.orientation, tokenHash: hash(token), createdAt: now };
      state.screens.push(screen); publishScreen(state, screen.id); activity(state, `Added screen “${screen.name}”.`); return { token, screenId: screen.id };
    }
    case 'pushScreen': { publishScreen(state, input.id, true); activity(state, `Pushed the latest changes to “${foundScreen!.name}”.`); return {}; }
    case 'updateScreen': { Object.assign(foundScreen!, { name: input.name, location: input.location, playlistId: input.playlistId, layout: input.layout || undefined, fit: input.fit, muted: input.muted, orientation: input.orientation ?? foundScreen!.orientation }); publishScreen(state, input.id, true); activity(state, `Updated screen “${input.name}”.`); return {}; }
    case 'rotateScreen': { const token = randomBytes(32).toString('hex'); foundScreen!.tokenHash = hash(token); activity(state, `Created a new connection key for “${foundScreen!.name}”.`); return { token, screenId: input.id }; }
    case 'deleteScreen': { state.screens = state.screens.filter(s => s.id !== input.id); activity(state, 'Removed a screen. Its connection key is revoked.'); return {}; }
    case 'deleteMedia': {
      if (state.playlists.some(p => p.items.some(item => item.mediaId === input.id)) || state.screens.some(s => s.manifest?.items.some(item => item.id === input.id))) throw new AppError('Remove this item from playlists and publish those changes before deleting it.');
      state.media = state.media.filter(m => m.id !== input.id); activity(state, 'Removed an item from the media library.'); return {};
    }
    case 'saveSchedule': { state.schedule = input.schedule; for (const screen of state.screens) if (screen.manifest) { screen.manifest.schedule = structuredClone(input.schedule); screen.manifest.version = randomUUID(); } activity(state, 'Updated business hours on all screens.'); return {}; }
    case 'saveSettings': { state.settings.name = input.name; activity(state, 'Updated restaurant settings.'); return {}; }
    case 'saveMenu': {
      // Once published, the link is printed on QR codes, so it can no longer change.
      const published = state.menu?.publishedAt;
      state.menu = { ...input.menu, slug: published ? state.menu!.slug : input.menu.slug, updatedAt: now, publishedAt: published };
      return {};
    }
  }
}

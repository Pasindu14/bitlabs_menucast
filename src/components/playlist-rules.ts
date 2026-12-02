/** Pure playlist rules shared by the list, the editor and the publish confirmation, plus a small video-length probe. */
import { useEffect, useSyncExternalStore } from 'react';
import { t } from '@/i18n';
import { mediaUrl } from '@/lib/admin-client';
import { defaultLayout, isPortraitVideo, needsVideo, type Fit, type Layout, type Manifest, type Media, type Playlist, type PlaylistItem, type Screen } from '@/lib/types';

type Kind = Media['type'] | undefined;

/** Where an item plays. `skipped` items stay in the playlist but this layout does not show them. */
export type Area = 'all' | 'video' | 'images' | 'main' | 'side' | 'skipped';
export type ShownArea = Exclude<Area, 'skipped'>;

export function areaOf(layout: Layout, type: Kind, zone?: 'side'): Area {
  if (!type) return 'skipped';
  switch (layout.type) {
    case 'fullscreen': return 'all';
    case 'only-video': return type === 'video' ? 'video' : 'skipped';
    case 'only-image': case 'carousel': return type === 'image' ? 'images' : 'skipped';
    case 'dual-video': return type === 'video' && zone ? 'side' : 'main';
    default: return type === 'video' ? 'video' : 'images';
  }
}

/** The areas a layout draws, in reading order. */
export function areasOf(layout: Layout): ShownArea[] {
  switch (layout.type) {
    case 'fullscreen': return ['all'];
    case 'only-video': return ['video'];
    case 'only-image': case 'carousel': return ['images'];
    case 'dual-video': return ['main', 'side'];
    default: return ['video', 'images'];
  }
}

/** Layouts with an image carousel beside (or instead of) the video. */
export const hasCarousel = (layout: Layout) => needsVideo(layout.type) || layout.type === 'carousel';
/** Pictures shown one at a time keep their own duration; scrolling ones move at the carousel's speed. */
export const timedImages = (layout: Layout) => layout.type !== 'only-video'
  && (layout.type === 'fullscreen' || layout.type === 'only-image' || layout.type === 'dual-video' || layout.carousel === 'slide');

/** Seconds an item stays on screen; undefined while a video's length is unknown or pictures scroll. */
export function itemSeconds(layout: Layout, type: Kind, duration: number, length?: number) {
  if (type === 'video') return length;
  if (type === 'image') return timedImages(layout) ? duration : undefined;
}

/** One loop of a list of items, or undefined when part of it has no fixed length. */
export function loopOf(layout: Layout, items: { type: Kind; duration: number; length?: number }[]) {
  let total = 0;
  for (const item of items) {
    const s = itemSeconds(layout, item.type, item.duration, item.length);
    if (s === undefined) return undefined;
    total += s;
  }
  return total;
}

/** A playlist's longest area loop, which is how long the TV takes to show everything once. */
export function playlistLoop(playlist: Pick<Playlist, 'items' | 'layout'>, media: Media[], lengths: ReadonlyMap<string, number>) {
  const layout = playlist.layout || defaultLayout;
  const rows = playlist.items.map(item => { const m = media.find(x => x.id === item.mediaId); return { type: m?.type, duration: item.duration, zone: item.zone, length: m ? lengths.get(m.id) : undefined }; });
  const loops = areasOf(layout).map(area => loopOf(layout, rows.filter(r => areaOf(layout, r.type, r.zone) === area)));
  const known = loops.filter((s): s is number => s !== undefined && s > 0);
  return known.length ? Math.max(...known) : undefined;
}

export type LayoutProblem = 'needsBoth' | 'needsSide' | 'needsMain' | 'needsVideo' | 'needsImage';
/** The same checks the server makes when it publishes, so the editor can explain them first. */
export function layoutProblem(layout: Layout, items: { type: Kind; zone?: 'side' }[]): LayoutProblem | undefined {
  const video = items.some(i => i.type === 'video'), image = items.some(i => i.type === 'image');
  if (needsVideo(layout.type) && !(video && image)) return 'needsBoth';
  if (layout.type === 'dual-video') {
    const side = items.filter(i => i.zone && i.type === 'video').length;
    if (!side) return 'needsSide';
    if (side === items.length) return 'needsMain';
  }
  if (layout.type === 'only-video' && !video) return 'needsVideo';
  if ((layout.type === 'only-image' || layout.type === 'carousel') && !image) return 'needsImage';
}

/** "video a sinistra, 65%" */
export function layoutLabel(layout: Layout) {
  const short = t.playlists.layouts[layout.type].short;
  return needsVideo(layout.type) && !isPortraitVideo(layout.type) ? `${short}, ${layout.split}%` : short;
}

// ---- What publishing changes ------------------------------------------------------------------------------------

export type Change = { kind: 'add' | 'change' | 'remove'; text: string };

/** The copy a screen shows now, preferring one that follows the playlist's own layout. */
export function publishedCopy(playlist: Playlist, screens: Screen[]): { manifest: Manifest; ownLayout: boolean } | undefined {
  const using = screens.filter(s => s.playlistId === playlist.id && s.manifest);
  const screen = using.find(s => !s.layout) || using[0];
  return screen && { manifest: screen.manifest!, ownLayout: !!screen.layout };
}

/** Every difference between the playlist and the copy on the screens, in plain words. No copy: everything is new. */
export function publishChanges(playlist: Playlist, media: Media[], copy?: { manifest: Manifest; ownLayout: boolean }): Change[] {
  const words = t.playlists.changes;
  const layout = playlist.layout || defaultLayout;
  const after = playlist.items.map(item => { const m = media.find(x => x.id === item.mediaId); return { id: item.mediaId, name: m?.name || words.missing, type: m?.type, duration: item.duration, zone: item.zone }; });
  const before = (copy?.manifest.items || []).map((item, index) => ({ id: item.id, name: item.name, duration: item.duration, zone: item.zone, index }));
  const lines: Change[] = [];
  if (copy && copy.manifest.playlistName !== playlist.name) lines.push({ kind: 'change', text: words.renamed(playlist.name, copy.manifest.playlistName) });

  // Pair items by file, in order, so a picture used twice is matched with its own copy.
  const pool = new Map<string, typeof before>();
  for (const item of before) pool.set(item.id, [...(pool.get(item.id) || []), item]);
  const pairs: [typeof before[number], typeof after[number]][] = [];
  for (const item of after) {
    const match = pool.get(item.id)?.shift();
    if (match) pairs.push([match, item]);
    else lines.push({ kind: 'add', text: words.added(item.name, words.areas[areaOf(layout, item.type, item.zone)]) });
  }
  for (const rest of pool.values()) for (const item of rest) lines.push({ kind: 'remove', text: words.removed(item.name) });
  for (const [old, item] of pairs) {
    if (item.type === 'image' && timedImages(layout) && old.duration !== item.duration) lines.push({ kind: 'change', text: words.duration(item.name, item.duration, old.duration) });
    if (layout.type === 'dual-video' && item.type === 'video' && !!old.zone !== !!item.zone) lines.push({ kind: 'change', text: item.zone ? words.toSide(item.name) : words.toMain(item.name) });
  }
  if (pairs.some(([old], i) => i > 0 && old.index < pairs[i - 1][0].index)) lines.push({ kind: 'change', text: words.reordered });

  // A screen with its own layout keeps it, so only the playlist's layout is compared.
  const old = copy && !copy.ownLayout ? copy.manifest.layout : undefined;
  if (old) {
    const speeds = t.playlists.picker.speeds; const fits = t.playlists.fits;
    const fit = (value?: Fit) => fits[value || 'screen'];
    if (old.type !== layout.type) lines.push({ kind: 'change', text: words.layout(layoutLabel(layout)) });
    else {
      if (needsVideo(layout.type) && !isPortraitVideo(layout.type) && old.split !== layout.split) lines.push({ kind: 'change', text: words.split(layout.split, old.split) });
      if (hasCarousel(layout) && old.carousel !== layout.carousel) lines.push({ kind: 'change', text: words.carousel(layout.carousel === 'slide') });
      else if (hasCarousel(layout) && layout.carousel === 'scroll' && old.speed !== layout.speed) lines.push({ kind: 'change', text: words.speed(speeds[layout.speed], speeds[old.speed]) });
    }
    if (old.videoFit !== layout.videoFit && layout.type !== 'carousel' && layout.type !== 'only-image') lines.push({ kind: 'change', text: words.videoFit(fit(layout.videoFit)) });
    if (old.imageFit !== layout.imageFit && timedImages(layout)) lines.push({ kind: 'change', text: words.imageFit(fit(layout.imageFit)) });
  }
  return lines;
}

// ---- How long each video is -------------------------------------------------------------------------------------

// Lengths are read once per file from its metadata, a few at a time, and shared by every view.
const lengths = new Map<string, number>();
const asked = new Set<string>();
const queue: Media[] = [];
const listeners = new Set<() => void>();
const MAX_PROBES = 3;
let running = 0; let tick = 0;

function pump() {
  while (running < MAX_PROBES && queue.length) {
    const item = queue.shift()!; running++;
    const probe = document.createElement('video');
    const finish = () => {
      probe.onloadedmetadata = null; probe.onerror = null; probe.removeAttribute('src'); probe.load();
      running--; tick++; listeners.forEach(notify => notify()); pump();
    };
    probe.preload = 'metadata'; probe.muted = true;
    probe.onloadedmetadata = () => { if (Number.isFinite(probe.duration) && probe.duration > 0) lengths.set(item.id, Math.max(1, Math.round(probe.duration))); finish(); };
    probe.onerror = finish;
    probe.src = mediaUrl(item);
  }
}
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

/** Seconds per video id. Unknown videos are read in the background and the caller re-renders when they arrive. */
export function useVideoLengths(media: Media[]): ReadonlyMap<string, number> {
  useSyncExternalStore(subscribe, () => tick, () => 0);
  useEffect(() => {
    let added = false;
    for (const item of media) if (item.type === 'video' && !asked.has(item.id)) { asked.add(item.id); queue.push(item); added = true; }
    if (added) pump();
  }, [media]);
  return lengths;
}

export const stripItems = (items: PlaylistItem[]) => items.map(({ mediaId, duration, zone }): PlaylistItem => zone ? { mediaId, duration, zone } : { mediaId, duration });

'use client';
import { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { Media } from '@/lib/types';
import { t } from '@/i18n';
import { MediaThumb } from './media-thumb';
import { StatusBadge } from './status-badge';

const copy = t.media.card;

/**
 * The picture's real size, read from the thumbnail once it has loaded, so nothing extra is downloaded.
 * Load events do not bubble, so this listens in the capture phase on the frame around the thumbnail.
 */
function useLoadedSize() {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const element = frame.current; if (!element) return;
    const read = (target: EventTarget | null) => {
      if (target instanceof HTMLImageElement && target.naturalWidth) setSize({ width: target.naturalWidth, height: target.naturalHeight });
      else if (target instanceof HTMLVideoElement && target.videoWidth) setSize({ width: target.videoWidth, height: target.videoHeight });
    };
    const listener = (event: Event) => read(event.target);
    element.addEventListener('load', listener, true); element.addEventListener('loadedmetadata', listener, true);
    const image = element.querySelector('img'); if (image?.complete) read(image);
    return () => { element.removeEventListener('load', listener, true); element.removeEventListener('loadedmetadata', listener, true); };
  }, []);
  return { frame, size };
}

/** "Immagine · 1600×900", "Video · 1080p · 24,6 MB"; the size in bytes until the picture has loaded. */
function describe(item: Media, size: { width: number; height: number } | null) {
  const bytes = item.demo ? copy.sample : t.common.bytes(item.size);
  if (item.type === 'image') return [copy.image, size ? copy.size(size.width, size.height) : bytes].join(' · ');
  return [copy.video, size && copy.resolution(Math.min(size.width, size.height)), bytes].filter(Boolean).join(' · ');
}

/** A file in the library. `usedIn` lists the playlists that contain it. Clicking the card previews it. */
export function MediaCard({ item, usedIn, preview, remove }: { item: Media; usedIn: string[]; preview: (item: Media) => void; remove: (item: Media) => void }) {
  const { frame, size } = useLoadedSize();
  return <div className="relative flex min-w-0 flex-col bg-card p-4 hover:bg-head md:p-5">
    <div ref={frame} className="relative aspect-video overflow-hidden rounded-[4px] bg-soft ring-1 ring-line">
      <MediaThumb item={item} alt="" showDuration/>
    </div>
    <div className="flex items-start gap-2 pt-3">
      <div className="min-w-0 flex-1">
        {/* The title button stretches over the whole cell, so a click anywhere previews; the menu sits above it. */}
        <Button variant="ghost" onClick={() => preview(item)} aria-label={copy.open(item.name)}
          className="static block h-auto w-full truncate rounded-none p-0 text-left text-sm font-medium leading-5 hover:bg-transparent pointer-coarse:min-h-0 focus-visible:outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring">
          {item.name}
        </Button>
        <p className="mt-1 truncate font-mono text-[11px] uppercase leading-4 tracking-[0.08em] text-muted-ink tnum">{describe(item, size)}</p>
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" className="relative z-10 -mr-1 -mt-1" aria-label={copy.actions(item.name)}/>}><MoreHorizontal strokeWidth={1.75}/></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => preview(item)}>{copy.preview}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => remove(item)} className="text-destructive">{copy.remove}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    <div className="pt-3">
      {usedIn.length ? <StatusBadge tone="live" className="max-w-full"><span className="truncate">{copy.usedIn(usedIn)}</span></StatusBadge> : <StatusBadge tone="offline">{copy.unused}</StatusBadge>}
    </div>
  </div>;
}

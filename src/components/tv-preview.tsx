'use client';
import { QrCode } from 'lucide-react';
import { cn } from 'cn';
import type { Media, Orientation } from '@/lib/types';
import { MediaThumb } from './media-thumb';

/** How the TV is turned, as the rotation of its picture inside a portrait frame. */
const TURN: Record<Orientation, number> = { landscape: 0, 'portrait-right': 90, 'portrait-left': -90, 'upside-down': 180 };
export const isPortrait = (orientation?: Orientation) => orientation === 'portrait-left' || orientation === 'portrait-right';

/**
 * What the customers see: the TV's first picture at the TV's own shape (16:9, or 9:16 when mounted tall).
 * 9 px radius and a 1 px dark ring. `dim` greys it out for offline screens, which still show their saved menu.
 */
export function TvPreview({ media, orientation = 'landscape', dim, unpaired, className, children }: {
  media?: Media; orientation?: Orientation; dim?: boolean; unpaired?: boolean; className?: string; children?: React.ReactNode;
}) {
  const portrait = isPortrait(orientation);
  if (unpaired) return <div className={cn('flex aspect-video items-center justify-center rounded-[9px] bg-soft ring-1 ring-line ring-inset', className)}>
    <QrCode className="size-7 text-muted-ink" strokeWidth={1.75} aria-hidden/>{children}
  </div>;
  return <div className={cn('relative overflow-hidden rounded-[9px] bg-[#0B0B10] ring-1 ring-ink/80', portrait ? 'aspect-[9/16]' : 'aspect-video', className)}>
    {media ? <div className={cn('absolute transition-[filter,opacity] duration-300', dim && 'opacity-60 grayscale')}
      style={portrait ? { left: '50%', top: '50%', width: '177.78%', height: '56.25%', transform: `translate(-50%, -50%) rotate(${TURN[orientation]}deg)` } : { inset: 0, transform: orientation === 'upside-down' ? 'rotate(180deg)' : undefined }}>
      <MediaThumb item={media}/>
    </div> : <div className="flex h-full items-center justify-center px-4 text-center text-xs text-white/50">Niente pubblicato</div>}
    {children}
  </div>;
}

/** The picture a screen shows first: an image if there is one, else its first video. */
export const firstPicture = (items?: Media[]) => items?.find(item => item.type === 'image') || items?.[0];

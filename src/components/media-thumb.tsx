/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useRef, useState } from 'react';
import { Film, Image as ImageIcon } from 'lucide-react';
import { mediaUrl } from '@/lib/admin-client';
import type { Media } from '@/lib/types';
import { cn } from 'cn';

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

/** A video's first moments as its picture. Nothing is requested until it scrolls near the screen. */
function VideoThumb({ item, showDuration }: { item: Media; showDuration: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false); const [ready, setReady] = useState(false); const [failed, setFailed] = useState(false); const [length, setLength] = useState(0);
  useEffect(() => {
    const element = box.current; if (!element) return;
    const observer = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { setNear(true); observer.disconnect(); } }, { rootMargin: '200px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return <div ref={box} className="relative flex h-full w-full items-center justify-center bg-[#1b1b1b]">
    <Film className="size-1/4 max-h-10 max-w-10 text-white/40"/>
    {near && !failed && <video src={`${mediaUrl(item)}#t=0.5`} preload="metadata" muted playsInline aria-hidden tabIndex={-1}
      onLoadedMetadata={e => setLength(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
      onLoadedData={() => setReady(true)} onError={() => setFailed(true)}
      className={cn('pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300', ready && 'opacity-100')}/>}
    {showDuration && !!length && <span className="absolute bottom-2 right-2 rounded bg-black/70 px-1.5 py-0.5 text-xs tabular-nums text-white">{clock(length)}</span>}
  </div>;
}

/** An image that fades in once decoded, so grids never pop in half-drawn. */
function ImageThumb({ item, alt }: { item: Media; alt: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  if (state === 'failed') return <div className="flex h-full w-full items-center justify-center bg-muted"><ImageIcon className="size-6 text-muted-foreground"/></div>;
  return <div className="h-full w-full bg-muted">
    {/* The ref covers images that finished loading before React attached onLoad. */}
    <img src={mediaUrl(item)} alt={alt} loading="lazy" onLoad={() => setState('ready')} onError={() => setState('failed')}
      ref={node => { if (node?.complete && node.naturalWidth) setState('ready'); }}
      className={cn('h-full w-full object-cover opacity-0 transition-[opacity,transform] duration-300 ease-out group-hover:scale-[1.025]', state === 'ready' && 'opacity-100')}/>
  </div>;
}

/** Fills its parent, which sets the size. */
export function MediaThumb({ item, alt = '', showDuration = false }: { item: Media; alt?: string; showDuration?: boolean }) {
  return item.type === 'video' ? <VideoThumb key={item.id} item={item} showDuration={showDuration}/> : <ImageThumb key={item.id} item={item} alt={alt}/>;
}

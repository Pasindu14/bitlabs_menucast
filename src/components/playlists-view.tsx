'use client';
import { Check, Clock3, ListVideo, Loader2, Monitor, Radio, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { playlistState, plural, type PlaylistState } from '@/lib/status';
import type { AppState, Playlist } from '@/lib/types';
import { cn } from 'cn';
import { MediaThumb } from './media-thumb';

const STATES: Record<PlaylistState, { label: (version: number) => string; className: string }> = {
  live: { label: version => `Published v${version}`, className: 'bg-emerald-50 text-emerald-800' },
  changes: { label: () => 'Unpublished changes', className: 'bg-amber-50 text-amber-800' },
  draft: { label: () => 'Draft', className: '' },
};

type Props = { state: AppState; playlists: Playlist[]; publishing: (id: string) => boolean; edit: (playlist: Playlist) => void; publish: (playlist: Playlist) => void; remove: (playlist: Playlist) => void };

export function PlaylistsView({ state, playlists, publishing, edit, publish, remove }: Props) {
  return <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{playlists.map(playlist => {
    const first = state.media.find(m => m.id === playlist.items[0]?.mediaId);
    const kinds = playlist.items.map(item => ({ type: state.media.find(m => m.id === item.mediaId)?.type, duration: item.duration }));
    const seconds = kinds.filter(i => i.type === 'image').reduce((sum, i) => sum + i.duration, 0);
    const videos = kinds.filter(i => i.type === 'video').length;
    const status = playlistState(playlist); const busy = publishing(playlist.id); const live = status === 'live';
    const screens = state.screens.filter(s => s.playlistId === playlist.id).length;
    return <Card key={playlist.id} className="group gap-0 overflow-hidden py-0 shadow-none transition-[translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-video overflow-hidden bg-[#f1eeea]">{first ? <MediaThumb item={first}/> : <div className="flex h-full items-center justify-center"><ListVideo className="size-12 text-[#b5aca3]"/></div>}<Badge className="absolute bottom-3 left-3 bg-white text-stone-700">{plural(playlist.items.length, 'item')}</Badge></div>
      <CardContent className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words text-sm font-semibold">{playlist.name}</h3><p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{playlist.description || 'Your content, on repeat.'}</p></div><Badge variant="secondary" className={cn('shrink-0 text-xs transition-colors', STATES[status].className)}>{STATES[status].label(playlist.version)}</Badge></div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Monitor className="size-3"/>{plural(screens, 'screen')}</span><span className="flex items-center gap-1"><Clock3 className="size-3"/>{[seconds ? `${seconds}s of images` : '', videos ? plural(videos, 'video') : ''].filter(Boolean).join(' + ') || 'Empty'}</span></div>
        <Separator/>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 text-xs" onClick={() => edit(playlist)}>Edit playlist</Button>
          <Button variant={live ? 'outline' : 'default'} className="min-w-28 text-xs" disabled={busy || !playlist.items.length} onClick={() => publish(playlist)}>{busy ? <Loader2 className="animate-spin"/> : live ? <Check className="animate-in zoom-in-50 duration-300"/> : <Radio/>}{busy ? 'Publishing…' : live ? 'Send again' : 'Publish'}</Button>
          <Button variant="ghost" size="icon" aria-label={`Delete ${playlist.name}`} onClick={() => remove(playlist)}><Trash2 className="size-3.5"/></Button>
        </div>
      </CardContent>
    </Card>;
  })}</div>;
}

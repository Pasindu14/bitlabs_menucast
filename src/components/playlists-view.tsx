'use client';
import { useMemo, useState } from 'react';
import { ListVideo, Loader2, MoreHorizontal, Pencil, Plus, Radio, Search, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { t } from '@/i18n';
import { playlistState, playlistTone, timeAgo, type PlaylistState } from '@/lib/status';
import { defaultLayout, type AppState, type Media, type Playlist, type ScreenStatus } from '@/lib/types';
import { Band, Cell, Toolbar } from './boxes';
import { PageHeader } from './page';
import { playlistLoop, useVideoLengths } from './playlist-rules';
import { StatusBadge } from './status-badge';
import { firstPicture, TvPreview } from './tv-preview';

const words = t.playlists.page;
type Filter = 'all' | PlaylistState;
const FILTERS: Filter[] = ['all', 'live', 'changes', 'draft'];

function Row({ playlist, state, now, lengths, busy, edit, publish, remove }: {
  playlist: Playlist; state: AppState; now: number; lengths: ReadonlyMap<string, number>; busy: boolean;
  edit: () => void; publish: () => void; remove: () => void;
}) {
  const status = playlistState(playlist);
  const media = playlist.items.map(item => state.media.find(m => m.id === item.mediaId)).filter((m): m is Media => !!m);
  const videos = media.filter(m => m.type === 'video').length;
  const loop = playlistLoop(playlist, state.media, lengths);
  const screens = state.screens.filter(s => s.playlistId === playlist.id).map(s => s.name);
  const where = !screens.length ? words.unused : playlist.publishedAt ? words.onAir(screens) : words.chosen(screens);
  const when = status === 'live' ? words.published(timeAgo(playlist.publishedAt!, now)) : status === 'changes' ? words.edited(timeAgo(playlist.updatedAt, now)) : words.saved(timeAgo(playlist.updatedAt, now));
  const facts = playlist.items.length
    ? [t.playlists.items(playlist.items.length), videos ? words.videos(videos) : '', loop ? words.loop(loop) : '', t.playlists.layouts[(playlist.layout || defaultLayout).type].name].filter(Boolean).join(' · ')
    : words.emptyPlaylist;
  const canPublish = status !== 'live' && !!playlist.items.length;
  return <li className="flex flex-col gap-3 bg-card px-5 py-4 sm:flex-row sm:items-center sm:gap-5 md:px-8">
    <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
      <TvPreview media={firstPicture(media)} className="w-[96px] shrink-0 rounded-[4px] sm:w-[120px]"/>
      <div className="min-w-0 flex-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="min-w-0 truncate text-[15px] font-semibold leading-5 tracking-[-0.01em]">{playlist.name}</h3>
          <StatusBadge tone={playlistTone[status]}>{t.status.playlist[status]}</StatusBadge>
          {!!playlist.publishedAt && <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-ink">{words.version(playlist.version)}</span>}
        </div>
        <p className="mt-1 truncate text-[13px] text-ink-2 tnum">{facts}</p>
        <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{where} · {when}</p>
      </div>
    </div>
    <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
      {canPublish && <Button variant="outline" disabled={busy} onClick={publish}>{busy ? <Loader2 className="animate-spin"/> : <Radio strokeWidth={1.75}/>}{busy ? words.publishing : words.publish}</Button>}
      <Button variant="outline" onClick={edit}><Pencil strokeWidth={1.75}/>{words.edit}</Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={words.more(playlist.name)}/>}><MoreHorizontal strokeWidth={1.75}/></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          {status === 'live' && playlist.items.length > 0 && <><DropdownMenuItem disabled={busy} onClick={publish}><Radio strokeWidth={1.75}/>{words.republish}</DropdownMenuItem><DropdownMenuSeparator/></>}
          <DropdownMenuItem variant="destructive" onClick={remove}><Trash2 strokeWidth={1.75}/>{words.remove}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </li>;
}

/** The quiet centred message that fills a band when there is nothing to list. */
function Empty({ children }: { children: React.ReactNode }) {
  return <Cell className="min-h-64 flex-1 items-center justify-center gap-3 px-6 py-12 text-center">{children}</Cell>;
}

export function PlaylistsPage({ state, now, playlists, publishing, edit, publish, remove }: {
  state: AppState; statuses: ScreenStatus[]; now: number; playlists: Playlist[];
  publishing: (id: string) => boolean; edit: (p: Playlist | 'new') => void; publish: (p: Playlist) => void; remove: (p: Playlist) => void;
}) {
  const [query, setQuery] = useState(''); const [filter, setFilter] = useState<Filter>('all');
  const videos = useMemo(() => {
    const ids = new Set(playlists.flatMap(p => p.items.map(i => i.mediaId)));
    return state.media.filter(m => m.type === 'video' && ids.has(m.id));
  }, [playlists, state.media]);
  const lengths = useVideoLengths(videos);
  const counts = Object.fromEntries(FILTERS.map(f => [f, f === 'all' ? playlists.length : playlists.filter(p => playlistState(p) === f).length])) as Record<Filter, number>;
  const q = query.trim().toLowerCase();
  const shown = playlists.filter(p => (filter === 'all' || playlistState(p) === filter) && (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)));
  const crumb = words.crumb(state.settings.name);
  const create = <Button onClick={() => edit('new')}><Plus strokeWidth={1.75}/>{words.create}</Button>;

  if (!playlists.length) return <>
    <PageHeader eyebrow={crumb} title={words.title}/>
    <Band flush grow className="flex flex-col"><Empty>
      <span className="flex size-10 items-center justify-center rounded-md bg-soft text-muted-ink ring-1 ring-line ring-inset"><ListVideo className="size-5" strokeWidth={1.75}/></span>
      <h2 className="text-[15px] font-semibold">{words.empty.title}</h2>
      <p className="max-w-md text-sm text-muted-foreground">{words.empty.text}</p>
      <div className="mt-2">{create}</div>
    </Empty></Band>
  </>;

  return <>
    <PageHeader eyebrow={crumb} title={words.title} text={words.facts(playlists.length, counts.live, counts.changes)} actions={create}/>
    <Band className="py-3">
      <Toolbar>
        <Tabs value={filter} onValueChange={value => setFilter(value as Filter)} className="max-w-full">
          <TabsList aria-label={words.filterLabel}>{FILTERS.map(f => <TabsTrigger key={f} value={f}>
            {words.filters[f]}<span className="font-mono text-[11px] opacity-70 tnum">{counts[f]}</span>
          </TabsTrigger>)}</TabsList>
        </Tabs>
        <span aria-live="polite" className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-ink tnum">{words.count(shown.length, playlists.length)}</span>
        <div className="relative w-full sm:ml-auto sm:w-64">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75}/>
          <Input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={words.search} aria-label={words.search} className="pl-8"/>
        </div>
      </Toolbar>
    </Band>
    <Band flush className="flex flex-col">
      {shown.length ? <ul className="grid grid-cols-1 gap-px border-b border-line bg-line">
        {shown.map(playlist => <Row key={playlist.id} playlist={playlist} state={state} now={now} lengths={lengths} busy={publishing(playlist.id)}
          edit={() => edit(playlist)} publish={() => publish(playlist)} remove={() => remove(playlist)}/>)}
      </ul>
        : <Empty>
          <p className="text-sm text-muted-foreground">{t.common.noMatch(words.where, query.trim())}</p>
          <Button variant="outline" onClick={() => { setQuery(''); setFilter('all'); }}>{t.common.showAll}</Button>
        </Empty>}
    </Band>
  </>;
}

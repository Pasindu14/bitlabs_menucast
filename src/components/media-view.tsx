'use client';
import { useMemo, useRef, useState } from 'react';
import { ImagePlus, Search, SearchX, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { AppState, Media } from '@/lib/types';
import { t } from '@/i18n';
import { cn } from 'cn';
import { Band, Cell, Cells, Toolbar } from './boxes';
import { MediaCard } from './media-card';
import { PageHeader, SectionHeader } from './page';
import { UploadInput, UploadRow, useDropTarget, useUploads } from './upload-dialog';

const copy = t.media;
type Filter = 'all' | 'image' | 'video' | 'unused';
const FILTERS: Filter[] = ['all', 'image', 'video', 'unused'];

/**
 * The grid's 1 px gaps are its lines, so a short last row would show the line colour in the empty slots.
 * These blank cells fill the row at each breakpoint's column count (2 / 3 / 4).
 */
function GridFillers({ count }: { count: number }) {
  const slots = (columns: number) => (columns - (count % columns)) % columns;
  const at = [
    { columns: 2, className: 'hidden sm:block lg:hidden' },
    { columns: 3, className: 'hidden lg:block xl:hidden' },
    { columns: 4, className: 'hidden xl:block' },
  ];
  return <>{at.flatMap(({ columns, className }) => Array.from({ length: slots(columns) }, (_, i) => <div key={`${columns}-${i}`} aria-hidden className={cn('bg-card', className)}/>))}</>;
}

/** Media: every photo and video of this restaurant, with a drop zone that uploads straight away. */
export function MediaPage({ state, media, mode, refresh, preview, remove }: { state: AppState; media: Media[]; mode?: 'local' | 'cloud'; refresh: () => Promise<unknown>; preview: (m: Media) => void; remove: (m: Media) => void }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const uploads = useUploads({ mode, refresh });
  const send = (files: FileList | null) => { uploads.add(files); void uploads.start(); };
  const { dragging, handlers } = useDropTarget(send);

  // Which playlists use each file, by name, for the "In Lunch" / "In 2 playlists" badge.
  const usage = useMemo(() => {
    const names = new Map<string, string[]>();
    for (const playlist of state.playlists) for (const id of new Set(playlist.items.map(i => i.mediaId))) names.set(id, [...(names.get(id) || []), playlist.name]);
    return names;
  }, [state.playlists]);

  const matches = (item: Media, which: Filter) => which === 'all' || (which === 'unused' ? !usage.get(item.id)?.length : item.type === which);
  const query = search.trim().toLowerCase();
  const shown = media.filter(item => matches(item, filter) && item.name.toLowerCase().includes(query));
  const total = media.reduce((sum, item) => sum + item.size, 0);
  const done = uploads.items.filter(i => i.phase === 'done').length;
  const failed = uploads.items.filter(i => i.phase === 'failed').length;
  const clear = () => { setSearch(''); setFilter('all'); };

  return <>
    <PageHeader eyebrow={copy.eyebrow} title={copy.title} text={copy.tip}
      actions={<Button onClick={() => input.current?.click()}><Upload strokeWidth={1.75}/>{copy.upload}</Button>}/>
    <UploadInput inputRef={input} onFiles={send}/>

    <Band flush>
      <div {...handlers} className={cn('flex flex-wrap items-center gap-4 px-5 py-5 md:px-8', dragging ? 'bg-accent-soft' : 'bg-head')}>
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-md border border-dashed', dragging ? 'border-primary text-primary' : 'border-line-strong bg-card text-ink-2')}>
          <Upload className="size-[18px]" strokeWidth={1.75}/>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{dragging ? copy.drop.release : copy.drop.title}</p>
          <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{copy.drop.formats}</p>
        </div>
        <Button variant="outline" onClick={() => input.current?.click()}>{copy.drop.choose}</Button>
      </div>
    </Band>

    {!!uploads.items.length && <Band flush aria-live="polite">
      <SectionHeader className="md:px-8" title={uploads.active ? copy.queue.uploading(uploads.active) : failed ? copy.queue.failed(failed) : copy.queue.finished(done, uploads.items.length)}
        aside={<>
          {uploads.running && <Button variant="link" className="h-auto p-0" onClick={() => uploads.cancel(true)}>{copy.queue.cancel}</Button>}
          {!!(done || failed) && <Button variant="link" className="h-auto p-0" onClick={uploads.clearFinished}>{copy.queue.clear}</Button>}
        </>}/>
      <ul className="divide-y divide-line">
        {uploads.items.map(item => <UploadRow key={item.key} item={item} className="md:px-8" onDiscard={item.phase === 'failed' ? () => uploads.discard(item.key) : undefined}/>)}
      </ul>
    </Band>}

    {!media.length
      ? <Band flush><Cell className="items-center gap-2 py-14 text-center md:py-16">
          <ImagePlus className="size-7 text-muted-ink" strokeWidth={1.75}/>
          <p className="mt-2 text-[15px] font-medium leading-5">{copy.empty.title}</p>
          <p className="max-w-sm text-[13px] leading-[18px] text-muted-foreground">{copy.empty.text}</p>
        </Cell></Band>
      : <>
        <Band className="py-3">
          <Toolbar>
            <Tabs value={filter} onValueChange={value => setFilter(value as Filter)} className="max-w-full">
              <TabsList aria-label={copy.filters.label}>
                {FILTERS.map(which => <TabsTrigger key={which} value={which}>
                  {copy.filters[which]}<span className="font-mono text-[11px] opacity-70 tnum">{media.filter(item => matches(item, which)).length}</span>
                </TabsTrigger>)}
              </TabsList>
            </Tabs>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75}/>
              <Input value={search} onChange={e => setSearch(e.target.value)} placeholder={copy.search} aria-label={copy.search} className="pl-9 pr-9"/>
              {search && <Button variant="ghost" size="icon-xs" aria-label={t.common.clearSearch} className="absolute right-2 top-1/2 -translate-y-1/2" onClick={() => setSearch('')}><X strokeWidth={1.75}/></Button>}
            </div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-ink tnum sm:ml-auto">
              {copy.count(shown.length, media.length)} · {copy.used(t.common.bytes(total))}
            </p>
          </Toolbar>
        </Band>

        <Band flush>
          {shown.length
            ? <Cells className="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {shown.map(item => <MediaCard key={item.id} item={item} usedIn={usage.get(item.id) || []} preview={preview} remove={remove}/>)}
                <GridFillers count={shown.length}/>
              </Cells>
            : <Cell className="items-center gap-3 py-14 text-center">
                <SearchX className="size-7 text-muted-ink" strokeWidth={1.75}/>
                <p className="max-w-sm break-words text-sm text-muted-foreground">{copy.noResults(search.trim())}</p>
                <Button variant="outline" onClick={clear}>{query ? t.common.clearSearch : copy.showAll}</Button>
              </Cell>}
        </Band>
      </>}
  </>;
}

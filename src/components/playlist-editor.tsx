'use client';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeftRight, Check, ChevronLeft, Film, GripVertical, Image as ImageIcon, Loader2, Pause, Play, Plus, Radio, Save, Search, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { t } from '@/i18n';
import { playlistState, playlistTone } from '@/lib/status';
import { defaultLayout, type AppState, type Layout, type Media, type Playlist, type PlaylistItem, type ScreenStatus } from '@/lib/types';
import { cn } from 'cn';
import { useDiscardGuard } from './discard-dialog';
import { FormField } from './form-field';
import { DIRECTION, LayoutPicker, PORTRAIT_PERCENT, videoBasis } from './layout-picker';
import { isPortraitVideoFile, MediaThumb } from './media-thumb';
import { areaOf, areasOf, itemSeconds, layoutProblem, loopOf, stripItems, timedImages, useVideoLengths, type Area, type ShownArea } from './playlist-rules';
import { StatusBadge } from './status-badge';
import { isPortrait } from './tv-preview';

const words = t.playlists.editor;
const DEFAULT_SECONDS = 12;
const MAX_ITEMS = 100;
// The preview shows a video for this long while its real length is still unknown.
const FALLBACK_SECONDS = 10;
const TICK_MS = 250;
/** Pane and section labels: small mono caps, like the console's box style. */
const CAPS = 'font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.12em] text-muted-ink';

/** A section's opening row: its mono caps label, and anything that belongs beside it. */
function PaneLabel({ id, aside, children }: { id?: string; aside?: ReactNode; children: ReactNode }) {
  return <div className="mb-4 flex min-h-7 flex-wrap items-center justify-between gap-x-3 gap-y-2">
    <h2 id={id} className={CAPS}>{children}</h2>
    {aside}
  </div>;
}

export type PlaylistDraft = { type: 'savePlaylist'; id?: string; name: string; description: string; layout: Layout; items: PlaylistItem[] };

/** `key` keeps an item's identity (and its thumbnail) while it moves. */
type Row = PlaylistItem & { key: number };
/** An item with what the editor knows about it. */
type Entry = { row: Row; media?: Media; area: Area; seconds?: number };
type Saved = { name: string; description: string; layout: Layout; items: PlaylistItem[] };

const savedOf = (p: Playlist | null): Saved => ({ name: p?.name || '', description: p?.description || '', layout: p?.layout || defaultLayout, items: p?.items || [] });
// Key order differs between what the server stores and what the editor builds, so compare fields, not JSON.
const layoutKey = (l: Layout) => [l.type, l.split, l.carousel, l.speed, l.videoFit ?? null, l.imageFit ?? null];
const draftKey = (name: string, description: string, layout: Layout, items: PlaylistItem[]) => JSON.stringify([name, description, layoutKey(layout), stripItems(items)]);
const validSeconds = (n: number) => Number.isInteger(n) && n >= 3 && n <= 3600;
/** Moves the item at `from` so it lands at `to`. */
function arrayMove<T>(list: T[], from: number, to: number) { const next = [...list]; const [item] = next.splice(from, 1); next.splice(to, 0, item); return next; }

export function PlaylistEditor({ playlist, state, busy, close, save, uploader }: {
  playlist: Playlist | 'new'; state: AppState; statuses: ScreenStatus[]; busy: boolean; close: () => void;
  save: (value: PlaylistDraft, publish: boolean) => Promise<void>; uploader: (open: boolean, close: () => void) => ReactNode;
}) {
  const existing = playlist === 'new' ? null : playlist;
  // The last saved copy. A save hands back the stored playlist, which becomes the new baseline.
  const [saved, setSaved] = useState(() => savedOf(existing));
  const [savedAt, setSavedAt] = useState(existing?.updatedAt);
  if (existing && existing.updatedAt !== savedAt) { setSavedAt(existing.updatedAt); setSaved(savedOf(existing)); }

  const [name, setName] = useState(saved.name); const [description, setDescription] = useState(saved.description);
  const [layout, setLayout] = useState<Layout>(saved.layout);
  const [rows, setRows] = useState<Row[]>(() => saved.items.map((item, key) => ({ ...item, key })));
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState<'draft' | 'publish' | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const nextKey = useRef(rows.length);
  const nameInput = useRef<HTMLInputElement>(null);
  const library = useRef<{ focus: (type?: Media['type']) => void }>(null);

  const dirty = draftKey(name, description, layout, rows) !== draftKey(saved.name, saved.description, saved.layout, saved.items);
  const { requestClose, guard } = useDiscardGuard(dirty, close);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const find = (id: string) => state.media.find(m => m.id === id);
  const used = useMemo(() => rows.map(r => state.media.find(m => m.id === r.mediaId)).filter((m): m is Media => !!m), [rows, state.media]);
  const lengths = useVideoLengths(used);
  const timed = timedImages(layout);
  const entries: Entry[] = rows.map(row => { const media = find(row.mediaId); return { row, media, area: areaOf(layout, media?.type, row.zone), seconds: itemSeconds(layout, media?.type, row.duration, media && lengths.get(media.id)) }; });
  const groups = areasOf(layout).map(area => ({ area, entries: entries.filter(e => e.area === area) }));
  const skipped = entries.filter(e => e.area === 'skipped');
  const loops = groups.map(g => loopOf(layout, g.entries.map(e => ({ type: e.media?.type, duration: e.row.duration, length: e.media && lengths.get(e.media.id) }))));
  const known = loops.filter((s): s is number => s !== undefined && s > 0);
  const total = known.length ? Math.max(...known) : undefined;
  const problem = rows.length ? layoutProblem(layout, entries.map(e => ({ type: e.media?.type, zone: e.row.zone }))) : undefined;
  const editable = (e: Entry) => e.media?.type === 'image' && timed && e.area !== 'skipped';

  // Screens that use this playlist, and how it stands.
  const users = existing ? state.screens.filter(s => s.playlistId === existing.id) : [];
  const status = existing ? playlistState(existing) : 'draft';
  const tone = dirty && status === 'live' ? playlistTone.changes : playlistTone[status];
  const badge = !existing ? words.newBadge : dirty && status === 'live' ? t.status.playlist.changes : t.status.playlist[status];
  const savedWhen = existing && (t.common.shortDate(existing.updatedAt) === t.common.shortDate(new Date())
    ? words.facts.saved(t.common.time(existing.updatedAt)) : words.facts.savedOn(t.common.shortDate(existing.updatedAt), t.common.time(existing.updatedAt)));
  const facts = !existing ? words.facts.fresh : [
    existing.publishedAt ? words.facts.onAir(existing.version, users.map(s => s.name)) : words.facts.never,
    savedWhen, dirty ? words.facts.unsaved : '',
  ].filter(Boolean).join(' · ');
  const working = busy || !!pending;

  // Vertical videos go to the side column by themselves, until someone picks a side for that item.
  const chosenByHand = useRef(new Set<number>());
  async function placeVertical(row: Row) {
    const media = find(row.mediaId);
    if (!media || !await isPortraitVideoFile(media) || chosenByHand.current.has(row.key)) return;
    setRows(current => current.map(it => it.key === row.key ? { ...it, zone: 'side' } : it));
  }
  function changeLayout(next: Layout) {
    setLayout(next);
    // A playlist saved without sides gets them when it first switches to this layout.
    if (next.type === 'dual-video' && layout.type !== 'dual-video' && !rows.some(row => row.zone)) rows.forEach(row => void placeVertical(row));
  }
  function toggle(media: Media) {
    if (rows.some(r => r.mediaId === media.id)) { setRows(current => current.filter(r => r.mediaId !== media.id)); return; }
    if (rows.length >= MAX_ITEMS) return;
    const row: Row = { mediaId: media.id, duration: DEFAULT_SECONDS, key: nextKey.current++ };
    setRows(current => [...current, row]); setErrors([]);
    void placeVertical(row);
  }
  function setDuration(key: number, value: string) {
    const duration = value === '' ? 0 : Math.round(Number(value));
    setRows(current => current.map(r => r.key === key ? { ...r, duration } : r));
  }
  function setZone(key: number, side: boolean) {
    chosenByHand.current.add(key);
    setRows(current => current.map(r => r.key === key ? { ...r, zone: side ? 'side' : undefined } : r));
  }

  /** Drops `key` onto `target` (or the end of `area`). Videos may cross between the two columns of the wide + vertical layout. */
  function place(key: number, area: ShownArea, target: number | null) {
    setRows(current => {
      const from = current.findIndex(r => r.key === key); if (from < 0) return current;
      const row = current[from]; const type = find(row.mediaId)?.type;
      let moved = row;
      if (areaOf(layout, type, row.zone) !== area) {
        if (layout.type !== 'dual-video' || type !== 'video') return current;
        chosenByHand.current.add(key); moved = { ...row, zone: area === 'side' ? 'side' : undefined };
      }
      const list = current.map(r => r.key === key ? moved : r);
      if (target !== null && target !== key) return arrayMove(list, from, list.findIndex(r => r.key === target));
      if (target === null) {
        const last = list.map((r, i) => ({ r, i })).filter(({ r }) => r.key !== key && areaOf(layout, find(r.mediaId)?.type, r.zone) === area).at(-1);
        return arrayMove(list, from, last ? (last.i > from ? last.i : last.i + 1) : list.length - 1);
      }
      return list;
    });
  }
  /** Arrow keys move an item one place within its area. */
  function nudge(entry: Entry, delta: -1 | 1) {
    const siblings = entries.filter(e => e.area === entry.area);
    const at = siblings.indexOf(entry); const other = siblings[at + delta];
    if (!other) return;
    setRows(current => arrayMove(current, current.findIndex(r => r.key === entry.row.key), current.findIndex(r => r.key === other.row.key)));
    setAnnouncement(words.moved(entry.media?.name || words.missing, at + delta + 1, siblings.length));
  }

  function revert() {
    setName(saved.name); setDescription(saved.description); setLayout(saved.layout);
    setRows(saved.items.map(item => ({ ...item, key: nextKey.current++ }))); setErrors([]); chosenByHand.current.clear();
  }
  function submit(publish: boolean) {
    const next: string[] = [];
    if (!name.trim()) next.push(words.errors.name);
    if (entries.some(e => editable(e) && !validSeconds(e.row.duration))) next.push(words.errors.duration);
    if (publish && !rows.length) next.push(words.errors.empty);
    else if (publish && problem) next.push(words.problems[problem]);
    setErrors(next);
    if (next.length) { if (!name.trim()) nameInput.current?.focus(); return; }
    // Durations the layout hides still have to be valid for the server.
    const items = stripItems(rows.map(r => validSeconds(r.duration) ? r : { ...r, duration: DEFAULT_SECONDS }));
    setPending(publish ? 'publish' : 'draft');
    save({ type: 'savePlaylist', id: existing?.id, name: name.trim(), description, layout, items }, publish).catch(() => {}).finally(() => setPending(null));
  }

  return <div className="flex h-svh min-h-0 flex-col bg-card">
    {/* Focus mode: its own 56 px bar instead of the console's sidebar and top bar. */}
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-card px-3 md:gap-3 md:px-6">
      <Button variant="ghost" size="sm" onClick={requestClose} aria-label={words.backLabel} className="px-2 text-ink-2"><ChevronLeft className="size-4" strokeWidth={1.75}/><span className="hidden sm:inline">{words.back}</span></Button>
      <Separator orientation="vertical" className="h-5"/>
      <Input ref={nameInput} value={name} onChange={e => { setName(e.target.value); setErrors([]); }} maxLength={80} aria-label={words.name} placeholder={words.namePlaceholder}
        aria-invalid={errors.includes(words.errors.name) || undefined} autoFocus={!existing}
        className="h-8 w-40 min-w-0 shrink border-transparent bg-transparent px-2 text-[15px] font-semibold shadow-none field-sizing-content hover:border-input sm:w-auto sm:min-w-32 sm:max-w-64"/>
      <StatusBadge tone={tone} className="hidden md:inline-flex">{badge}</StatusBadge>
      <p className="hidden min-w-0 flex-1 truncate text-[13px] text-muted-foreground xl:block">{facts}</p>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Button variant="outline" className="hidden lg:inline-flex" disabled={!dirty || working} onClick={revert}>{words.revert}</Button>
        <Button variant="outline" disabled={working || (!!existing && !dirty)} onClick={() => submit(false)} aria-label={words.saveDraft}>
          {pending === 'draft' ? <Loader2 className="animate-spin"/> : <Save className="sm:hidden" strokeWidth={1.75}/>}<span className="hidden sm:inline">{words.saveDraft}</span>
        </Button>
        <Button disabled={working} onClick={() => submit(true)}>
          {pending === 'publish' ? <Loader2 className="animate-spin"/> : <Radio strokeWidth={1.75}/>}
          <span className="hidden sm:inline">{words.publishOn(users.length)}</span><span className="sm:hidden">{words.publishShort}</span>
        </Button>
      </div>
    </header>
    {!!errors.length && <div role="alert" className="shrink-0 border-b border-review/20 bg-review-tint px-4 py-2 text-[13px] text-review-ink md:px-6">{errors.join(' ')}</div>}

    {/* Three panes split by hairlines: layout | preview and playing order | media. Each section opens with a mono caps label. */}
    <div className="min-h-0 flex-1 overflow-y-auto lg:flex lg:overflow-hidden">
      <aside className="border-b border-line lg:w-[272px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0">
        <div className="p-5"><LayoutPicker value={layout} onChange={changeLayout}/></div>
        <div className="border-t border-line p-5">
          <FormField label={<span className={CAPS}>{words.description}</span>} htmlFor="playlist-description" hint={words.descriptionHint}>
            <Textarea id="playlist-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={240} placeholder={words.descriptionPlaceholder} className="min-h-16"/>
          </FormField>
        </div>
      </aside>

      <main className="min-w-0 flex-1 lg:overflow-y-auto">
        <Stage layout={layout} groups={groups} total={total} defaultPortrait={!!users.length && users.every(s => isPortrait(s.manifest?.orientation || s.orientation))}/>
        <section aria-labelledby="order-title" className="border-t border-line p-5 md:p-6 xl:px-8">
          <PaneLabel id="order-title" aside={!!rows.length && <p className="text-[13px] text-muted-foreground">{groups.length > 1 ? words.orderHintAreas : words.orderHint}</p>}>{words.order}</PaneLabel>
          <div className="space-y-6">
            {!rows.length ? <p className="border border-dashed border-line-strong px-4 py-8 text-center text-[13px] text-muted-foreground">{words.orderEmpty}</p>
              : groups.map((group, i) => <AreaRow key={group.area} area={group.area} title={words.areas[group.area]} loop={loops[i]} timed={timed} entries={group.entries} layout={layout}
                place={place} nudge={nudge} remove={key => setRows(current => current.filter(r => r.key !== key))} setDuration={setDuration} setZone={setZone}
                invalid={errors.includes(words.errors.duration)} add={() => library.current?.focus(group.area === 'video' || group.area === 'side' ? 'video' : group.area === 'images' ? 'image' : undefined)}/>)}
            {!!skipped.length && <AreaRow area="skipped" title={words.areas.skipped} timed={false} entries={skipped} layout={layout} place={() => {}} nudge={() => {}}
              remove={key => setRows(current => current.filter(r => r.key !== key))} setDuration={setDuration} setZone={setZone} invalid={false}/>}
            {problem && <p className="rounded-md border border-review/20 bg-review-tint px-4 py-3 text-[13px] text-review-ink">{words.problems[problem]} {words.problemHint}</p>}
          </div>
        </section>
        <p className="sr-only" aria-live="polite">{announcement}</p>
      </main>

      <LibraryPane ref={library} media={state.media} rows={rows} toggle={toggle} upload={() => setUploadOpen(true)}/>
    </div>

    <Dialog open={guard.open} onOpenChange={open => { if (!open) guard.keep(); }}>
      <DialogContent showCloseButton={false}>
        <DialogHeader><DialogTitle>{words.discard.title}</DialogTitle><DialogDescription>{words.discard.text}</DialogDescription></DialogHeader>
        <DialogFooter><Button variant="outline" onClick={guard.keep}>{words.discard.keep}</Button><Button variant="destructive" onClick={guard.discard}>{words.discard.leave}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    {uploader(uploadOpen, () => setUploadOpen(false))}
  </div>;
}

// ---- Preview ------------------------------------------------------------------------------------------------------

type Group = { area: ShownArea; entries: Entry[] };

/** The item an area shows `at` seconds into its loop. */
function current(entries: Entry[], at: number) {
  const shown = entries.filter(e => e.media);
  const length = (e: Entry) => e.seconds ?? FALLBACK_SECONDS;
  const loop = shown.reduce((sum, e) => sum + length(e), 0);
  if (!loop) return shown[0];
  let left = at % loop;
  for (const e of shown) { if (left < length(e)) return e; left -= length(e); }
  return shown[0];
}

/** "Anteprima sulla TV": the chosen layout with the real thumbnails, and a strip that plays one loop. */
function Stage({ layout, groups, total, defaultPortrait }: { layout: Layout; groups: Group[]; total?: number; defaultPortrait: boolean }) {
  const [portrait, setPortrait] = useState(defaultPortrait);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!playing || !total) return;
    const timer = setInterval(() => setAt(a => (a + TICK_MS / 1000) % total), TICK_MS);
    return () => clearInterval(timer);
  }, [playing, total]);
  const position = total ? Math.min(at, total) : 0;
  return <section aria-labelledby="preview-title" className="p-5 md:p-6 xl:px-8">
    <PaneLabel id="preview-title" aside={<Tabs value={portrait ? 'portrait' : 'landscape'} onValueChange={value => setPortrait(value === 'portrait')}>
      <TabsList aria-label={words.previewShape}><TabsTrigger value="landscape">{words.landscape}</TabsTrigger><TabsTrigger value="portrait">{words.portrait}</TabsTrigger></TabsList>
    </Tabs>}>{words.preview}</PaneLabel>
    <div className={cn('mx-auto', portrait ? 'w-full max-w-[260px]' : 'w-full max-w-[880px]')}>
      <LayoutPreview layout={layout} groups={groups} at={position} portrait={portrait}/>
    </div>
    <div className={cn('mx-auto mt-4 flex items-center gap-3', portrait ? 'max-w-[360px]' : 'max-w-[880px]')}>
      <Button variant="outline" size="icon-sm" disabled={!total} aria-label={playing ? words.pause : words.play} aria-pressed={playing} onClick={() => setPlaying(p => !p)}>
        {playing ? <Pause className="text-primary" strokeWidth={1.75}/> : <Play className="text-primary" strokeWidth={1.75}/>}
      </Button>
      <Progress value={total ? (position / total) * 100 : 0} aria-label={words.preview} className="min-w-0 flex-1 [&_[data-slot=progress-indicator]]:transition-none"/>
      <span className="shrink-0 font-mono text-[13px] text-muted-foreground tnum">{total ? `${t.playlists.clock(position)} / ${t.playlists.clock(total)}` : '–'}</span>
    </div>
  </section>;
}

function Fill({ entry, area }: { entry?: Entry; area: ShownArea }) {
  if (entry?.media) return <div className="relative h-full w-full overflow-hidden"><MediaThumb key={entry.media.id} item={entry.media}/></div>;
  const Icon = area === 'images' ? ImageIcon : Film;
  return <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-white/[0.04] p-2 text-center text-[11px] text-white/45">
    <Icon className="size-5" strokeWidth={1.75}/><span className="hidden sm:block">{words.areas[area]}</span>
  </div>;
}

/** The layout drawn at the TV's shape, each area showing the item it plays at that moment. */
function LayoutPreview({ layout, groups, at, portrait }: { layout: Layout; groups: Group[]; at: number; portrait: boolean }) {
  const group = (area: ShownArea) => groups.find(g => g.area === area)?.entries || [];
  const across = layout.type === 'video-left' || layout.type === 'video-right';
  const pictures = (entries: Entry[]) => {
    // Scrolling pictures show as a row (or column) of the first few; one-at-a-time pictures change with the clock.
    if (timedImages(layout) || layout.type === 'only-image') return <Fill entry={current(entries, at)} area="images"/>;
    const first = entries.filter(e => e.media).slice(0, 3);
    if (!first.length) return <Fill area="images"/>;
    return <div className={cn('flex h-full w-full gap-[2px]', across || portrait ? 'flex-col' : 'flex-row')}>{first.map(e => <div key={e.row.key} className="min-h-0 min-w-0 flex-1"><Fill entry={e} area="images"/></div>)}</div>;
  };
  const basis = videoBasis(layout);
  let body: ReactNode;
  if (layout.type === 'fullscreen') body = <Fill entry={current(group('all'), at)} area="all"/>;
  else if (layout.type === 'only-video') body = <Fill entry={current(group('video'), at)} area="video"/>;
  else if (layout.type === 'only-image' || layout.type === 'carousel') body = pictures(group('images'));
  else if (layout.type === 'dual-video') body = <>
    <div className="min-h-0 min-w-0 flex-1"><Fill entry={current(group('main'), at)} area="main"/></div>
    <div className="min-h-0 min-w-0" style={{ flex: `0 0 ${PORTRAIT_PERCENT}%` }}><Fill entry={current(group('side'), at)} area="side"/></div>
  </>;
  else body = <>
    <div className="min-h-0 min-w-0" style={{ flex: `0 0 ${basis}%` }}><Fill entry={current(group('video'), at)} area="video"/></div>
    <div className="min-h-0 min-w-0 flex-1">{pictures(group('images'))}</div>
  </>;
  return <div className={cn('flex overflow-hidden rounded-[4px] bg-[#0B0B10] ring-1 ring-ink/80', portrait ? 'aspect-[9/16]' : 'aspect-video', DIRECTION[layout.type])}>{body}</div>;
}

// ---- Playing order ------------------------------------------------------------------------------------------------

function AreaRow({ area, title, loop, timed, entries, layout, place, nudge, remove, setDuration, setZone, invalid, add }: {
  area: Area; title: string; loop?: number; timed: boolean; entries: Entry[]; layout: Layout; invalid: boolean;
  place: (key: number, area: ShownArea, target: number | null) => void; nudge: (entry: Entry, delta: -1 | 1) => void; remove: (key: number) => void;
  setDuration: (key: number, value: string) => void; setZone: (key: number, side: boolean) => void; add?: () => void;
}) {
  const [over, setOver] = useState(false);
  const shown = area !== 'skipped';
  const scrolling = shown && area !== 'video' && area !== 'side' && !timed && entries.some(e => e.media?.type === 'image');
  const drop = (event: React.DragEvent, target: number | null) => {
    event.preventDefault(); event.stopPropagation(); setOver(false);
    const key = Number(event.dataTransfer.getData('text/plain'));
    if (shown && Number.isFinite(key)) place(key, area, target);
  };
  return <section aria-label={title} onDragOver={shown ? e => { e.preventDefault(); setOver(true); } : undefined} onDragLeave={() => setOver(false)} onDrop={shown ? e => drop(e, null) : undefined}>
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h3 className={cn('text-[13px] font-medium leading-5', !shown && 'text-muted-foreground')}>{title}</h3>
      {shown && <span className="text-[13px] text-muted-foreground tnum">{scrolling ? words.scrolling : loop ? words.loop(loop) : entries.length ? words.loopUnknown : ''}</span>}
    </div>
    {/* Ruled rows: one hairline box, a line between items, the drop target lights up while something is dragged over it. */}
    {(!!entries.length || add) && <ul className={cn('divide-y divide-line border border-line', over && 'border-primary bg-accent-soft/50')}>
      {entries.map((entry, index) => <Chip key={entry.row.key} entry={entry} position={index + 1} layout={layout} timed={timed} invalid={invalid} draggable={shown}
        drop={e => drop(e, entry.row.key)} nudge={delta => nudge(entry, delta)} remove={() => remove(entry.row.key)}
        setDuration={value => setDuration(entry.row.key, value)} setZone={side => setZone(entry.row.key, side)}/>)}
      {add && <li><Button variant="ghost" onClick={add} className="h-11 w-full justify-start gap-2 rounded-none px-3 font-normal text-muted-foreground hover:text-ink focus-visible:-outline-offset-2"><Plus strokeWidth={1.75}/>{words.addTo(title)}</Button></li>}
    </ul>}
    {shown && !entries.length && !add && <p className="text-[13px] text-muted-foreground">{words.areaEmpty}</p>}
  </section>;
}

function Chip({ entry, position, layout, timed, invalid, draggable, drop, nudge, remove, setDuration, setZone }: {
  entry: Entry; position: number; layout: Layout; timed: boolean; invalid: boolean; draggable: boolean;
  drop: (event: React.DragEvent) => void; nudge: (delta: -1 | 1) => void; remove: () => void; setDuration: (value: string) => void; setZone: (side: boolean) => void;
}) {
  const handle = useRef<HTMLButtonElement>(null);
  const { row, media, area } = entry;
  const label = media?.name || words.missing;
  const editable = media?.type === 'image' && timed && area !== 'skipped';
  const bad = editable && !validSeconds(row.duration);
  const dual = layout.type === 'dual-video' && media?.type === 'video';
  return <li draggable={draggable} onDragStart={e => { e.dataTransfer.setData('text/plain', String(row.key)); e.dataTransfer.effectAllowed = 'move'; }}
    onDragOver={draggable ? e => e.preventDefault() : undefined} onDrop={draggable ? drop : undefined}
    className={cn('flex min-w-0 items-center gap-2 px-2 py-2 sm:gap-3 sm:pr-3', area === 'skipped' && 'bg-soft opacity-70')}>
    {draggable && <Button ref={handle} variant="ghost" size="icon-xs" aria-label={words.move(label)} className="cursor-grab text-muted-ink active:cursor-grabbing"
      onKeyDown={e => {
        const delta = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
        if (!delta) return;
        e.preventDefault(); nudge(delta);
        // The item moves in the list, so give focus back to its handle once it has.
        requestAnimationFrame(() => handle.current?.focus());
      }}><GripVertical strokeWidth={1.75}/></Button>}
    <span aria-hidden className={cn('hidden w-5 shrink-0 text-right font-mono text-[11px] text-muted-ink tnum sm:block', !draggable && 'ml-1')}>{String(position).padStart(2, '0')}</span>
    <div className="relative aspect-video w-16 shrink-0 overflow-hidden rounded-[4px] bg-soft ring-1 ring-line">{media && <MediaThumb item={media}/>}</div>
    <div className="min-w-0 flex-1">
      <p className="truncate text-[13px] font-medium leading-[18px]" title={label}>{label}</p>
      <div className="mt-1 flex h-7 items-center gap-1.5 text-[13px] text-muted-foreground tnum">
        {editable ? <>
          <Input type="number" inputMode="numeric" min={3} max={3600} value={row.duration || ''} onChange={e => setDuration(e.target.value)} aria-label={words.durationLabel(label)}
            aria-invalid={(invalid && bad) || undefined} className="h-7 w-16 px-2 text-[13px]"/><span>{words.unit}</span>
        </> : area === 'skipped' ? words.skipped
          : media?.type === 'image' ? words.inCarousel
          : entry.seconds ? t.playlists.seconds(entry.seconds) : words.video}
      </div>
    </div>
    <div className="flex shrink-0 items-center gap-0.5">
      {dual && <Button variant="ghost" size="icon-xs" aria-label={row.zone ? words.toMain(label) : words.toSide(label)} title={row.zone ? words.toMain(label) : words.toSide(label)} onClick={() => setZone(!row.zone)}><ArrowLeftRight strokeWidth={1.75}/></Button>}
      <Button variant="ghost" size="icon-xs" aria-label={words.removeItem(label)} onClick={remove}><X strokeWidth={1.75}/></Button>
    </div>
  </li>;
}

// ---- Library --------------------------------------------------------------------------------------------------------

type Kind = 'all' | Media['type'];

function LibraryPane({ ref, media, rows, toggle, upload }: { ref: React.Ref<{ focus: (type?: Media['type']) => void }>; media: Media[]; rows: Row[]; toggle: (media: Media) => void; upload: () => void }) {
  const [query, setQuery] = useState(''); const [kind, setKind] = useState<Kind>('all');
  const search = useRef<HTMLInputElement>(null); const pane = useRef<HTMLElement>(null);
  // The "+" tiles in the playing order bring you here, filtered to what that area takes.
  useImperativeHandle(ref, () => ({ focus: (type?: Media['type']) => { setKind(type || 'all'); pane.current?.scrollIntoView({ block: 'nearest' }); search.current?.focus(); } }), []);
  const q = query.trim().toLowerCase();
  const shown = media.filter(m => (kind === 'all' || m.type === kind) && (!q || m.name.toLowerCase().includes(q)));
  const full = rows.length >= MAX_ITEMS;
  return <aside ref={pane} aria-labelledby="library-title" className="border-t border-line p-5 lg:w-[264px] lg:shrink-0 lg:overflow-y-auto lg:border-t-0 lg:border-l">
    <PaneLabel id="library-title" aside={<Button variant="outline" size="sm" onClick={upload}><Upload strokeWidth={1.75}/>{words.upload}</Button>}>{words.library}</PaneLabel>
    <div className="relative">
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" strokeWidth={1.75}/>
      <Input ref={search} type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={words.search} aria-label={words.search} className="pl-8"/>
    </div>
    <Tabs value={kind} onValueChange={value => setKind(value as Kind)} className="mt-3">
      <TabsList aria-label={words.typeLabel} className="w-full">{(['all', 'image', 'video'] as const).map(k => <TabsTrigger key={k} value={k}>{words.types[k]}</TabsTrigger>)}</TabsList>
    </Tabs>
    {full && <p className="mt-3 text-[13px] text-muted-foreground">{words.full}</p>}
    {!media.length ? <p className="mt-4 text-[13px] text-muted-foreground">{words.libraryEmpty}</p>
      : !shown.length ? <p className="mt-4 text-[13px] text-muted-foreground">{words.noResults}</p>
      // A ruled grid: each cell draws its right and bottom line, the list draws the top and left, so a short last row stays clean.
      : <ul className="mt-4 grid grid-cols-2 border-t border-l border-line sm:grid-cols-4 lg:grid-cols-2">{shown.map(item => { const selected = rows.some(r => r.mediaId === item.id); return <li key={item.id} className="min-w-0 border-r border-b border-line">
        <Button variant="ghost" aria-pressed={selected} aria-label={selected ? words.take(item.name) : words.add(item.name)} disabled={!selected && full} onClick={() => toggle(item)}
          className={cn('h-auto w-full min-w-0 flex-col items-stretch gap-1.5 rounded-none p-2 text-left font-normal whitespace-normal hover:bg-soft focus-visible:-outline-offset-2', selected && 'bg-accent-soft hover:bg-accent-soft')}>
          <span className={cn('relative block aspect-video overflow-hidden rounded-[4px] ring-1 ring-line', selected && 'ring-2 ring-primary')}>
            <MediaThumb item={item} showDuration/>
            <span aria-hidden className={cn('absolute top-1.5 right-1.5 flex size-5 items-center justify-center rounded-full shadow-sm', selected ? 'bg-primary text-primary-foreground' : 'bg-white/95 text-ink')}>
              {selected ? <Check className="size-3" strokeWidth={2.5}/> : <Plus className="size-3" strokeWidth={2.25}/>}
            </span>
          </span>
          <span className="truncate text-[13px] leading-[18px]" title={item.name}>{item.name}</span>
        </Button>
      </li>; })}</ul>}
  </aside>;
}

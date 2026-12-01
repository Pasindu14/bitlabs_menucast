'use client';
import { useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowLeftRight, ArrowUp, Loader2, Plus, Radio, UploadCloud, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { plural } from '@/lib/status';
import { defaultLayout, needsVideo, type AppState, type Layout, type Playlist, type PlaylistItem } from '@/lib/types';
import { DiscardDialog, useDiscardGuard } from './discard-dialog';
import { FormField } from './form-field';
import { LayoutPicker } from './layout-picker';
import { isPortraitVideoFile, MediaThumb } from './media-thumb';

const DEFAULT_SECONDS = 12;
const MAX_ITEMS = 100;
/** `key` keeps a row's identity (and its thumbnail) while it moves. */
type Row = PlaylistItem & { key: number };
const strip = (rows: Row[]) => rows.map(({ mediaId, duration, zone }): PlaylistItem => zone ? { mediaId, duration, zone } : { mediaId, duration });

export type PlaylistDraft = { type: 'savePlaylist'; id?: string; name: string; description: string; layout: Layout; items: PlaylistItem[] };

export function PlaylistDialog({ playlist, state, busy, close, save, uploader }: { playlist: Playlist | 'new'; state: AppState; busy: boolean; close: () => void; save: (value: PlaylistDraft, publish: boolean) => Promise<void>; uploader: (open: boolean, close: () => void) => ReactNode }) {
  const existing = playlist === 'new' ? null : playlist;
  const [initial] = useState(() => ({ name: existing?.name || '', description: existing?.description || '', layout: existing?.layout || defaultLayout, rows: (existing?.items || []).map((item, key) => ({ ...item, key })) }));
  const [name, setName] = useState(initial.name); const [description, setDescription] = useState(initial.description); const [layout, setLayout] = useState<Layout>(initial.layout); const [rows, setRows] = useState<Row[]>(initial.rows); const [errors, setErrors] = useState<Record<string, string>>({});
  const nextKey = useRef(initial.rows.length);
  const publishRequested = useRef(false);
  const [publishing, setPublishing] = useState(false); const [uploadOpen, setUploadOpen] = useState(false);
  const dirty = JSON.stringify([name, description, layout, strip(rows)]) !== JSON.stringify([initial.name, initial.description, initial.layout, strip(initial.rows)]);
  const { requestClose, guard } = useDiscardGuard(dirty, close);
  const dual = layout.type === 'dual-video';
  const timed = layout.type !== 'only-video' && (layout.type === 'fullscreen' || layout.type === 'only-image' || dual || layout.carousel === 'slide');
  const find = (id: string) => state.media.find(m => m.id === id);
  const badDuration = (row: Row) => find(row.mediaId)?.type === 'image' && !(row.duration >= 3 && row.duration <= 3600);

  const skipped = (type?: 'image' | 'video') => type === 'video' ? layout.type === 'carousel' || layout.type === 'only-image' : layout.type === 'only-video';
  const shown = rows.filter(row => !skipped(find(row.mediaId)?.type));
  const videos = shown.filter(row => find(row.mediaId)?.type === 'video').length;
  const seconds = shown.filter(row => find(row.mediaId)?.type === 'image').reduce((sum, row) => sum + row.duration, 0);
  const summary = [plural(rows.length, 'item'), timed && seconds ? `${seconds}s of images` : '', videos ? plural(videos, 'video') : ''].filter(Boolean).join(' · ');

  function move(index: number, delta: number) { const next = [...rows]; [next[index], next[index + delta]] = [next[index + delta], next[index]]; setRows(next); }
  // Vertical videos move to the right side by themselves, until someone picks a side for that row.
  const chosenByHand = useRef(new Set<number>());
  async function placeVertical(row: Row) {
    const media = find(row.mediaId);
    if (!media || !await isPortraitVideoFile(media) || chosenByHand.current.has(row.key)) return;
    setRows(current => current.map(it => it.key === row.key ? { ...it, zone: 'side' } : it));
  }
  function add(mediaId: string) {
    const row: Row = { mediaId, duration: DEFAULT_SECONDS, key: nextKey.current++ };
    setRows(current => [...current, row]); setErrors(v => ({ ...v, items: '' }));
    void placeVertical(row);
  }
  function changeLayout(next: Layout) {
    setLayout(next);
    // A playlist saved without sides gets them when it first switches to this layout.
    if (next.type === 'dual-video' && !dual && !rows.some(row => row.zone)) rows.forEach(row => void placeVertical(row));
  }
  function toggleSide(index: number) {
    chosenByHand.current.add(rows[index].key);
    setRows(rows.map((row, i) => i === index ? { ...row, zone: row.zone ? undefined : 'side' } : row));
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const publish = publishRequested.current; publishRequested.current = false; setPublishing(publish);
    const next: Record<string, string> = {};
    if (!name.trim()) next.name = 'Give this playlist a name.';
    if (timed && rows.some(badDuration)) next.items = 'Each image needs a duration between 3 and 3600 seconds.';
    else if (publish && !rows.length) next.items = 'Add at least one item before publishing.';
    setErrors(next); if (Object.values(next).some(Boolean)) return;
    void save({ type: 'savePlaylist', id: existing?.id, name, description, layout, items: strip(rows) }, publish).catch(() => {});
  }

  return <Dialog open onOpenChange={open => { if (!open) requestClose(); }}><DialogContent className="sm:max-w-2xl">
    <DialogHeader><DialogTitle>{existing ? 'Make your playlist shine' : 'Start a new playlist'}</DialogTitle><DialogDescription>Choose a layout and set your sequence. Videos play in full. Screens change only when you publish.</DialogDescription></DialogHeader>
    <form noValidate className="min-w-0 space-y-4" onSubmit={submit}>
      <FormField label="Playlist name" htmlFor="playlist-name" error={errors.name}><Input id="playlist-name" value={name} aria-invalid={!!errors.name} onChange={e => { setName(e.target.value); setErrors(v => ({ ...v, name: '' })); }} maxLength={80} placeholder="e.g. The lunch lineup"/></FormField>
      <div className="grid gap-2"><Label htmlFor="playlist-description">Description</Label><Textarea id="playlist-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={240} placeholder="A note about this playlist" className="min-h-16"/></div>
      <Separator/>
      <LayoutPicker value={layout} onChange={changeLayout}/>
      <Separator/>
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3"><Label>Playing order</Label><span className="text-xs tabular-nums text-muted-foreground" aria-live="polite">{summary}</span></div>
        {!rows.length && <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">Tap a photo or video below to add it.</p>}
        {rows.map((row, index) => { const media = find(row.mediaId); return <div key={row.key} className="flex flex-wrap items-center justify-end gap-2 rounded-lg border p-2 animate-in fade-in-0 slide-in-from-bottom-1 duration-200 sm:gap-3">
          <span className="w-4 text-center text-xs tabular-nums text-muted-foreground">{index + 1}</span>
          <div className="aspect-video w-14 shrink-0 overflow-hidden rounded sm:w-16">{media && <MediaThumb item={media}/>}</div>
          <span className="min-w-0 flex-1 basis-24 truncate text-xs font-medium">{media?.name || 'Missing media'}</span>
          {dual && media?.type === 'video' ? <Button type="button" size="sm" variant={row.zone ? 'secondary' : 'outline'} aria-label={`Item ${index + 1} plays on the ${row.zone ? 'right' : 'left'} side. Switch sides`} onClick={() => toggleSide(index)}><ArrowLeftRight/>{row.zone ? 'Right side' : 'Left side'}</Button>
            : media && skipped(media.type) ? <Badge variant="outline" className="text-xs">Not shown</Badge>
            : media?.type === 'image' && !timed ? <Badge variant="secondary" className="text-xs">In carousel</Badge>
            : media?.type === 'image' ? <div className="flex items-center gap-1"><Input aria-label={`Duration for item ${index + 1}`} type="number" inputMode="numeric" min={3} max={3600} aria-invalid={!!errors.items && badDuration(row)} value={row.duration} onChange={e => setRows(rows.map((it, i) => i === index ? { ...it, duration: Number(e.target.value) } : it))} className="h-8 w-16 text-xs"/><span className="text-xs text-muted-foreground">sec</span></div>
            : <Badge variant="secondary" className="text-xs">{needsVideo(layout.type) ? 'Video area' : 'Full video'}</Badge>}
          <div className="flex">
            <Button type="button" size="icon" variant="ghost" disabled={index === 0} aria-label={`Move item ${index + 1} up`} onClick={() => move(index, -1)}><ArrowUp/></Button>
            <Button type="button" size="icon" variant="ghost" disabled={index === rows.length - 1} aria-label={`Move item ${index + 1} down`} onClick={() => move(index, 1)}><ArrowDown/></Button>
            <Button type="button" size="icon" variant="ghost" aria-label={`Remove item ${index + 1}`} onClick={() => setRows(rows.filter((_, i) => i !== index))}><X/></Button>
          </div>
        </div>; })}
      </div>
      {dual && !!rows.length && !rows.some(row => row.zone && find(row.mediaId)?.type === 'video') && <p className="text-xs text-amber-700">Set at least one video to “Right side”.</p>}
      {errors.items && <Alert variant="destructive"><AlertDescription>{errors.items}</AlertDescription></Alert>}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3"><Label>Add from your library</Label><Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setUploadOpen(true)}><UploadCloud/>Upload new</Button></div>
        {state.media.length ? <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto p-0.5 sm:grid-cols-4">{state.media.map(media => { const used = rows.filter(r => r.mediaId === media.id).length; return <Button key={media.id} type="button" variant="outline" disabled={rows.length >= MAX_ITEMS} onClick={() => add(media.id)} aria-label={`Add ${media.name}${used ? `, added ${plural(used, 'time')}` : ''}`} className="group h-auto min-w-0 flex-col items-stretch gap-1.5 p-1.5">
          <span className="relative block aspect-video w-full overflow-hidden rounded">
            <MediaThumb item={media}/>
            <span className={`absolute right-1 top-1 flex size-5 items-center justify-center rounded-full text-xs font-semibold tabular-nums shadow-sm ${used ? 'bg-primary text-primary-foreground' : 'bg-white/90 text-stone-700'}`}>{used || <Plus className="size-3"/>}</span>
          </span>
          <span className="truncate text-left text-xs font-normal">{media.name}</span>
        </Button>; })}</div> : <p className="text-xs text-muted-foreground">Your library is empty. Upload a photo or video to begin.</p>}
      </div>
      {/* On phones the two quieter actions share a row, leaving more room to build. */}
      <DialogFooter className="grid grid-cols-2 sm:flex [&>:last-child]:order-first [&>:last-child]:col-span-2 sm:[&>:last-child]:order-none">
        <Button type="button" variant="outline" onClick={requestClose}>Cancel</Button>
        <Button type="submit" variant="outline" disabled={busy}>{busy && !publishing && <Loader2 className="animate-spin"/>}Save draft</Button>
        <Button type="submit" disabled={busy} onClick={() => { publishRequested.current = true; }}>{busy && publishing ? <Loader2 className="animate-spin"/> : <Radio/>}{busy && publishing ? 'Publishing…' : 'Save and publish'}</Button>
      </DialogFooter>
    </form>
    <DiscardDialog {...guard}/>
    {uploader(uploadOpen, () => setUploadOpen(false))}
  </DialogContent></Dialog>;
}

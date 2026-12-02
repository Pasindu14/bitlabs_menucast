'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Check, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { adminFetch, selectedRestaurant } from '@/lib/admin-client';
import { buzz } from '@/lib/haptics';
import { mimeOf, uploadProblem } from '@/lib/status';
import { RESTAURANT_HEADER } from '@/lib/types';
import { t } from '@/i18n';
import { cn } from 'cn';

const copy = t.media;
/** What the file picker offers. uploadProblem() is still the rule for dropped files. */
export const UPLOAD_ACCEPT = 'image/jpeg,image/png,image/webp,video/mp4,video/webm';

export type UploadPhase = 'queued' | 'sending' | 'checking' | 'done' | 'failed';
export type UploadItem = { key: string; file: File; phase: UploadPhase; loaded: number; problem?: string };
export type Uploads = ReturnType<typeof useUploads>;

class Cancelled extends Error {}

const post = async (url: string, body: unknown, restaurant: string) => {
  const response = await adminFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, restaurant);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || copy.result.failed);
  return data;
};

/** XMLHttpRequest, because fetch cannot report upload progress. */
function transfer(xhr: XMLHttpRequest, body: XMLHttpRequestBodyInit, onProgress: (loaded: number) => void) {
  return new Promise<void>((resolve, reject) => {
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status < 400) { resolve(); return; }
      let message = xhr.status === 413 ? copy.result.limit : copy.result.failed;
      try { const parsed = JSON.parse(xhr.responseText); message = parsed.error || parsed.message || message; } catch { /* not JSON */ }
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error(copy.result.interrupted));
    xhr.onabort = () => reject(new Cancelled(copy.result.cancelled));
    xhr.send(body);
  });
}

let sequence = 0;

/**
 * One upload queue: files go one at a time, each with its own progress, and a file that fails
 * never stops the others. The upload dialog and the Contenuti drop zone both use it.
 */
export function useUploads({ mode, refresh }: { mode?: 'local' | 'cloud'; refresh: () => Promise<unknown> }) {
  // The ref is the truth (the upload loop reads it between awaits); state mirrors it for rendering.
  const itemsRef = useRef<UploadItem[]>([]);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [running, setRunning] = useState(false);
  const runningRef = useRef(false); const cancelledRef = useRef(false); const xhrRef = useRef<XMLHttpRequest | null>(null);

  const commit = useCallback((change: (items: UploadItem[]) => UploadItem[]) => { itemsRef.current = change(itemsRef.current); setItems(itemsRef.current); }, []);
  const patch = useCallback((key: string, next: Partial<UploadItem>) => commit(list => list.map(item => item.key === key ? { ...item, ...next } : item)), [commit]);

  // Leaving the page mid-upload would lose the file being sent.
  useEffect(() => {
    if (!running) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [running]);

  /** Files the TVs cannot show are listed straight away with the reason, and never sent. */
  const add = useCallback((incoming: FileList | File[] | null) => {
    if (!incoming) return;
    const next = Array.from(incoming).map<UploadItem>(file => {
      const problem = uploadProblem(file);
      return { key: `upload-${++sequence}`, file, phase: problem ? 'failed' : 'queued', loaded: 0, problem };
    });
    commit(list => [...list, ...next]);
  }, [commit]);

  async function send(item: UploadItem, restaurant: string) {
    const { file } = item;
    const xhr = new XMLHttpRequest(); xhrRef.current = xhr;
    const report = (fraction: number) => patch(item.key, fraction >= 1 ? { loaded: file.size, phase: 'checking' } : { loaded: Math.round(file.size * fraction) });
    if (mode === 'cloud') {
      // Cloud files go straight to private Storage, so host request limits never apply to videos.
      const target = await post('/api/admin/upload/init', { size: file.size, mime: mimeOf(file) }, restaurant);
      if (cancelledRef.current) throw new Cancelled(copy.result.cancelled);
      xhr.open('PUT', target.signedUrl);
      xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!); xhr.setRequestHeader('Content-Type', mimeOf(file)); xhr.setRequestHeader('x-upsert', 'false'); xhr.setRequestHeader('Cache-Control', 'max-age=31536000');
      await transfer(xhr, file, report);
      patch(item.key, { loaded: file.size, phase: 'checking' });
      await post('/api/admin/upload/complete', { id: target.id, name: file.name }, restaurant);
    } else {
      const form = new FormData(); form.append('file', file);
      xhr.open('POST', '/api/admin/upload'); if (restaurant) xhr.setRequestHeader(RESTAURANT_HEADER, restaurant);
      await transfer(xhr, form, report);
    }
  }

  /** Sends every queued file. Files added while it runs join the same run. Returns how it went. */
  async function start() {
    if (runningRef.current) return { done: 0, failed: 0, cancelled: false };
    runningRef.current = true; cancelledRef.current = false; setRunning(true);
    const restaurant = selectedRestaurant();
    let done = 0, failed = 0;
    try {
      for (let item = itemsRef.current.find(i => i.phase === 'queued'); item && !cancelledRef.current; item = itemsRef.current.find(i => i.phase === 'queued')) {
        patch(item.key, { phase: 'sending', loaded: 0, problem: undefined });
        try { await send(item, restaurant); patch(item.key, { phase: 'done', loaded: item.file.size }); done++; }
        catch (error) {
          if (error instanceof Cancelled || cancelledRef.current) { patch(item.key, { phase: 'queued', loaded: 0 }); break; }
          patch(item.key, { phase: 'failed', problem: (error as Error).message || copy.result.failed }); failed++;
        }
      }
    } finally { xhrRef.current = null; runningRef.current = false; setRunning(false); }
    if (done || failed) await refresh().catch(() => {});
    if (done) buzz();
    if (done && !failed) toast.success(copy.result.ready(done));
    else if (failed) toast.error(copy.result.someFailed(failed));
    return { done, failed, cancelled: cancelledRef.current };
  }

  /** Stops after the current file. `drop` also forgets the files still waiting. */
  const cancel = useCallback((drop = false) => {
    cancelledRef.current = true; xhrRef.current?.abort();
    if (drop) commit(list => list.filter(item => item.phase !== 'queued'));
  }, [commit]);

  const discard = useCallback((key: string) => commit(list => list.filter(item => item.key !== key || item.phase === 'sending' || item.phase === 'checking')), [commit]);
  const clearFinished = useCallback(() => commit(list => list.filter(item => item.phase !== 'done' && item.phase !== 'failed')), [commit]);
  const reset = useCallback(() => commit(() => []), [commit]);

  const active = items.filter(i => i.phase === 'queued' || i.phase === 'sending' || i.phase === 'checking').length;
  return { items, running, active, add, start, cancel, discard, clearFinished, reset };
}

/** One file in the upload list: name, then progress, "in coda · 46 MB", or the problem in red. */
export function UploadRow({ item, onDiscard, className }: { item: UploadItem; onDiscard?: () => void; className?: string }) {
  const { file, phase } = item;
  return <li className={cn('flex min-h-12 flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3', className)}>
    <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
    {phase === 'sending' && <span className="flex items-center gap-3">
      <Progress value={file.size ? (item.loaded / file.size) * 100 : 0} aria-label={copy.queue.progressLabel(file.name)} className="w-24 sm:w-40"/>
      <span className="text-[13px] text-muted-foreground tnum">{copy.queue.progress(item.loaded, file.size)}</span>
    </span>}
    {phase === 'checking' && <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground"><Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" strokeWidth={1.75}/>{copy.queue.checking}</span>}
    {phase === 'queued' && <span className="text-[13px] text-muted-foreground tnum">{copy.queue.queued(t.common.bytes(file.size))}</span>}
    {phase === 'done' && <span className="flex items-center gap-1.5 text-[13px] text-live-ink"><Check className="size-3.5" strokeWidth={1.75}/>{copy.queue.done}</span>}
    {phase === 'failed' && <span className="min-w-0 basis-full text-[13px] text-review-ink sm:basis-auto sm:text-right">{item.problem}</span>}
    {onDiscard && (phase === 'queued' || phase === 'failed') && <Button variant="ghost" size="icon-sm" className="-my-1 -mr-2" aria-label={copy.queue.remove(file.name)} onClick={onDiscard}><X strokeWidth={1.75}/></Button>}
  </li>;
}

/** The hidden picker behind every "Scegli dal computer" button. */
export function UploadInput({ inputRef, onFiles }: { inputRef: React.RefObject<HTMLInputElement | null>; onFiles: (files: FileList | null) => void }) {
  return <Input ref={inputRef} type="file" className="hidden" multiple accept={UPLOAD_ACCEPT} aria-label={copy.drop.input} tabIndex={-1}
    onChange={e => { onFiles(e.target.files); e.target.value = ''; }}/>;
}

/** Drag-and-drop handlers for any drop target. */
export function useDropTarget(onFiles: (files: FileList) => void, disabled = false) {
  const [dragging, setDragging] = useState(false);
  const handlers = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!disabled) setDragging(true); },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); },
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setDragging(false); if (!disabled && e.dataTransfer.files.length) onFiles(e.dataTransfer.files); },
  };
  return { dragging, handlers };
}

export function UploadDialog({ mode, open, close, refresh }: { mode?: 'local' | 'cloud'; open: boolean; close: () => void; refresh: () => Promise<unknown> }) {
  const input = useRef<HTMLInputElement>(null);
  const uploads = useUploads({ mode, refresh });
  const { dragging, handlers } = useDropTarget(uploads.add, uploads.running);
  const queued = uploads.items.filter(i => i.phase === 'queued').length;

  const dismiss = () => { uploads.reset(); close(); };
  async function upload() {
    const result = await uploads.start();
    if (result.done && !result.failed && !result.cancelled) dismiss();
  }

  return <Dialog open={open} onOpenChange={value => { if (!value && !uploads.running) dismiss(); }}><DialogContent className="sm:max-w-lg">
    <DialogHeader><DialogTitle>{copy.dialog.title}</DialogTitle><DialogDescription>{copy.dialog.text}</DialogDescription></DialogHeader>
    <UploadInput inputRef={input} onFiles={uploads.add}/>
    <Button variant="outline" disabled={uploads.running} onClick={() => input.current?.click()} {...handlers}
      className={cn('flex h-36 flex-col gap-2 whitespace-normal rounded-md border-dashed border-line-strong bg-head text-center shadow-none', dragging && 'border-primary bg-accent-soft')}>
      <span className={cn('flex size-10 items-center justify-center rounded-md border border-dashed', dragging ? 'border-primary text-primary' : 'border-line-strong bg-card text-ink-2')}><Upload className="size-[18px]" strokeWidth={1.75}/></span>
      <span className="text-sm font-medium">{dragging ? copy.drop.release : copy.drop.title}</span>
      <span className="font-mono text-[11px] font-normal uppercase tracking-[0.08em] text-muted-ink">{copy.dialog.limit}</span>
    </Button>
    {!!uploads.items.length && <ul className="max-h-56 divide-y divide-line overflow-y-auto rounded-md border border-line" aria-live="polite">
      {uploads.items.map(item => <UploadRow key={item.key} item={item} className="px-4" onDiscard={uploads.running ? undefined : () => uploads.discard(item.key)}/>)}
    </ul>}
    <p className="border-t border-line pt-3 text-[13px] leading-[18px] text-muted-foreground">{copy.dialog.tip}</p>
    <DialogFooter>
      {uploads.running
        ? <Button variant="outline" onClick={() => uploads.cancel()}>{copy.dialog.stop}</Button>
        : <Button variant="outline" onClick={dismiss}>{t.common.cancel}</Button>}
      <Button disabled={!queued || uploads.running} onClick={() => void upload()}>
        {uploads.running ? <Loader2 className="animate-spin motion-reduce:animate-none"/> : <Upload strokeWidth={1.75}/>}
        {uploads.running ? copy.dialog.busy : copy.dialog.start(queued)}
      </Button>
    </DialogFooter>
  </DialogContent></Dialog>;
}

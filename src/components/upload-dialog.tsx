'use client';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Film, Image as ImageIcon, Loader2, UploadCloud, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { adminFetch, selectedRestaurant } from '@/lib/admin-client';
import { buzz } from '@/lib/haptics';
import { mimeOf, plural, uploadProblem } from '@/lib/status';
import { RESTAURANT_HEADER, formatBytes } from '@/lib/types';
import { cn } from 'cn';

const post = async (url: string, body: unknown, restaurant: string) => {
  const response = await adminFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }, restaurant);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Upload failed');
  return data;
};

/** XMLHttpRequest, because fetch cannot report upload progress. */
function transfer(xhr: XMLHttpRequest, body: XMLHttpRequestBodyInit, onProgress: (fraction: number) => void) {
  return new Promise<void>((resolve, reject) => {
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    xhr.onload = () => {
      if (xhr.status < 400) { resolve(); return; }
      let message = 'Upload failed. Check the server’s upload limit.';
      try { const parsed = JSON.parse(xhr.responseText); message = parsed.error || parsed.message || message; } catch { /* not JSON */ }
      reject(new Error(message));
    };
    xhr.onerror = () => reject(new Error('Connection interrupted. Retry your upload.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    xhr.send(body);
  });
}

export function UploadDialog({ mode, open, close, refresh }: { mode?: 'local' | 'cloud'; open: boolean; close: () => void; refresh: () => Promise<unknown> }) {
  const input = useRef<HTMLInputElement>(null); const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [files, setFiles] = useState<File[]>([]); const [skipped, setSkipped] = useState<string[]>([]); const [progress, setProgress] = useState(0); const [uploading, setUploading] = useState(false); const [current, setCurrent] = useState(''); const [checking, setChecking] = useState(false); const [dragging, setDragging] = useState(false);

  const reset = () => { setFiles([]); setSkipped([]); setProgress(0); setCurrent(''); setChecking(false); setDragging(false); };
  const dismiss = () => { reset(); close(); };

  function addFiles(incoming: FileList | null) {
    if (!incoming) return;
    const accepted: File[] = [], rejected: string[] = [];
    for (const file of Array.from(incoming)) { const problem = uploadProblem(file); if (problem) rejected.push(`${file.name}: ${problem}`); else accepted.push(file); }
    setFiles(previous => [...previous, ...accepted]); setSkipped(rejected);
  }

  async function upload() {
    setUploading(true); setProgress(0); setSkipped([]);
    const queue = [...files]; const restaurant = selectedRestaurant();
    try {
      for (let i = 0; i < queue.length; i++) {
        const file = queue[i]; setCurrent(file.name); setChecking(false);
        const report = (fraction: number) => { setProgress(((i + fraction * 0.95) / queue.length) * 100); if (fraction >= 1) setChecking(true); };
        const xhr = new XMLHttpRequest(); xhrRef.current = xhr;
        if (mode === 'cloud') {
          // Cloud files go straight to private Storage, so host request limits never apply to videos.
          const target = await post('/api/admin/upload/init', { size: file.size, mime: mimeOf(file) }, restaurant);
          xhr.open('PUT', target.signedUrl);
          xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!); xhr.setRequestHeader('Content-Type', mimeOf(file)); xhr.setRequestHeader('x-upsert', 'false'); xhr.setRequestHeader('Cache-Control', 'max-age=31536000');
          await transfer(xhr, file, report);
          await post('/api/admin/upload/complete', { id: target.id, name: file.name }, restaurant);
        } else {
          const form = new FormData(); form.append('file', file);
          xhr.open('POST', '/api/admin/upload'); if (restaurant) xhr.setRequestHeader(RESTAURANT_HEADER, restaurant);
          await transfer(xhr, form, report);
        }
        setProgress(((i + 1) / queue.length) * 100);
        setFiles(remaining => remaining.filter(f => f !== file));
      }
      await refresh(); buzz(); toast.success(`${plural(queue.length, 'file')} ready for a playlist.`); dismiss();
    } catch (error) { toast.error((error as Error).message); await refresh(); }
    finally { setUploading(false); setChecking(false); xhrRef.current = null; }
  }

  return <Dialog open={open} onOpenChange={value => { if (!value && !uploading) dismiss(); }}><DialogContent className="sm:max-w-lg">
    <DialogHeader><DialogTitle>A fresh addition to your screens</DialogTitle><DialogDescription>Upload images and videos. Add them to a playlist when you’re ready.</DialogDescription></DialogHeader>
    <Input ref={input} type="file" className="hidden" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" onChange={e => { addFiles(e.target.files); e.target.value = ''; }}/>
    <Button variant="outline" className={cn('flex h-40 flex-col gap-3 whitespace-normal border-dashed bg-muted/30 text-center', dragging && 'border-primary bg-primary/5 ring-3 ring-primary/20')} disabled={uploading} onClick={() => input.current?.click()}
      onDragOver={e => { e.preventDefault(); if (!uploading) setDragging(true); }} onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false); }}
      onDrop={e => { e.preventDefault(); setDragging(false); if (!uploading) addFiles(e.dataTransfer.files); }}>
      <UploadCloud className={cn('!size-7 text-primary transition-[translate] duration-200', dragging && '-translate-y-1')}/><span>{dragging ? 'Release to add them' : 'Drop your files here, or browse'}</span><span className="text-xs font-normal text-muted-foreground">JPG, PNG, WebP, MP4, WebM · Up to 100 MB each</span>
    </Button>
    {!!skipped.length && <Alert variant="destructive"><AlertTitle>{plural(skipped.length, 'file')} not added</AlertTitle><AlertDescription><ul className="space-y-1 break-all text-xs">{skipped.map(line => <li key={line}>{line}</li>)}</ul></AlertDescription></Alert>}
    {!!files.length && <ul className="max-h-44 space-y-2 overflow-y-auto">{files.map((file, i) => <li key={`${file.name}-${file.size}-${i}`} className="flex items-center gap-3 rounded-lg border p-3 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
      {mimeOf(file).startsWith('video') ? <Film className="size-4 text-muted-foreground"/> : <ImageIcon className="size-4 text-muted-foreground"/>}
      <span className="min-w-0 flex-1 truncate text-xs">{file.name}</span><span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>
      <Button size="icon" variant="ghost" disabled={uploading} aria-label={`Remove ${file.name}`} onClick={() => setFiles(files.filter((_, index) => index !== i))}><X/></Button>
    </li>)}</ul>}
    {uploading && <div className="space-y-2"><p className="truncate text-xs text-muted-foreground" aria-live="polite">{checking ? 'Checking' : 'Uploading'} {current} · <span className="tabular-nums">{Math.round(progress)}%</span></p><Progress value={progress} aria-label="Upload progress"/></div>}
    <p className="text-xs leading-relaxed text-muted-foreground">For smooth playback on TVs, use 1080p MP4 (H.264) videos and compress very large ones first.</p>
    <DialogFooter>
      {uploading ? <Button variant="outline" onClick={() => xhrRef.current?.abort()}>Cancel upload</Button> : <Button variant="outline" onClick={dismiss}>Cancel</Button>}
      <Button disabled={!files.length || uploading} onClick={() => void upload()}>{uploading ? <Loader2 className="animate-spin"/> : <UploadCloud/>}{uploading ? 'Uploading…' : files.length ? `Upload ${plural(files.length, 'file')}` : 'Upload files'}</Button>
    </DialogFooter>
  </DialogContent></Dialog>;
}

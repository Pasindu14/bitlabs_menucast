/* eslint-disable @next/next/no-img-element */
'use client';
import { toast } from 'sonner';
import { CircleHelp, Copy, Loader2, Monitor, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { mediaUrl } from '@/lib/admin-client';
import type { Media, Workspace } from '@/lib/types';

/** `blocked` explains why something cannot happen, so nobody confirms an action that will be refused. */
export type Confirmation = { title: string; description: string; label: string; destructive?: boolean; blocked?: boolean; run?: () => Promise<void> | void };

export function ConfirmDialog({ request, busy, close }: { request: Confirmation | null; busy: boolean; close: () => void }) {
  return <Dialog open={!!request} onOpenChange={open => { if (!open && !busy) close(); }}><DialogContent>
    <DialogHeader><DialogTitle className="break-words leading-snug">{request?.title}</DialogTitle><DialogDescription>{request?.description}</DialogDescription></DialogHeader>
    <DialogFooter>{request?.blocked ? <Button onClick={close}>Got it</Button> : <>
      <Button variant="outline" disabled={busy} onClick={close}>Cancel</Button>
      <Button variant={request?.destructive ? 'destructive' : 'default'} disabled={busy} onClick={() => { void request?.run?.(); }}>{busy && <Loader2 className="animate-spin"/>}{request?.label}</Button>
    </>}</DialogFooter>
  </DialogContent></Dialog>;
}

export function PreviewDialog({ media, close }: { media: Media | null; close: () => void }) {
  return <Dialog open={!!media} onOpenChange={open => { if (!open) close(); }}><DialogContent className="sm:max-w-4xl"><DialogHeader><DialogTitle className="break-words pr-8 leading-snug">{media?.name}</DialogTitle><DialogDescription>Media preview · TV playback uses downloaded copies.</DialogDescription></DialogHeader>{media && (media.type === 'video' ? <video className="max-h-[65vh] w-full rounded-lg bg-black" src={mediaUrl(media)} controls autoPlay muted playsInline/> : <img className="max-h-[65vh] w-full rounded-lg object-contain" src={mediaUrl(media)} alt={media.name}/>)}</DialogContent></Dialog>;
}

export function ConnectionDialog({ token, mode, close }: { token: string; mode?: Workspace['mode']; close: () => void }) {
  const link = token && typeof location !== 'undefined' ? `${location.origin}/player/#key=${token}` : '';
  return <Dialog open={!!token} onOpenChange={open => { if (!open) close(); }}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Your screen is ready to connect</DialogTitle><DialogDescription>Open this private link on the TV. The first download needs internet. Keep the link private; it grants access to this screen’s content.</DialogDescription></DialogHeader><Label htmlFor="connection-link">Screen connection link</Label><Input id="connection-link" readOnly value={link} onFocus={e => e.currentTarget.select()}/><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { void navigator.clipboard.writeText(link).then(() => toast.success('Link copied'), () => toast.error('Copy the link from the field above.')); }}><Copy/>Copy link</Button><Button onClick={() => window.open(link, '_blank', 'noopener,noreferrer')}><Monitor/>Open player here</Button></div><Alert><ShieldCheck/><AlertDescription>{mode === 'local' ? 'Local mode works on this computer. For another TV, sign in to the cloud workspace and deploy over HTTPS.' : 'Use HTTPS on the TV for offline caching. Enter fullscreen after opening the player.'}</AlertDescription></Alert></DialogContent></Dialog>;
}

const HELP = [['01', 'Upload your content', 'Add JPG, PNG, WebP, MP4, or WebM files to your media library.'], ['02', 'Build your playlist', 'Choose an order and image durations. Videos play to the end.'], ['03', 'Connect your screen', 'Create a screen and type the code your TV shows, or open its private link.'], ['04', 'Download once. Keep playing.', 'Each screen verifies downloads before switching playlists. Saved hours control its black screen offline.']];

export function HelpDialog({ open, change }: { open: boolean; change: (open: boolean) => void }) {
  return <Dialog open={open} onOpenChange={change}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>From your kitchen to every screen</DialogTitle><DialogDescription>A simple setup. A player designed to keep going.</DialogDescription></DialogHeader><div className="space-y-5 py-3">{HELP.map(([n, title, text]) => <div className="flex gap-4" key={n}><span className="text-sm font-semibold text-primary">{n}</span><div><h3 className="text-sm font-medium">{title}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{text}</p></div></div>)}</div><Alert><CircleHelp/><AlertDescription>Browser storage can be cleared by the device. Test offline restart and extended playback on your TV. Fullscreen and autoplay may need a remote click.</AlertDescription></Alert></DialogContent></Dialog>;
}

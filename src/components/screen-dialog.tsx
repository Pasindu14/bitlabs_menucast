'use client';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { defaultLayout, fitOptions, layoutOptions, orientationOptions, type AppState, type Fit, type Layout, type Orientation, type Screen } from '@/lib/types';
import { Choice } from './choice';
import { DiscardDialog, useDiscardGuard } from './discard-dialog';
import { FormField } from './form-field';
import { LayoutPicker } from './layout-picker';

export function ScreenDialog({ screen, state, busy, close, save }: { screen: Screen | 'new'; state: AppState; busy: boolean; close: () => void; save: (value: Record<string, unknown> & { type: string; id?: string }) => Promise<void> }) {
  const existing = screen === 'new' ? null : screen;
  const [initial] = useState(() => ({ name: existing?.name || '', location: existing?.location || '', playlistId: existing?.playlistId || state.playlists[0]?.id || '', fit: existing?.fit || 'contain' as Fit, muted: existing?.muted ?? true, orientation: existing?.orientation || 'landscape' as Orientation, pairCode: '', custom: !!existing?.layout, layout: existing?.layout || state.playlists.find(p => p.id === (existing?.playlistId || state.playlists[0]?.id))?.layout || defaultLayout }));
  const [form, setForm] = useState(initial); const [nameError, setNameError] = useState('');
  const set = (change: Partial<typeof initial>) => setForm(current => ({ ...current, ...change }));
  const playlistLayout: Layout = state.playlists.find(p => p.id === form.playlistId)?.layout || defaultLayout;
  const { requestClose, guard } = useDiscardGuard(JSON.stringify(form) !== JSON.stringify(initial), close);
  const pairing = !!form.pairCode.trim();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) { setNameError('Give this screen a name.'); return; }
    void save({ type: existing ? 'updateScreen' : 'createScreen', id: existing?.id, name: form.name, location: form.location, playlistId: form.playlistId, fit: form.fit, muted: form.muted, orientation: form.orientation, layout: form.custom ? form.layout : null, ...(pairing ? { pairCode: form.pairCode.trim() } : {}) }).catch(() => {});
  }

  return <Dialog open onOpenChange={open => { if (!open) requestClose(); }}><DialogContent className="sm:max-w-lg">
    <DialogHeader><DialogTitle>{existing ? 'Fine-tune your screen' : 'Meet your next menu board'}</DialogTitle><DialogDescription>{existing ? 'Saving pushes the playlist, layout and display settings to this screen right away.' : 'Give your screen a name and a playlist. Enter the code shown on the TV to connect it, or skip the code to get a connection link.'}</DialogDescription></DialogHeader>
    <form noValidate className="grid gap-4" onSubmit={submit}>
      {!existing && <div className="grid gap-2 rounded-lg border bg-muted/30 p-3"><Label htmlFor="screen-pair">Code shown on the TV</Label><Input id="screen-pair" value={form.pairCode} onChange={e => set({ pairCode: e.target.value.toUpperCase() })} placeholder="e.g. 4K7-92X" maxLength={10} autoComplete="off" className="h-10 font-mono tracking-widest"/><p className="text-xs leading-relaxed text-muted-foreground">On the TV, open the player page. It shows a code. Type it here and the TV connects by itself. Leave empty to get a link instead.</p></div>}
      <FormField label="Screen name" htmlFor="screen-name" error={nameError}><Input id="screen-name" value={form.name} aria-invalid={!!nameError} onChange={e => { set({ name: e.target.value }); setNameError(''); }} placeholder="e.g. Front counter" maxLength={80}/></FormField>
      <div className="grid gap-2"><Label htmlFor="screen-location">Location</Label><Input id="screen-location" value={form.location} onChange={e => set({ location: e.target.value })} placeholder="e.g. Main restaurant" maxLength={100}/></div>
      <FormField label="Playlist" hint={state.playlists.length ? undefined : 'Create a playlist first, then connect this screen.'}><Choice label="Playlist" value={form.playlistId} onChange={playlistId => set({ playlistId })} options={state.playlists.map(p => ({ value: p.id, label: p.name }))}/></FormField>
      <div className="grid gap-3 rounded-lg border p-3"><div className="flex items-center justify-between gap-3"><div><Label htmlFor="screen-layout">Use a different layout on this screen</Label><p className="mt-1 text-xs text-muted-foreground">{form.custom ? 'This screen ignores the playlist’s layout.' : `Following the playlist: ${layoutOptions.find(o => o.type === playlistLayout.type)?.name}.`}</p></div><Switch id="screen-layout" checked={form.custom} onCheckedChange={custom => set(custom && !existing?.layout ? { custom, layout: playlistLayout } : { custom })}/></div>{form.custom && <LayoutPicker value={form.layout} onChange={layout => set({ layout })}/>}</div>
      <FormField label="Screen orientation" hint="If the TV has its own portrait setting, use that and keep Landscape here."><Choice label="Screen orientation" value={form.orientation} onChange={value => set({ orientation: value as Orientation })} options={orientationOptions}/></FormField>
      <FormField label="How content fits the TV" hint="Used unless the layout sets its own video or picture fit."><Choice label="Content fit" value={form.fit} onChange={value => set({ fit: value as Fit })} options={fitOptions}/></FormField>
      <div className="flex items-center justify-between gap-3 rounded-lg border p-3"><div><Label htmlFor="screen-muted">Mute video audio</Label><p className="mt-1 text-xs text-muted-foreground">Recommended for reliable browser autoplay.</p></div><Switch id="screen-muted" checked={form.muted} onCheckedChange={muted => set({ muted })}/></div>
      <DialogFooter className="mt-2"><Button type="button" variant="outline" onClick={requestClose}>Cancel</Button><Button disabled={busy || !form.playlistId} type="submit">{busy && <Loader2 className="animate-spin"/>}{busy ? (pairing ? 'Pairing…' : 'Saving…') : existing ? 'Save and push' : pairing ? 'Pair screen' : 'Create screen'}</Button></DialogFooter>
    </form>
    <DiscardDialog {...guard}/>
  </DialogContent></Dialog>;
}

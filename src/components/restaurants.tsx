'use client';
import { useState } from 'react';
import { ArrowRight, Check, ListVideo, Loader2, Monitor, MoreHorizontal, Plus, Store, Trash2, Image as ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import type { RestaurantSummary } from '@/lib/types';
import { FormField } from './form-field';

const Stat = ({ icon: Icon, label, value }: { icon: typeof Monitor; label: string; value: string }) => <div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="size-3.5"/><span>{label}</span><span className="ml-auto font-medium text-foreground">{value}</span></div>;

export function RestaurantsView({ restaurants, currentId, open, add, remove }: { restaurants: RestaurantSummary[]; currentId: string; open: (id: string) => void; add: () => void; remove: (restaurant: RestaurantSummary) => void }) {
  const totals = restaurants.reduce((sum, r) => ({ screens: sum.screens + r.screens, online: sum.online + r.online, media: sum.media + r.media }), { screens: 0, online: 0, media: 0 });
  return <div className="space-y-6">
    <div className="grid gap-4 sm:grid-cols-3">{[['Restaurants', String(restaurants.length)], ['Screens online', `${totals.online} of ${totals.screens}`], ['Media files', String(totals.media)]].map(([label, value]) => <Card key={label} className="gap-1 py-5 shadow-none"><CardHeader className="pb-0"><CardDescription className="text-[11px]">{label}</CardDescription></CardHeader><CardContent><p className="text-2xl font-semibold tracking-tight">{value}</p></CardContent></Card>)}</div>
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {restaurants.map(restaurant => <Card key={restaurant.id} className={`gap-4 shadow-none ${restaurant.id === currentId ? 'border-primary ring-1 ring-primary/40' : ''}`}>
        <CardHeader className="flex flex-row items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="rounded-lg bg-muted p-2.5"><Store className="size-4"/></span><div className="min-w-0"><CardTitle className="truncate text-sm">{restaurant.name}</CardTitle><CardDescription className="mt-1 text-[11px]">{restaurant.id === currentId ? 'Currently open' : 'Separate screens, media and hours'}</CardDescription></div></div>
          <DropdownMenu><DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label={`Actions for ${restaurant.name}`}/>}><MoreHorizontal/></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onClick={() => open(restaurant.id)}>Open dashboard</DropdownMenuItem><DropdownMenuItem className="text-destructive" disabled={restaurants.length < 2} onClick={() => remove(restaurant)}><Trash2/>Remove restaurant</DropdownMenuItem></DropdownMenuContent></DropdownMenu></CardHeader>
        <CardContent className="space-y-3"><Stat icon={Monitor} label="Screens online" value={`${restaurant.online} of ${restaurant.screens}`}/><Stat icon={ImageIcon} label="Media files" value={String(restaurant.media)}/><Stat icon={ListVideo} label="Playlists" value={String(restaurant.playlists)}/>
          <Button className="mt-2 w-full" variant={restaurant.id === currentId ? 'secondary' : 'outline'} onClick={() => open(restaurant.id)}>{restaurant.id === currentId ? <><Check/>Open</> : <>Open dashboard<ArrowRight/></>}</Button></CardContent>
      </Card>)}
      <Button type="button" variant="outline" onClick={add} className="h-auto min-h-56 flex-col gap-3 whitespace-normal border-dashed bg-muted/20 p-6 text-center font-normal hover:bg-muted/40"><span className="rounded-full bg-background p-3 shadow-sm"><Plus className="size-5"/></span><span className="text-sm font-medium">Add a restaurant</span><span className="max-w-48 text-[11px] leading-relaxed text-muted-foreground">Its own media, playlists, screens and business hours.</span></Button>
    </div>
    <Badge variant="outline" className="text-[10px] font-normal">You are the superadmin. Only you can see and change these restaurants.</Badge>
  </div>;
}

export function AddRestaurantDialog({ open, busy, close, create }: { open: boolean; busy: boolean; close: () => void; create: (name: string) => Promise<void> }) {
  const [name, setName] = useState(''); const [error, setError] = useState('');
  return <Dialog open={open} onOpenChange={value => { if (!value) { close(); setName(''); } }}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Add a restaurant</DialogTitle><DialogDescription>It starts with its own sample content. Media, playlists, screens and hours are never shared between restaurants.</DialogDescription></DialogHeader>
    <form noValidate className="space-y-4" onSubmit={e => { e.preventDefault(); if (!name.trim()) { setError('Enter a name for the restaurant.'); return; } void create(name.trim()).then(() => setName('')).catch(() => {}); }}><FormField label="Restaurant name" htmlFor="restaurant-name" error={error}><Input id="restaurant-name" autoFocus maxLength={80} value={name} aria-invalid={!!error} onChange={e => { setName(e.target.value); setError(''); }} placeholder="e.g. Harbour Street Cafe"/></FormField>
      <DialogFooter><Button type="button" variant="outline" onClick={close}>Cancel</Button><Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin"/>}Add restaurant</Button></DialogFooter></form></DialogContent></Dialog>;
}

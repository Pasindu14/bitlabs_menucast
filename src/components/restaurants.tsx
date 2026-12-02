'use client';
import { useState } from 'react';
import { Loader2, MoreHorizontal, Plus, Search, Store, Trash2 } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { STATUS, type Tone } from '@/lib/status';
import type { RestaurantSummary } from '@/lib/types';
import { t } from '@/i18n';
import { PageHeader } from './page';
import { StatusDot } from './status-badge';
import { FormField } from './form-field';
import { Band, Toolbar } from './boxes';
import { NoResults } from './states';

const copy = t.overview;

// ---- Pieces shared with the overview's venue table ---------------------------------------------------------------

export type Segment = { tone: Tone; count: number };
/** Up to this many screens, the bar shows one segment per TV; beyond it, one per state. */
const PER_SCREEN_LIMIT = 12;

/** A segmented status bar. The text beside it carries the meaning, so the bar itself is decoration for screen readers. */
export function SegmentBar({ segments, perScreen = true, className }: { segments: Segment[]; perScreen?: boolean; className?: string }) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  if (!total) return <div aria-hidden className={cn('h-1.5 rounded-full bg-soft', className)}/>;
  const parts = perScreen && total <= PER_SCREEN_LIMIT
    ? segments.flatMap(s => Array.from({ length: s.count }, () => ({ tone: s.tone, count: 1 })))
    : segments.filter(s => s.count > 0);
  return <div aria-hidden className={cn('flex h-1.5 gap-1', className)}>
    {parts.map((part, i) => <span key={i} className={cn('min-w-1 rounded-full', STATUS[part.tone].bar)} style={{ flexGrow: part.count, flexBasis: 0 }}/>)}
  </div>;
}

/** Only the summary is known for a venue that is not open: reporting TVs versus the rest. */
export const summarySegments = (r: RestaurantSummary): Segment[] => [{ tone: 'live', count: r.online }, { tone: 'unpaired', count: Math.max(0, r.screens - r.online) }];

export const VenueAvatar = ({ name }: { name: string }) =>
  <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-[13px] font-semibold text-accent-ink">{name.trim().charAt(0).toUpperCase() || '·'}</span>;

/** The venue cell: initial tile, name, one muted line. It is the row's keyboard target; the row takes the mouse. */
export function VenueCell({ name, text, badge, open }: { name: string; text: string; badge?: React.ReactNode; open: () => void }) {
  return <Button variant="ghost" aria-label={copy.venues.openVenue(name)} onClick={event => { event.stopPropagation(); open(); }}
    className="h-auto max-w-full justify-start gap-3 whitespace-normal p-0 text-left font-normal hover:bg-transparent">
    <VenueAvatar name={name}/>
    <span className="min-w-0">
      <span className="flex items-center gap-2"><span className="truncate text-sm font-medium text-foreground">{name}</span>{badge}</span>
      <span className="block truncate text-[13px] text-muted-foreground">{text}</span>
    </span>
  </Button>;
}

/** Table classes: mono caps column headers on the head tint, 14 px cells, edges aligned with the cells' padding. */
export const HEAD = 'h-10 bg-head px-3.5 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-muted-ink first:pl-5 last:pr-5 md:first:pl-6 md:last:pr-6';
export const CELL = 'px-3.5 py-3.5 first:pl-5 last:pr-5 md:first:pl-6 md:last:pr-6';

export type VenueSort = 'problems' | 'az';
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, t.common.locale, { sensitivity: 'base' });

export function SortControl({ value, change }: { value: VenueSort; change: (value: VenueSort) => void }) {
  return <Tabs value={value} onValueChange={next => change(next as VenueSort)}>
    <TabsList aria-label={copy.venues.sortLabel}>
      <TabsTrigger value="problems">{copy.venues.problemsFirst}</TabsTrigger>
      <TabsTrigger value="az">{copy.venues.az}</TabsTrigger>
    </TabsList>
  </Tabs>;
}

// ---- "Tutti i locali" ---------------------------------------------------------------------------------------------

export function VenuesPage({ restaurants, currentId, open, add, remove }: { restaurants: RestaurantSummary[]; currentId: string; open: (id: string) => void; add: () => void; remove: (restaurant: RestaurantSummary) => void }) {
  const [sort, setSort] = useState<VenueSort>('problems');
  const [query, setQuery] = useState('');
  const words = copy.venuesPage; const cols = copy.venues.columns; const page = t.settings.venuesPage;
  const totals = restaurants.reduce((sum, r) => ({ screens: sum.screens + r.screens, online: sum.online + r.online }), { screens: 0, online: 0 });
  const missing = (r: RestaurantSummary) => r.screens - r.online;
  const needle = query.trim().toLocaleLowerCase(t.common.locale);
  const rows = [...restaurants]
    .filter(r => !needle || r.name.toLocaleLowerCase(t.common.locale).includes(needle))
    .sort((a, b) => (sort === 'problems' ? missing(b) - missing(a) : 0) || byName(a, b));

  return <>
    <PageHeader eyebrow={page.eyebrow} title={words.title} text={words.text(restaurants.length, totals.screens, totals.online)}
      actions={<Button onClick={add}><Plus strokeWidth={1.75}/>{copy.addVenue}</Button>}/>

    <Band className="py-3"><Toolbar>
      {restaurants.length > 1 && <SortControl value={sort} change={setSort}/>}
      {restaurants.length > 1 && <div className="relative w-full sm:w-60">
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-ink" strokeWidth={1.75}/>
        <Input type="search" value={query} aria-label={page.search} placeholder={page.search} className="pl-8" onChange={event => setQuery(event.target.value)}/>
      </div>}
      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-ink tnum sm:ml-auto">{page.count(needle ? rows.length : restaurants.length)}</span>
    </Toolbar></Band>

    <Band flush>
      {!rows.length ? <NoResults what={page.what} query={query.trim()} clear={() => setQuery('')}/> : <Table>
        <TableHeader><TableRow className="hover:bg-transparent">
          <TableHead className={HEAD}>{cols.venue}</TableHead>
          <TableHead className={HEAD}>{cols.screens}</TableHead>
          <TableHead className={cn(HEAD, 'hidden md:table-cell')}>{cols.content}</TableHead>
          <TableHead className={cn(HEAD, 'hidden sm:table-cell')}>{words.created}</TableHead>
          <TableHead className={cn(HEAD, 'w-12')}><span className="sr-only">{cols.actions}</span></TableHead>
        </TableRow></TableHeader>
        <TableBody>{rows.map(r => {
          const current = r.id === currentId;
          return <TableRow key={r.id} className="cursor-pointer" onClick={() => open(r.id)}>
            <TableCell className={cn(CELL, 'max-w-[220px] sm:max-w-none')}>
              <VenueCell name={r.name} text={copy.venues.summary(r.screens, r.playlists)} open={() => open(r.id)}
                badge={current && <Badge variant="outline" className="font-normal text-muted-foreground">{copy.venues.current}</Badge>}/>
            </TableCell>
            <TableCell className={cn(CELL, 'whitespace-normal')}>
              <SegmentBar segments={summarySegments(r)} className="w-24 sm:w-40"/>
              <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                {r.screens ? <><StatusDot tone={r.online ? 'live' : 'unpaired'}/>{r.online ? copy.venues.online(r.online, r.screens) : copy.venues.noneOnline}</> : copy.venues.noScreens}
              </p>
            </TableCell>
            <TableCell className={cn(CELL, 'hidden text-[13px] text-ink-2 md:table-cell')}>{copy.venues.content(r.media, r.playlists)}</TableCell>
            <TableCell className={cn(CELL, 'hidden text-[13px] text-ink-2 sm:table-cell')}><time dateTime={r.createdAt}>{t.common.shortDate(r.createdAt)}</time></TableCell>
            <TableCell className={cn(CELL, 'text-right')} onClick={event => event.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label={words.actions(r.name)}/>}><MoreHorizontal strokeWidth={1.75}/></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => open(r.id)}><Store strokeWidth={1.75}/>{words.open}</DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" disabled={restaurants.length < 2} onClick={() => remove(r)}><Trash2 strokeWidth={1.75}/>{restaurants.length < 2 ? words.lastOne : words.remove}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>;
        })}</TableBody>
      </Table>}
      <p className="border-t border-line px-5 py-4 text-[13px] leading-[18px] text-muted-foreground md:px-6">{words.note}</p>
    </Band>
  </>;
}

// ---- New venue -----------------------------------------------------------------------------------------------------

export function AddRestaurantDialog({ open, busy, close, create }: { open: boolean; busy: boolean; close: () => void; create: (name: string) => Promise<void> }) {
  const [name, setName] = useState(''); const [error, setError] = useState('');
  const words = copy.addDialog;
  const dismiss = () => { close(); setName(''); setError(''); };
  return <Dialog open={open} onOpenChange={value => { if (!value) dismiss(); }}>
    <DialogContent className="sm:max-w-md">
      <DialogHeader><DialogTitle>{words.title}</DialogTitle><DialogDescription>{words.text}</DialogDescription></DialogHeader>
      <form noValidate className="grid gap-4" onSubmit={event => {
        event.preventDefault();
        if (!name.trim()) { setError(words.missing); return; }
        void create(name.trim()).then(() => setName('')).catch(() => {});
      }}>
        <div className="-mx-6 border-t border-line px-6 pb-2 pt-5">
          <FormField label={words.label} htmlFor="new-restaurant-name" error={error}>
            <Input id="new-restaurant-name" autoFocus maxLength={80} value={name} aria-invalid={!!error} placeholder={words.placeholder}
              onChange={event => { setName(event.target.value); setError(''); }}/>
          </FormField>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={dismiss}>{t.common.cancel}</Button>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin"/>}{words.submit}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

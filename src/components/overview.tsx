'use client';
import { useState } from 'react';
import { OverviewBoxes } from './overview-boxes';
import { Band, Cells } from './boxes';
import { Check, ChevronRight, CircleCheck, Loader2, Plus, Radio, TriangleAlert, Tv, WifiOff, type LucideIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { Account } from '@/hooks/use-workspace';
import {
  attention, businessStatus, lastPublished, setupSteps, stateCounts, SCREEN_STATES, STATUS,
  type Attention, type ScreenState, type SetupStep, type Tone,
} from '@/lib/status';
import type { AppState, RestaurantSummary, Screen, ScreenStatus } from '@/lib/types';
import { t } from '@/i18n';
import type { View } from './app-sidebar';
import { PageHeader, SectionHeader } from './page';
import { CELL, HEAD, SegmentBar, SortControl, VenueCell, byName, summarySegments, type Segment, type VenueSort } from './restaurants';
import { StatusBadge, StatusDot } from './status-badge';

const copy = t.overview;
const ROME = 'Europe/Rome';

export type Props = {
  state: AppState; statuses: ScreenStatus[]; now: number; account: Account; restaurantName: string;
  navigate: (view: View) => void; openScreen: (id: string) => void; openPlaylist: (id: string) => void;
  publish: (playlistId: string) => void; pushScreen: (screen: Screen) => void;
  connect: () => void; upload: () => void; createPlaylist: () => void;
  addRestaurant: () => void; switchTo: (restaurantId: string) => void; busy: (type: string, id?: string) => boolean;
};

// ---- Small rules -------------------------------------------------------------------------------------------------

export function greeting(now: number) {
  if (!now) return copy.greeting.neutral;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: ROME }).format(now));
  return hour < 13 ? copy.greeting.morning : hour < 18 ? copy.greeting.afternoon : copy.greeting.evening;
}

/** "pasi.perera@…" → "Pasi". No email, or nothing that looks like a name, means no name. */
export function firstName(email?: string) {
  const word = email?.split('@')[0]?.split(/[._+-]/)[0] || '';
  return /^\p{L}/u.test(word) ? word.charAt(0).toUpperCase() + word.slice(1) : '';
}

export const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const label = (s: ScreenState) => t.status.screen[s];

/** A box cell inside the box grid: no card chrome of its own. */
function Bare({ className, children }: { className?: string; children: React.ReactNode }) { return <div className={cn('flex min-w-0 flex-col bg-card', className)}>{children}</div>; }

export const KIND: Record<Attention['kind'], { tone: Tone; icon: LucideIcon }> = {
  problem: { tone: 'review', icon: TriangleAlert },
  offline: { tone: 'offline', icon: WifiOff },
  waiting: { tone: 'unpaired', icon: Tv },
  publish: { tone: 'review', icon: Radio },
};

// ---- Status: four numbers and the bar ----------------------------------------------------------------------------

// ---- What needs a person -----------------------------------------------------------------------------------------

const SHOWN = 5;

export function ToCheck({ items, venue, props, bare }: { items: Attention[]; venue: string; props: Props; bare?: boolean }) {
  const Frame = bare ? Bare : Card;
  const [all, setAll] = useState(false);
  const words = copy.attention;
  const shown = all ? items : items.slice(0, SHOWN);

  const action = (item: Attention, first: boolean) => {
    const screen = item.screenId ? props.state.screens.find(s => s.id === item.screenId) : undefined;
    if (item.kind === 'publish') return { label: words.review, run: () => props.publish(item.playlistId!), busy: props.busy('publish', item.playlistId) };
    if (first || item.kind === 'offline') return { label: words.openScreen, run: () => props.openScreen(item.screenId!), busy: false };
    // A TV that never reported already has its screen: connecting it again from there avoids a duplicate.
    if (item.kind === 'waiting') return { label: words.connect, run: () => props.openScreen(item.screenId!), busy: false };
    return { label: words.pushAgain, run: () => { if (screen) props.pushScreen(screen); }, busy: props.busy('pushScreen', item.screenId) };
  };

  return <Frame className="gap-0 py-0">
    <SectionHeader title={words.title} aside={items.length > 0 && <>
      <StatusBadge tone={KIND[items[0].kind].tone}>{items.length}</StatusBadge><span>{words.order}</span>
    </>}/>
    {!items.length
      ? <p className="flex items-center gap-2.5 px-5 py-4 text-sm text-ink-2"><CircleCheck className="size-4 shrink-0 text-live-ink" strokeWidth={1.75}/>{words.empty}</p>
      : <ul className="divide-y">{shown.map((item, index) => {
        const { tone, icon: Icon } = KIND[item.kind];
        const act = action(item, index === 0);
        return <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-3 px-5 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto_auto]">
          <span aria-hidden className={cn('flex size-9 items-center justify-center rounded-lg', STATUS[tone].tint, STATUS[tone].text)}><Icon className="size-[18px]" strokeWidth={1.75}/></span>
          <div className="min-w-0">
            <p className="text-sm leading-5"><span className="font-medium">{item.title}</span>{venue && <span className="text-muted-foreground"> · {venue}</span>}</p>
            <p className="mt-0.5 break-words text-[13px] leading-[18px] text-muted-foreground sm:truncate">{item.text}</p>
          </div>
          <span className="col-start-2 text-[13px] text-muted-foreground tnum sm:col-start-auto sm:text-right">{t.common.ago(item.minutes)}</span>
          <Button variant={index === 0 ? 'default' : 'outline'} disabled={act.busy} onClick={act.run} className="col-start-2 justify-self-start sm:col-start-auto">
            {act.busy && <Loader2 className="animate-spin"/>}{act.label}
          </Button>
        </li>;
      })}</ul>}
    {items.length > SHOWN && <div className="border-t px-5 py-2">
      <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>{all ? words.showLess : words.showAll(items.length - SHOWN)}</Button>
    </div>}
  </Frame>;
}

// ---- First run ---------------------------------------------------------------------------------------------------

export function Stepper({ steps, run, bare }: { steps: SetupStep[]; run: (id: SetupStep['id']) => void; bare?: boolean }) {
  const Frame = bare ? Bare : Card;
  const words = copy.setup;
  const next = steps.find(s => !s.done);
  return <Frame className="gap-0 py-0">
    <SectionHeader title={words.title} aside={words.progress(steps.filter(s => s.done).length, steps.length)}/>
    <ol className="grid divide-y sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">{steps.map((step, index) => {
      const current = step === next;
      return <li key={step.id} aria-current={current ? 'step' : undefined} className="flex flex-col gap-3 p-5">
        <span className={cn('flex size-7 items-center justify-center rounded-full text-[13px] font-semibold tnum',
          step.done ? 'bg-live text-white' : current ? 'bg-primary text-primary-foreground' : 'bg-soft text-muted-ink ring-1 ring-line ring-inset')}>
          {step.done ? <Check className="size-4" strokeWidth={2}/> : index + 1}
        </span>
        <div className="flex-1">
          <h3 className={cn('text-sm font-semibold leading-5', step.done && 'text-muted-foreground')}>{step.title}<span className="sr-only"> ({step.done ? words.done : current ? words.now : ''})</span></h3>
          <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{step.text}</p>
        </div>
        {current && <Button className="self-start" onClick={() => run(step.id)}>{words.actions[step.id]}</Button>}
      </li>;
    })}</ol>
  </Frame>;
}

// ---- The venues --------------------------------------------------------------------------------------------------

type VenueRow = { id: string; name: string; sub: string; segments: Segment[]; screens: string; now: React.ReactNode; published: string; problems: number; current: boolean };

/** The open venue: its live state is loaded, so the row shows real screen states, hours and publishing. */
function currentRow(props: Props, problems: number): VenueRow {
  const { state, statuses, now, restaurantName, account } = props;
  const counts = stateCounts(state, statuses, now); const total = state.screens.length;
  const shown = SCREEN_STATES.filter(s => counts[s] > 0);
  const business = businessStatus(state.schedule, new Date(now));
  return {
    id: account.restaurantId, name: restaurantName, current: true, problems,
    sub: copy.venues.summary(total, state.playlists.length),
    segments: shown.map(s => ({ tone: s, count: counts[s] })),
    screens: !total ? copy.venues.noScreens : counts.live === total ? copy.venues.allLive(total) : shown.map(s => `${counts[s]} ${label(s).toLowerCase()}`).join(' · '),
    now: <><StatusBadge tone={business.open ? 'live' : 'paused'}>{business.open ? copy.venues.open : copy.venues.closed}</StatusBadge><p className="mt-1 text-[13px] text-muted-foreground">{business.text}</p></>,
    published: lastPublished(state.playlists, now) || copy.venues.never,
  };
}

/** Another venue: only its summary is known, so the row says how many TVs report and nothing it cannot know. */
const summaryRow = (r: RestaurantSummary): VenueRow => ({
  id: r.id, name: r.name, current: false, problems: r.screens - r.online,
  sub: copy.venues.summary(r.screens, r.playlists),
  segments: summarySegments(r),
  screens: r.screens ? t.common.screens(r.screens) : copy.venues.noScreens,
  now: r.screens ? <p className="flex items-center gap-1.5 text-[13px] text-ink-2"><StatusDot tone={r.online ? 'live' : 'unpaired'}/>{r.online ? copy.venues.online(r.online, r.screens) : copy.venues.noneOnline}</p>
    : <span className="text-muted-foreground">{copy.venues.unknown}</span>,
  published: copy.venues.unknown,
});

export function Venues({ props, problems, bare }: { props: Props; problems: number; bare?: boolean }) {
  const Frame = bare ? Bare : Card;
  const [sort, setSort] = useState<VenueSort>('problems');
  const { account } = props; const cols = copy.venues.columns;
  const rows = [
    currentRow(props, problems),
    ...account.restaurants.filter(r => r.id !== account.restaurantId).map(summaryRow),
  ].sort((a, b) => (sort === 'problems' ? b.problems - a.problems : 0) || byName(a, b));
  // The open venue's details live on its own pages; the others open by switching to them.
  const open = (row: VenueRow) => row.current ? props.navigate('Screens') : props.switchTo(row.id);

  return <Frame className="gap-0 py-0">
    <SectionHeader title={copy.venues.title} aside={rows.length > 1 && <SortControl value={sort} change={setSort}/>}/>
    <Table>
      <TableHeader><TableRow className="hover:bg-transparent">
        <TableHead className={HEAD}>{cols.venue}</TableHead>
        <TableHead className={HEAD}>{cols.screens}</TableHead>
        <TableHead className={cn(HEAD, 'hidden sm:table-cell')}>{cols.now}</TableHead>
        <TableHead className={cn(HEAD, 'hidden md:table-cell')}>{cols.published}</TableHead>
        <TableHead className={cn(HEAD, 'w-10')}><span className="sr-only">{cols.actions}</span></TableHead>
      </TableRow></TableHeader>
      <TableBody>{rows.map(row => <TableRow key={row.id} className="cursor-pointer" onClick={() => open(row)}>
        <TableCell className={cn(CELL, 'max-w-[200px] sm:max-w-none')}><VenueCell name={row.name} text={row.sub} open={() => open(row)}/></TableCell>
        <TableCell className={cn(CELL, 'whitespace-normal')}>
          <SegmentBar segments={row.segments} className="w-24 sm:w-40"/>
          <p className="mt-1.5 max-w-64 text-[13px] leading-[18px] text-muted-foreground">{row.screens}</p>
        </TableCell>
        <TableCell className={cn(CELL, 'hidden whitespace-normal sm:table-cell')}>{row.now}</TableCell>
        <TableCell className={cn(CELL, 'hidden text-sm text-ink-2 md:table-cell')}>{row.published}</TableCell>
        <TableCell className={cn(CELL, 'text-muted-foreground')}><ChevronRight aria-hidden className="ml-auto size-4" strokeWidth={1.75}/></TableCell>
      </TableRow>)}</TableBody>
    </Table>
  </Frame>;
}

// ---- The page ----------------------------------------------------------------------------------------------------

export function OverviewPage(props: Props) {
  const { state, statuses, now, account } = props;
  const name = firstName(account.email);
  const hello = greeting(now);
  const steps = setupSteps(state, statuses);
  const firstRun = !steps.find(s => s.id === 'connect')!.done;

  const runStep = (id: SetupStep['id']) => {
    if (id === 'upload') props.upload();
    else if (id === 'playlist') props.createPlaylist();
    else if (id === 'connect') props.connect();
    else {
      const own = new Set(state.media.filter(m => !m.demo).map(m => m.id));
      const ready = state.playlists.filter(p => p.items.some(item => own.has(item.mediaId)));
      const target = ready.find(p => !p.publishedAt) || ready[0];
      if (target) props.openPlaylist(target.id); else props.navigate('Playlists');
    }
  };

  const header = <PageHeader title={name ? `${hello}, ${name}` : hello}
    text={now > 0 ? copy.updated(capitalise(t.common.longDate(new Date(now), ROME)), t.common.time(new Date(now), ROME)) : undefined}
    eyebrow={copy.boxes.eyebrow}
    actions={<Button variant={firstRun ? 'outline' : 'default'} onClick={props.addRestaurant}><Plus strokeWidth={1.75}/>{copy.addVenue}</Button>}/>;

  // Every number below depends on the clock; before it starts there is nothing true to show.
  if (!now) return <>{header}<Band flush><Cells className="grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map(i => <div key={i} className="bg-card p-6"><Skeleton className="h-[84px] rounded-md"/></div>)}</Cells></Band></>;

  const items = attention(state, statuses, now);

  return <>{header}<OverviewBoxes props={props} items={items} firstRun={firstRun} steps={steps} runStep={runStep}/></>;
}

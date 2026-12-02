'use client';
import { useState } from 'react';
import { Check, CloudDownload, Info, Link2, Loader2, Monitor, Moon, Plus, QrCode, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Sheet, SheetClose, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { businessStatus, minutesSince, screenNote, screenState, todayIn, type ScreenState } from '@/lib/status';
import type { AppState, Media, Orientation, Playlist, Schedule, Screen, ScreenStatus } from '@/lib/types';
import { t } from '@/i18n';
import { cn } from 'cn';
import { Band, Cells, Toolbar } from './boxes';
import { Note, PageHeader } from './page';
import { StatusBadge } from './status-badge';
import { firstPicture, isPortrait, TvPreview } from './tv-preview';

export type ScreenActions = {
  connect: () => void;
  push: (screen: Screen) => void;
  edit: (screen: Screen) => void;
  reconnect: (screen: Screen) => void;
  remove: (screen: Screen) => void;
};

const copy = t.screens;
type Filter = 'all' | 'live' | 'check';
/** "To check": the states where someone has to do something. Updating and dark-by-design fix themselves. */
const NEEDS_A_LOOK: ScreenState[] = ['offline', 'review', 'unpaired'];
type Row = { screen: Screen; status?: ScreenStatus; state: ScreenState; playlist?: Playlist };

/** Mono caps section label, for ruled sections in the drawer and the connect dialog. */
export const SECTION_LABEL = 'font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.12em] text-muted-ink';

// ---- Pure helpers, shared with the screen dialog ----------------------------------------------------------------

/** Today's opening hours where the venue is: "today 12:00–23:30", "closed today"… */
export function hoursToday(schedule: Schedule, now: number) {
  const words = copy.page;
  if (!schedule.enabled) return words.alwaysOn;
  const date = todayIn(schedule.timezone, new Date(now));
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const exception = schedule.exceptions.find(e => e.date === date);
  const day = exception ? { enabled: !exception.closed, open: exception.open, close: exception.close } : schedule.days[weekday];
  if (!day?.enabled) return words.closedToday;
  if (day.open === day.close) return words.openAllDay;
  return words.hoursToday(day.open, day.close);
}

/** The pictures a playlist would put on a TV, in order. */
export const playlistMedia = (state: AppState, playlist?: Playlist) =>
  (playlist?.items || []).map(item => state.media.find(m => m.id === item.mediaId)).filter((m): m is Media => !!m);

/**
 * The TV at its own shape, square-ish corners. A tall TV stands centred in a wide frame, so every cell keeps the same
 * height. A TV that never connected gets a quiet hatched frame.
 */
export function ScreenPicture({ media, orientation = 'landscape', dim, unpaired, className }: { media?: Media; orientation?: Orientation; dim?: boolean; unpaired?: boolean; className?: string }) {
  if (unpaired) return <TvPreview unpaired className={cn('hatch rounded-[4px]', className)}/>;
  if (!isPortrait(orientation)) return <TvPreview media={media} orientation={orientation} dim={dim} className={cn('rounded-[4px]', className)}/>;
  return <div className={cn('flex aspect-video justify-center rounded-[4px] bg-soft ring-1 ring-line ring-inset', className)}>
    <TvPreview media={media} orientation={orientation} dim={dim} className="h-full rounded-[4px]"/>
  </div>;
}

/** Badge words: "Offline · 14 min" in lists, "Offline · for 14 minutes" in the drawer. */
function stateLabel(row: Row, now: number, long = false) {
  const word = t.status.screen[row.state];
  if (row.state !== 'offline' || !row.status) return word;
  const minutes = minutesSince(row.status.lastSeen, now);
  return `${word} · ${long ? t.common.since(minutes) : t.common.ago(minutes)}`;
}

/** The unique files a screen holds, with their total size. */
function savedFiles(screen: Screen) {
  const files = new Map((screen.manifest?.items || []).map(item => [item.id, item.size]));
  return { count: files.size, bytes: [...files.values()].reduce((sum, size) => sum + size, 0) };
}

/** One line about what the screen is doing: "Lunch · version 3", "Showing Lunch from the TV's memory"… */
function showing(row: Row, schedule: Schedule, now: number) {
  const { screen, status, state, playlist } = row;
  const name = screen.manifest?.playlistName || playlist?.name;
  if (state === 'unpaired') return copy.card.unpaired;
  if (!name) return copy.card.nothing;
  if (state === 'updating') return status!.cached < status!.total ? copy.card.downloading(status!.cached, status!.total) : copy.card.switching;
  if (state === 'offline') return status!.total > 0 && status!.cached >= status!.total ? copy.card.fromMemory(name) : copy.card.partialMemory(status!.cached, status!.total);
  if (state === 'paused') return copy.card.resting(businessStatus(schedule, new Date(now)).text);
  if (state === 'review') return screenNote(status?.error)?.text || copy.card.playlist(name, playlist?.version || 0);
  return copy.card.playlist(name, playlist?.version || 0);
}

const percent = (status?: ScreenStatus) => status && status.total ? Math.min(100, Math.round((status.cached / status.total) * 100)) : 0;
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// ---- The grid ---------------------------------------------------------------------------------------------------

/** One screen as a seamless cell: TV, name and place, what it shows, status, download progress. */
function ScreenCell({ row, schedule, now, open, connect }: { row: Row; schedule: Schedule; now: number; open: () => void; connect: () => void }) {
  const { screen, status, state } = row;
  const unpaired = state === 'unpaired';
  const label = stateLabel(row, now);
  return <li className="relative flex min-w-0 flex-col gap-4 bg-card p-5 md:p-6">
    <ScreenPicture media={firstPicture(screen.manifest?.items)} orientation={screen.manifest?.orientation || screen.orientation} dim={state === 'offline' || state === 'paused'} unpaired={unpaired}/>
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold leading-5 tracking-[-0.01em]">{screen.name}</h3>
          {screen.location && <p className="truncate text-[13px] leading-[18px] text-muted-foreground">{screen.location}</p>}
        </div>
        {/* Sits above the cell's own button, so it gets its own click. */}
        {unpaired ? <Button variant="outline" size="sm" className="relative z-10" aria-label={copy.card.connectLabel(screen.name)} onClick={connect}>{copy.card.connect}</Button> : <StatusBadge tone={state}>{label}</StatusBadge>}
      </div>
      <p className="mt-2 line-clamp-2 break-words text-[13px] leading-[18px] text-ink-2">{showing(row, schedule, now)}</p>
      {state === 'updating' && !!status?.total && <Progress value={percent(status)} aria-label={copy.card.progress(screen.name)} className="mt-3"/>}
    </div>
    {/* The whole cell opens the drawer: one stretched button, focus ring drawn inside the cell. */}
    <Button variant="ghost" onClick={open} aria-label={copy.card.open(screen.name, label)} className="absolute inset-0 size-auto rounded-none p-0 hover:bg-transparent focus-visible:-outline-offset-2"/>
  </li>;
}

/**
 * Blank cells that close the last row, so the grid's 1 px gap colour never shows as a grey block.
 * Two columns from `sm`, three from `lg`.
 */
function Fillers({ count }: { count: number }) {
  const atSm = (2 - count % 2) % 2, atLg = (3 - count % 3) % 3;
  return <>{[1, 2].map(i => {
    const sm = i <= atSm, lg = i <= atLg;
    if (!sm && !lg) return null;
    return <li key={i} aria-hidden className={cn('hidden bg-card', sm ? 'sm:block' : 'sm:hidden', lg ? 'lg:block' : 'lg:hidden')}/>;
  })}</>;
}

/** A quiet, centred message inside a cell. */
function QuietCell({ children }: { children: React.ReactNode }) {
  return <Cells className="border-b border-line"><div className="flex flex-col items-center gap-3 bg-card px-6 py-16 text-center">{children}</div></Cells>;
}

function EmptyState({ connect }: { connect: () => void }) {
  return <QuietCell>
    <span className="flex size-11 items-center justify-center rounded-[6px] text-muted-ink ring-1 ring-line ring-inset"><Monitor className="size-5" strokeWidth={1.75}/></span>
    <h2 className="mt-1 text-[15px] font-semibold leading-5 tracking-[-0.01em]">{copy.page.empty.title}</h2>
    <p className="max-w-sm text-sm leading-5 text-muted-foreground">{copy.page.empty.text}</p>
    <Button className="mt-2" onClick={connect}><Plus strokeWidth={1.75}/>{copy.page.connect}</Button>
  </QuietCell>;
}

// ---- The drawer -------------------------------------------------------------------------------------------------

type SeeNote = { tone: 'accent' | 'live' | 'offline' | 'review' | 'neutral'; icon: LucideIcon; text: string };

/** What the customers see right now, in one sentence. */
function whatCustomersSee(row: Row, schedule: Schedule, now: number): SeeNote {
  const { screen, status, state, playlist } = row;
  const see = copy.drawer.see;
  const what = see.what(screen.manifest?.playlistName || playlist?.name || '', playlist?.version || 0);
  switch (state) {
    case 'live': return { tone: 'live', icon: Check, text: see.live(what) };
    case 'offline': return status!.total > 0 && status!.cached >= status!.total
      ? { tone: 'live', icon: Check, text: see.offlineSaved(what, status!.total) }
      : { tone: 'offline', icon: TriangleAlert, text: see.offlinePartial(status!.cached, status!.total) };
    case 'updating': return { tone: 'accent', icon: CloudDownload, text: see.updating };
    case 'paused': return { tone: 'neutral', icon: Moon, text: see.resting(businessStatus(schedule, new Date(now)).text) };
    case 'review': return { tone: 'review', icon: TriangleAlert, text: screenNote(status?.error)?.text || see.review };
    case 'unpaired': return { tone: 'neutral', icon: QrCode, text: see.unpaired };
  }
}

/** A ruled drawer section: hairline below, mono caps label on top. */
function DrawerSection({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return <section aria-labelledby={id} className="border-b border-line px-6 py-5 last:border-b-0">
    <h3 id={id} className={SECTION_LABEL}>{label}</h3>
    <div className="mt-3">{children}</div>
  </section>;
}

function DetailRow({ label, children, action }: { label: string; children: React.ReactNode; action?: React.ReactNode }) {
  return <div className="grid grid-cols-[minmax(0,104px)_minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-line py-3 last:border-b-0">
    <dt className="text-[13px] text-muted-foreground">{label}</dt>
    <dd className="min-w-0 break-words text-sm leading-5">{children}</dd>
    <div>{action}</div>
  </div>;
}

function ScreenDrawer({ row, state, now, actions, busy, openPlaylist }: { row: Row; state: AppState; now: number; actions: ScreenActions; busy: boolean; openPlaylist: (id: string) => void }) {
  const { screen, status, playlist } = row;
  const words = copy.drawer;
  const see = whatCustomersSee(row, state.schedule, now);
  const note = row.state === 'live' ? screenNote(status?.error) : undefined;
  const fix = row.state === 'offline' || row.state === 'updating' || row.state === 'review' || row.state === 'unpaired' ? words.fix[row.state] : undefined;
  const files = savedFiles(screen);
  const orientation = screen.orientation || 'landscape';
  const seenAt = status && (t.common.shortDate(status.lastSeen) === t.common.shortDate(new Date(now)) ? t.common.time(status.lastSeen) : `${t.common.shortDate(status.lastSeen)}, ${t.common.time(status.lastSeen)}`);
  const link = 'h-auto p-0 text-sm font-medium';

  return <>
    <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
      <div className="min-w-0">
        {screen.location && <p className={cn(SECTION_LABEL, 'mb-1.5 truncate')}>{screen.location}</p>}
        <SheetTitle className="break-words text-2xl font-semibold leading-8 tracking-[-0.03em]">{screen.name}</SheetTitle>
      </div>
      <SheetClose render={<Button variant="ghost" size="icon-sm" aria-label={words.close}/>}><X strokeWidth={1.75}/></SheetClose>
    </div>

    <div className="min-h-0 flex-1 overflow-y-auto">
      <DrawerSection id="screen-now" label={words.now}>
        <ScreenPicture media={firstPicture(screen.manifest?.items)} orientation={screen.manifest?.orientation || screen.orientation} dim={row.state === 'offline' || row.state === 'paused'} unpaired={row.state === 'unpaired'}/>
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <StatusBadge tone={row.state}>{stateLabel(row, now, true)}</StatusBadge>
            <span className="text-[13px] text-muted-foreground tnum">{seenAt ? words.lastContact(seenAt) : words.neverContact}</span>
          </div>
          <Note icon={see.icon} tone={see.tone}>{see.text}</Note>
          {note && <Note icon={note.tone === 'ok' ? Info : TriangleAlert} tone={note.tone === 'ok' ? 'accent' : 'offline'}>{note.text}</Note>}
        </div>
      </DrawerSection>

      {fix && <DrawerSection id="screen-fix" label={fix.title}>
        <ol className="-mt-1">{fix.steps.map((step, index) => <li key={step} className="flex gap-3 border-b border-line py-3 text-sm leading-5 last:border-b-0">
          <span aria-hidden className="w-5 shrink-0 pt-px font-mono text-xs text-muted-ink tnum">{String(index + 1).padStart(2, '0')}</span>
          <span>{step}</span>
        </li>)}</ol>
      </DrawerSection>}

      <DrawerSection id="screen-details" label={words.details}>
        <dl className="-mt-1">
          <DetailRow label={words.rows.playlist} action={<Button variant="link" className={link} onClick={() => actions.edit(screen)}>{t.common.change}</Button>}>
            {playlist ? <Button variant="link" className={cn(link, 'whitespace-normal text-left font-normal text-foreground')} aria-label={words.openPlaylist(playlist.name)} onClick={() => openPlaylist(playlist.id)}>
              {copy.card.playlist(playlist.name, playlist.version)}
            </Button> : copy.card.nothing}
          </DetailRow>
          <DetailRow label={words.rows.saved}>
            <span className="tnum">{status && status.total ? words.saved(t.common.filesOf(status.cached, status.total), t.common.bytes(files.bytes)) : words.savedNothing}</span>
          </DetailRow>
          <DetailRow label={words.rows.screen} action={<Button variant="link" className={link} onClick={() => actions.edit(screen)}>{t.common.edit}</Button>}>
            {sentence([copy.orientation[orientation], copy.fitLong[screen.fit], screen.muted ? words.audioOff : words.audioOn, screen.layout ? words.ownLayout(copy.layout[screen.layout.type]) : ''].filter(Boolean).join(' · '))}
          </DetailRow>
          <DetailRow label={words.rows.hours}>
            {state.schedule.enabled ? words.hoursVenue(businessStatus(state.schedule, new Date(now)).text) : words.hoursAlways}
          </DetailRow>
          {/* The TV's own words, for whoever helps on the phone. The plain sentence is in the note above. */}
          {row.state === 'review' && status?.error && <DetailRow label={words.rows.report}>
            <span className="font-mono text-xs leading-4 text-muted-foreground">{status.error}</span>
          </DetailRow>}
        </dl>
      </DrawerSection>
    </div>

    <div className="flex flex-wrap items-center gap-2 border-t border-line bg-head px-6 py-4">
      {row.state === 'unpaired'
        // A pairing code always creates a new screen, so a never-connected one gets on air through a fresh link.
        ? <Button onClick={() => actions.reconnect(screen)}><Link2 strokeWidth={1.75}/>{words.newLink}</Button>
        : <>
          <Button disabled={busy} onClick={() => actions.push(screen)}>{busy && <Loader2 className="animate-spin motion-reduce:animate-none"/>}{busy ? words.pushing : words.push}</Button>
          <Button variant="outline" onClick={() => actions.reconnect(screen)}>{words.newLink}</Button>
        </>}
      <Button variant="destructive" className="ml-auto" onClick={() => actions.remove(screen)}>{words.remove}</Button>
    </div>
  </>;
}

// ---- The page ---------------------------------------------------------------------------------------------------

export function ScreensPage({ state, statuses, now, restaurantName, actions, isBusy, selectedId, select, openPlaylist }: {
  state: AppState; statuses: ScreenStatus[]; now: number; restaurantName: string; actions: ScreenActions;
  isBusy: (screen: Screen) => boolean; selectedId: string | null; select: (id: string | null) => void; openPlaylist: (id: string) => void;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  // The drawer keeps showing the last screen while it fades out.
  const [shownId, setShownId] = useState(selectedId);
  if (selectedId && selectedId !== shownId) setShownId(selectedId);

  const rows: Row[] = state.screens.map(screen => {
    const status = statuses.find(s => s.id === screen.id);
    return { screen, status, state: screenState(screen, status, now), playlist: state.playlists.find(p => p.id === screen.playlistId) };
  });
  const live = rows.filter(r => r.state === 'live').length;
  const check = rows.filter(r => NEEDS_A_LOOK.includes(r.state)).length;
  const shown = rows.filter(r => filter === 'all' || (filter === 'live' ? r.state === 'live' : NEEDS_A_LOOK.includes(r.state)));
  const open = !!selectedId && rows.some(r => r.screen.id === selectedId);
  const drawerRow = rows.find(r => r.screen.id === (selectedId || shownId));
  const words = copy.page;
  const facts = `${rows.length ? words.onAir(live, rows.length) : words.none} · ${hoursToday(state.schedule, now)}`;

  return <>
    {/* With no screens the empty state carries the one primary button. */}
    <PageHeader eyebrow={words.eyebrow(restaurantName)} title={words.title} text={facts}
      actions={<Button variant={rows.length ? 'default' : 'outline'} onClick={actions.connect}><Plus strokeWidth={1.75}/>{words.connect}</Button>}/>

    {rows.length ? <>
      <Band className="py-3">
        <Toolbar className="gap-x-4">
          <Tabs value={filter} onValueChange={value => setFilter(value as Filter)}>
            <TabsList aria-label={words.filters.label} className="max-w-full">
              <TabsTrigger value="all" className="tnum">{words.filters.all} · {rows.length}</TabsTrigger>
              <TabsTrigger value="live" className="tnum">{words.filters.live} · {live}</TabsTrigger>
              <TabsTrigger value="check" className="tnum">{words.filters.check} · {check}</TabsTrigger>
            </TabsList>
          </Tabs>
          <span aria-live="polite" className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-ink tnum">{t.common.screens(shown.length)}</span>
          <p className="text-[13px] leading-[18px] text-muted-foreground sm:ml-auto">{state.schedule.enabled ? words.outsideHours : words.alwaysOnNote}</p>
        </Toolbar>
      </Band>
      <Band flush>
        {shown.length ? <Cells className="border-b border-line sm:grid-cols-2 lg:grid-cols-3">
          <ul className="contents">
            {shown.map(row => <ScreenCell key={row.screen.id} row={row} schedule={state.schedule} now={now} open={() => select(row.screen.id)} connect={() => actions.reconnect(row.screen)}/>)}
            <Fillers count={shown.length}/>
          </ul>
        </Cells> : <QuietCell>
          <p className="text-sm text-muted-foreground">{words.noneInFilter}</p>
          <Button variant="outline" size="sm" onClick={() => setFilter('all')}>{words.showAll}</Button>
        </QuietCell>}
      </Band>
    </> : <Band flush><EmptyState connect={actions.connect}/></Band>}

    <Sheet open={open} onOpenChange={value => { if (!value) select(null); }}>
      <SheetContent side="right" showCloseButton={false} className="gap-0 p-0">
        {drawerRow && <ScreenDrawer row={drawerRow} state={state} now={now} actions={actions} busy={isBusy(drawerRow.screen)} openPlaylist={openPlaylist}/>}
      </SheetContent>
    </Sheet>
  </>;
}

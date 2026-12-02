'use client';
import { Clock, Image as ImageIcon, ListVideo, Monitor, Plus, type LucideIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import {
  businessStatus, minutesSince, playlistState, playlistTone, screenState, stateCounts, todayIn, SCREEN_STATES,
  type Attention, type SetupStep,
} from '@/lib/status';
import type { Schedule } from '@/lib/types';
import { t } from '@/i18n';
import { ToCheck, Stepper, Venues, type Props } from './overview';
import { SegmentBar } from './restaurants';
import { MediaThumb } from './media-thumb';
import { StatusBadge, StatusDot } from './status-badge';
import { TvPreview, firstPicture } from './tv-preview';
import { Band, Cell, Cells, Metric } from './boxes';

const copy = t.overview; const words = copy.boxes;

function Box({ title, icon, aside, className, children }: { title?: string; icon?: LucideIcon; aside?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return <Cell title={title} icon={icon} aside={aside} className={className}>{children}</Cell>;
}

function Kpi({ tone, title, value, total, detail }: { tone: Parameters<typeof StatusDot>[0]['tone']; title: string; value: number; total?: number; detail: string }) {
  return <Cell><Metric dot={<StatusDot tone={tone}/>} label={title} value={value} total={total} detail={detail}/></Cell>;
}

const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
/** Today's opening range where the venue is, or null when closed all day. */
function todayHours(schedule: Schedule, now: number) {
  const date = todayIn(schedule.timezone, new Date(now));
  const exception = schedule.exceptions.find(e => e.date === date);
  const day = exception ? { enabled: !exception.closed, open: exception.open, close: exception.close } : schedule.days[new Date(`${date}T12:00:00Z`).getUTCDay()];
  return day?.enabled ? day : null;
}
function minuteNow(timezone: string, now: number) {
  let parts: Intl.DateTimeFormatPart[];
  try { parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: timezone }).formatToParts(now); }
  catch { parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now); }
  return Number(parts.find(p => p.type === 'hour')!.value) * 60 + Number(parts.find(p => p.type === 'minute')!.value);
}

/** A 24 h track with today's open range and a "now" tick. Overnight closes wrap to the start of the day. */
function TodayTrack({ schedule, now }: { schedule: Schedule; now: number }) {
  const hours = todayHours(schedule, now);
  const at = minuteNow(schedule.timezone, now) / 1440 * 100;
  const blocks: [number, number][] = [];
  if (hours) {
    const open = toMinutes(hours.open), close = toMinutes(hours.close);
    if (open === close) blocks.push([0, 1440]);
    else if (open < close) blocks.push([open, close]);
    else blocks.push([open, 1440], [0, close]);
  }
  return <div>
    <div className={cn('relative h-7 rounded-md bg-soft', !hours && 'hatch')}>
      {blocks.map(([from, to]) => <span key={from} className="absolute inset-y-1 rounded bg-primary/85" style={{ left: `${from / 14.4}%`, width: `${(to - from) / 14.4}%` }}/>)}
      <span aria-hidden className="absolute -inset-y-1 w-0.5 rounded-full bg-ink" style={{ left: `${at}%` }}/>
    </div>
    <div className="mt-1.5 flex justify-between text-[11px] text-muted-ink tnum"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
    {hours && <p className="mt-2 text-[13px] text-ink-2 tnum">{hours.open === hours.close ? t.status.business.openAllDay : `${hours.open}–${hours.close}`}</p>}
  </div>;
}

export function OverviewBoxes({ props, items, firstRun, steps, runStep }: { props: Props; items: Attention[]; firstRun: boolean; steps: SetupStep[]; runStep: (id: SetupStep['id']) => void }) {
  const { state, statuses, now, restaurantName } = props;
  const counts = stateCounts(state, statuses, now); const total = state.screens.length;
  const stats = copy.stats;
  const offline = state.screens
    .map(screen => ({ screen, status: statuses.find(s => s.id === screen.id) }))
    .filter(({ screen, status }) => screenState(screen, status, now) === 'offline')
    .map(({ screen, status }) => ({ name: screen.name, minutes: minutesSince(status!.lastSeen, now) }))
    .sort((a, b) => b.minutes - a.minutes)[0];
  const shown = SCREEN_STATES.filter(s => counts[s] > 0);
  const business = businessStatus(state.schedule, new Date(now));
  const own = state.media.filter(m => !m.demo);
  const library = own.length ? own : state.media;
  const photos = library.filter(m => m.type === 'image').length;
  const bytes = library.reduce((sum, m) => sum + m.size, 0);
  const shownItems = firstRun ? items.filter(item => item.kind !== 'waiting') : items;

  return <>
    <Band flush><Cells className="sm:grid-cols-2 lg:grid-cols-4">
    <Kpi tone="live" title={stats.live} value={counts.live} total={total} detail={!total ? stats.noScreens : items.length ? stats.toCheck(items.length) : stats.allGood}/>
    <Kpi tone="updating" title={stats.updating} value={counts.updating} detail={counts.updating ? stats.downloading(counts.updating) : stats.noDownloads}/>
    <Kpi tone="offline" title={stats.offline} value={counts.offline} detail={offline ? stats.offlineLongest(offline.name, t.common.since(offline.minutes)) : stats.noneOffline}/>
    <Kpi tone="unpaired" title={stats.waiting} value={counts.unpaired + counts.paused} detail={stats.waitingDetail(counts.unpaired, counts.paused)}/>
    </Cells></Band>

    <Band flush><Cells className="sm:grid-cols-2 lg:grid-cols-12">

    <Box title={words.status} icon={Monitor} className="sm:col-span-2 lg:col-span-6">
      {total ? <>
        <SegmentBar perScreen={false} segments={shown.map(s => ({ tone: s, count: counts[s] }))} className="h-2.5"/>
        <ul className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2.5 text-[13px] text-ink-2 sm:grid-cols-3">
          {SCREEN_STATES.map(s => <li key={s} className={cn('flex items-center gap-2', !counts[s] && 'opacity-50')}><StatusDot tone={s}/><span className="flex-1">{t.status.screen[s]}</span><span className="font-semibold text-foreground tnum">{counts[s]}</span></li>)}
        </ul>
      </> : <div className="flex flex-1 flex-col items-start justify-between gap-4">
        <SegmentBar perScreen={false} segments={[]} className="h-2.5 w-full"/>
        <p className="text-[13px] leading-[18px] text-muted-foreground">{words.noScreens}</p>
        <Button variant="outline" onClick={props.connect}><Plus strokeWidth={1.75}/>{words.connect}</Button>
      </div>}
    </Box>

    <Box title={words.today} icon={Clock} className="lg:col-span-3" aside={<StatusBadge tone={business.open ? 'live' : 'paused'}>{business.open ? copy.venues.open : copy.venues.closed}</StatusBadge>}>
      {state.schedule.enabled ? <TodayTrack schedule={state.schedule} now={now}/> : <p className="text-[13px] leading-[18px] text-muted-foreground">{words.hoursOff}</p>}
      {state.schedule.enabled && <p className="mt-auto pt-3 text-[13px] text-muted-foreground">{business.text.charAt(0).toUpperCase() + business.text.slice(1)}</p>}
    </Box>

    <Box title={words.media} icon={ImageIcon} className="lg:col-span-3" aside={<Button variant="ghost" size="sm" onClick={() => props.navigate('Media library')}>{words.openMedia}</Button>}>
      <p className="text-[40px] font-semibold leading-none tracking-[-1px] tnum">{library.length}</p>
      <p className="mt-3 text-[13px] text-muted-foreground">{words.mediaText(photos, library.length - photos)} · {words.used(t.common.bytes(bytes))}</p>
      {!!library.length && <div className="mt-4 grid grid-cols-3 gap-1.5">{library.slice(0, 3).map(m => <div key={m.id} className="aspect-video overflow-hidden rounded-md ring-1 ring-line"><MediaThumb item={m}/></div>)}</div>}
    </Box>

    </Cells></Band>

    <Band flush><Cells className="sm:grid-cols-2 lg:grid-cols-12">
    {firstRun
      ? <div className="sm:col-span-2 lg:col-span-8 [&>div]:h-full"><Stepper bare steps={steps} run={runStep}/></div>
      : <div className="sm:col-span-2 lg:col-span-8 [&>div]:h-full"><ToCheck bare items={shownItems} venue={restaurantName} props={props}/></div>}

    <Box title={words.playlists} icon={ListVideo} className="sm:col-span-2 lg:col-span-4" aside={state.playlists.length > 0 && <Button variant="ghost" size="sm" onClick={() => props.navigate('Playlists')}>{words.openPlaylists}</Button>}>
      {state.playlists.length ? <ul className="-mx-2 divide-y divide-line">{state.playlists.slice(0, 4).map(playlist => {
        const status = playlistState(playlist);
        return <li key={playlist.id}><Button variant="ghost" onClick={() => props.openPlaylist(playlist.id)} className="h-auto w-full justify-between gap-3 px-2 py-2.5 font-normal shadow-none">
          <span className="min-w-0 truncate text-left text-sm">{playlist.name}</span><StatusBadge tone={playlistTone[status]}>{t.status.playlist[status]}</StatusBadge>
        </Button></li>;
      })}</ul> : <div className="flex flex-1 flex-col items-start gap-3"><p className="text-[13px] text-muted-foreground">{words.noPlaylists}</p><Button variant="outline" onClick={props.createPlaylist}><Plus strokeWidth={1.75}/>{words.newPlaylist}</Button></div>}
    </Box>

    </Cells></Band>

    {firstRun && shownItems.length > 0 && <Band flush><ToCheck bare items={shownItems} venue={restaurantName} props={props}/></Band>}

    {total > 0 && <Band flush><Box title={words.wall} icon={Monitor} aside={<Button variant="ghost" size="sm" onClick={() => props.navigate('Screens')}>{words.openScreens}</Button>}>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">{state.screens.map(screen => {
        const status = statuses.find(s => s.id === screen.id); const tone = screenState(screen, status, now);
        return <li key={screen.id}><Button variant="ghost" onClick={() => props.openScreen(screen.id)} className="h-auto w-full flex-col items-stretch gap-2 p-1.5 font-normal shadow-none">
          <TvPreview media={firstPicture(screen.manifest?.items)} dim={tone === 'offline'} unpaired={tone === 'unpaired'}/>
          <span className="flex items-center justify-between gap-2"><span className="truncate text-left text-sm font-medium">{screen.name}</span><StatusDot tone={tone}/></span>
        </Button></li>;
      })}</ul>
    </Box></Band>}

    <Band flush><Venues bare props={props} problems={items.length}/></Band>
  </>;
}

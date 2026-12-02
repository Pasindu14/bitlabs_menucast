'use client';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, CircleAlert, Loader2, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DEFAULT_RESTART, restartClashes } from '@/lib/restart';
import { todayIn } from '@/lib/status';
import type { DayHours, Schedule } from '@/lib/types';
import { t } from '@/i18n';
import { cn } from 'cn';
import { Band, Cells, Eyebrow } from './boxes';
import { Choice } from './choice';
import { DatePicker, calendarLocale, formatDay, parseDay } from './date-picker';
import { FormField } from './form-field';
import { Note, PageHeader, SectionHeader } from './page';
import { StatusBadge } from './status-badge';

const copy = t.hours;
type Exception = Schedule['exceptions'][number];
type Errors = { timezone?: string; hours?: string; restart?: string };

/** Monday first, as Italian calendars are; the schedule itself is indexed from Sunday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const DAY_NAME = (index: number) => t.common.weekdaysFromMonday[(index + 6) % 7];
/** The server keeps at most this many special days. */
const MAX_EXCEPTIONS = 100;
const ENGLISH_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const minutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5));
const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const timezoneOptions = (current: string) => {
  const known = Object.entries(copy.timezone.options).map(([value, label]) => ({ value, label: `${label} · ${value}` }));
  return !current || known.some(o => o.value === current) ? known : [...known, { value: current, label: current }];
};
const shortDate = (date: string) => { const day = parseDay(date); return day ? day.toLocaleDateString(t.common.locale, { day: 'numeric', month: 'short' }).replace('.', '') : date; };
const longDate = (date: string) => { const day = parseDay(date); return day ? day.toLocaleDateString(t.common.locale, { weekday: 'long', day: 'numeric', month: 'long' }) : date; };
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Easter Sunday (anonymous Gregorian algorithm), for the Pasqua and Pasquetta names. */
function easter(year: number) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}
/** The Italian holiday on that date, for display only; otherwise the weekday. */
function dayName(date: string) {
  const day = parseDay(date); if (!day) return '';
  const fixed = copy.holidays[date.slice(5)]; if (fixed) return fixed;
  const sunday = easter(day.getFullYear());
  if (formatDay(sunday) === date) return copy.easter;
  sunday.setDate(sunday.getDate() + 1);
  if (formatDay(sunday) === date) return copy.easterMonday;
  return day.toLocaleDateString(t.common.locale, { weekday: 'long' });
}

/**
 * Orari: the weekly timeline, the month calendar and the special days.
 * `draft` holds unsaved edits. The parent keeps it, so changing page never throws them away.
 */
export function HoursPage({ schedule, screenCount, draft, onDraft, busy, save }: { schedule: Schedule; screenCount: number; draft: Schedule | null; onDraft: (d: Schedule | null) => void; busy: boolean; save: (value: Schedule) => Promise<unknown> }) {
  const [errors, setErrors] = useState<Errors>({});
  const [dayEditor, setDayEditor] = useState<{ date: string; kind: 'closed' | 'hours' } | null>(null);
  const [holidays, setHolidays] = useState(false);
  const value = draft ?? schedule;
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(schedule);
  const restart = value.restart ?? DEFAULT_RESTART;
  const today = todayIn(value.timezone);

  const change = (next: Partial<Schedule>) => onDraft({ ...value, ...next });
  const setExceptions = (exceptions: Exception[]) => { change({ exceptions }); setErrors(v => ({ ...v, hours: undefined, restart: undefined })); };

  function submit() {
    const next: Errors = {};
    const clashes = restartClashes({ ...value, restart }).map(when => ENGLISH_DAYS.includes(when) ? t.common.weekdays[ENGLISH_DAYS.indexOf(when)] : shortDate(when));
    if (clashes.length) next.restart = copy.restart.clash(clashes);
    try { new Intl.DateTimeFormat('en', { timeZone: value.timezone.trim() }); } catch { next.timezone = copy.errors.timezone; }
    if (value.days.some(d => d.enabled && (!isTime(d.open) || !isTime(d.close)))) next.hours = copy.errors.times;
    if (value.exceptions.some(x => !x.date)) next.hours = copy.errors.date;
    setErrors(next); if (next.timezone || next.hours || next.restart) return;
    void save({ ...value, restart, timezone: value.timezone.trim() }).then(() => onDraft(null)).catch(() => {});
  }
  const problem = errors.hours || errors.restart || errors.timezone;

  return <>
    <PageHeader eyebrow={copy.eyebrow} title={copy.title} text={value.enabled ? copy.facts(value.timezone) : copy.factsOff}
      actions={<>
        {dirty && <Button variant="outline" disabled={busy} onClick={() => { onDraft(null); setErrors({}); }}>{copy.discard}</Button>}
        <Button disabled={busy || !dirty} onClick={submit}>{busy && <Loader2 className="animate-spin motion-reduce:animate-none"/>}{busy ? copy.saving : copy.save(screenCount)}</Button>
      </>}/>
    {problem && <Band className="py-4"><Note icon={CircleAlert} tone="review"><p className="font-medium">{copy.errors.title}</p><p>{problem}</p></Note></Band>}

    <Band flush><Cells className="lg:grid-cols-12">
      <WeekCell value={value} errors={errors} change={change}
        setTimezone={timezone => { change({ timezone }); setErrors(v => ({ ...v, timezone: undefined })); }}
        clearHoursError={() => setErrors(v => ({ ...v, hours: undefined, restart: undefined }))}/>
      {/* The right column: calendar over special days, as cells; the last one stretches to the week's height. */}
      <Cells className="sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:grid-rows-[auto_1fr]">
        <MonthCell exceptions={value.exceptions} today={today} open={date => setDayEditor({ date, kind: 'closed' })}/>
        <SpecialDays exceptions={value.exceptions} today={today} invalid={errors.hours === copy.errors.date}
          edit={date => setDayEditor({ date, kind: 'closed' })}
          remove={index => setExceptions(value.exceptions.filter((_, i) => i !== index))}
          addClosed={() => setDayEditor({ date: '', kind: 'closed' })} addHours={() => setDayEditor({ date: '', kind: 'hours' })} addHolidays={() => setHolidays(true)}/>
      </Cells>
    </Cells></Band>
    <RestartRow restart={restart} error={errors.restart} setRestart={next => { change({ restart: next }); setErrors(v => ({ ...v, restart: undefined })); }}/>

    {dayEditor && <SpecialDayDialog key={`${dayEditor.date}-${dayEditor.kind}`} start={dayEditor} exceptions={value.exceptions} close={() => setDayEditor(null)}
      apply={next => { setExceptions(next); setDayEditor(null); }}/>}
    <HolidayDialog open={holidays} exceptions={value.exceptions} close={() => setHolidays(false)} apply={next => { setExceptions(next); setHolidays(false); }}/>
  </>;
}

/** A cell with no padding of its own, for cells made of ruled rows. */
function Bare({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('flex min-w-0 flex-col bg-card', className)}>{children}</div>;
}

/** Weekday rows and their tick header share one grid: name · track · summary (the summary wraps under the track when narrow). */
const ROW_GRID = 'grid grid-cols-[84px_minmax(0,1fr)] gap-x-4 sm:grid-cols-[104px_minmax(0,1fr)_132px] lg:grid-cols-[84px_minmax(0,1fr)] xl:grid-cols-[96px_minmax(0,1fr)_128px]';
const MONO = 'font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.12em] text-muted-ink';

// ---- Ogni settimana ---------------------------------------------------------------------------------------------

function WeekCell({ value, errors, change, setTimezone, clearHoursError }: {
  value: Schedule; errors: Errors; change: (next: Partial<Schedule>) => void; setTimezone: (timezone: string) => void; clearHoursError: () => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  // The day "Copia … su tutti" copies: the last one edited, else the first open day.
  const [source, setSource] = useState<number>(() => WEEK.find(d => value.days[d]?.enabled) ?? 1);
  const setDay = (index: number, next: Partial<DayHours>) => { setSource(index); clearHoursError(); change({ days: value.days.map((d, i) => i === index ? { ...d, ...next } : d) }); };
  const copyToAll = (index: number) => { clearHoursError(); change({ days: value.days.map(() => ({ ...value.days[index] })) }); };

  return <Bare className="lg:col-span-8">
    <SectionHeader title={copy.week.title} aside={<Button variant="link" className="h-auto p-0" onClick={() => copyToAll(source)}>{copy.week.copy(source)}</Button>}/>
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line px-5 py-4 md:px-6">
      <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
        <Switch id="hours-enabled" className="mt-0.5" checked={value.enabled} onCheckedChange={enabled => change({ enabled })}/>
        <div className="min-w-0"><Label htmlFor="hours-enabled" className="text-sm font-medium">{copy.master.label}</Label><p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{value.enabled ? copy.master.on : copy.master.off}</p></div>
      </div>
      <div className="w-full sm:w-60">
        <Choice label={copy.timezone.label} value={value.timezone} onChange={setTimezone} options={timezoneOptions(value.timezone)}/>
        {errors.timezone && <p className="mt-1 text-[13px] text-review-ink">{errors.timezone}</p>}
      </div>
    </div>

    <div className={cn(!value.enabled && 'opacity-60')}>
      <div className={cn(ROW_GRID, 'border-b border-line bg-head px-5 py-2.5 md:px-6')} aria-hidden>
        <span className={MONO}>{copy.week.day}</span>
        <span className={cn('relative h-4 tnum', MONO)}>
          {copy.week.ticks.map((tick, i) => <span key={tick} className={cn('absolute top-0', i === 0 ? 'left-0' : i === 4 ? 'right-0' : '-translate-x-1/2')} style={i > 0 && i < 4 ? { left: `${i * 25}%` } : undefined}>{tick}</span>)}
        </span>
      </div>
      <ul className="divide-y divide-line">
        {WEEK.map(index => <li key={index}>
          <Popover open={editing === index} onOpenChange={open => setEditing(open ? index : null)}>
            <PopoverTrigger render={<Button variant="ghost" aria-label={copy.week.edit(DAY_NAME(index))}
              className={cn(ROW_GRID, 'h-auto w-full items-center gap-y-1 rounded-none px-5 py-3 text-left font-normal md:px-6')}/>}>
              <DayRow days={value.days} index={index}/>
            </PopoverTrigger>
            <PopoverContent align="center" className="w-80 gap-4 p-4">
              <DayEditor hours={value.days[index]} name={DAY_NAME(index)} change={next => setDay(index, next)}
                copyAll={() => { copyToAll(index); setEditing(null); }} done={() => setEditing(null)}/>
            </PopoverContent>
          </Popover>
        </li>)}
      </ul>
    </div>
    {errors.hours && errors.hours !== copy.errors.date && <p className="border-t border-line px-5 py-3 text-[13px] text-review-ink md:px-6">{errors.hours}</p>}
  </Bare>;
}

/** The night restart: its own ruled row under the week. */
function RestartRow({ restart, error, setRestart }: { restart: { enabled: boolean; time: string }; error?: string; setRestart: (next: { enabled: boolean; time: string }) => void }) {
  return <Band className="py-4 md:py-5">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <RotateCw className="size-4 shrink-0 text-muted-ink" strokeWidth={1.75}/>
      <div className="min-w-0 flex-1 basis-60">
        <Eyebrow>{copy.restart.toggle}</Eyebrow>
        <p className="mt-1 text-sm leading-5 text-ink-2">{restart.enabled ? copy.restart.on(restart.time) : copy.restart.off}</p>
      </div>
      <div className="flex items-center gap-3">
        <Input type="time" aria-label={copy.restart.time} className="w-28 font-mono text-sm" value={restart.time} disabled={!restart.enabled} aria-invalid={!!error || undefined}
          onChange={e => e.target.value && setRestart({ ...restart, time: e.target.value })}/>
        <Switch aria-label={copy.restart.toggle} checked={restart.enabled} onCheckedChange={enabled => setRestart({ ...restart, enabled })}/>
      </div>
    </div>
    {error && <p className="mt-2 text-[13px] text-review-ink">{error}</p>}
  </Band>;
}

/** One weekday: name, 24 h track with the open block (and last night's spill), short summary. */
function DayRow({ days, index }: { days: DayHours[]; index: number }) {
  const day = days[index]; const previous = days[(index + 6) % 7];
  const valid = (d?: DayHours) => !!d?.enabled && isTime(d.open) && isTime(d.close);
  const open = valid(day) ? minutes(day.open) : 0, close = valid(day) ? minutes(day.close) : 0;
  const overnight = valid(day) && open > close;
  const allDay = valid(day) && open === close;
  const spill = valid(previous) && minutes(previous.open) > minutes(previous.close) && minutes(previous.close) > 0 ? minutes(previous.close) : 0;
  const block = !valid(day) ? null : allDay ? { from: 0, to: 1440, label: copy.week.allDay } : { from: open, to: overnight ? 1440 : close, label: copy.week.block(day.open, day.close, overnight) };
  const summary = !day.enabled ? copy.week.closed : allDay ? copy.week.allDay : overnight ? copy.week.overnight : valid(day) ? copy.week.range(day.open, day.close) : '';

  return <>
    <span className={cn('truncate text-sm font-medium', !day.enabled && 'text-muted-foreground')}>{DAY_NAME(index)}</span>
    <span className={cn('relative block h-8 overflow-hidden rounded-[4px] bg-soft ring-1 ring-line ring-inset', !day.enabled && 'hatch')}>
      {/* Quarter-day guides behind the blocks, matching the 06 · 12 · 18 ticks. */}
      {[25, 50, 75].map(at => <span key={at} aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: `${at}%` }}/>)}
      {!!spill && <span title={copy.week.spill(previous.close)} className="absolute inset-y-1 left-0 rounded-r-[3px] bg-primary/70" style={{ width: `max(4px, ${(spill / 1440) * 100}%)` }}/>}
      {block && <span className="absolute inset-y-1 flex items-center justify-center overflow-hidden rounded-[3px] bg-primary px-2 font-mono text-xs font-medium whitespace-nowrap text-primary-foreground"
        style={{ left: `${(block.from / 1440) * 100}%`, width: `max(6px, ${((block.to - block.from) / 1440) * 100}%)` }}>
        {/* Short blocks hide the label: the summary and the editor still say the times. */}
        {(block.to - block.from) / 1440 >= 0.22 && block.label}
      </span>}
    </span>
    <span className="col-start-2 truncate text-[13px] text-muted-foreground tnum sm:col-start-auto lg:col-start-2 xl:col-start-auto">{summary}</span>
  </>;
}

function DayEditor({ hours, name, change, copyAll, done }: { hours: DayHours; name: string; change: (next: Partial<DayHours>) => void; copyAll: () => void; done: () => void }) {
  const id = `day-${name}`;
  return <>
    <div className="flex items-center justify-between gap-3">
      <p className="text-[15px] font-semibold leading-5">{name}</p>
      <div className="flex items-center gap-2"><Label htmlFor={`${id}-open`} className="text-[13px] text-muted-foreground">{hours.enabled ? copy.day.open : copy.day.closed}</Label><Switch id={`${id}-open`} checked={hours.enabled} onCheckedChange={enabled => change({ enabled })}/></div>
    </div>
    {hours.enabled && <>
      <div className="grid grid-cols-2 gap-3">
        <FormField label={copy.day.opens} htmlFor={`${id}-from`}><Input id={`${id}-from`} type="time" className="font-mono" value={hours.open} aria-invalid={!isTime(hours.open) || undefined} onChange={e => change({ open: e.target.value })}/></FormField>
        <FormField label={copy.day.closes} htmlFor={`${id}-to`}><Input id={`${id}-to`} type="time" className="font-mono" value={hours.close} aria-invalid={!isTime(hours.close) || undefined} onChange={e => change({ close: e.target.value })}/></FormField>
      </div>
      <p className="text-[13px] leading-[18px] text-muted-foreground">{copy.day.hint}</p>
    </>}
    <div className="flex items-center justify-between gap-3">
      <Button variant="link" className="h-auto p-0" onClick={copyAll}>{copy.day.copyAll}</Button>
      <Button variant="outline" size="sm" onClick={done}>{copy.day.done}</Button>
    </div>
  </>;
}

// ---- Calendar and special days ----------------------------------------------------------------------------------

function MonthCell({ exceptions, today, open }: { exceptions: Exception[]; today: string; open: (date: string) => void }) {
  const todayDate = parseDay(today) ?? new Date();
  const [month, setMonth] = useState(() => new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
  const shift = (by: number) => setMonth(m => new Date(m.getFullYear(), m.getMonth() + by, 1));
  const days = (closed: boolean) => exceptions.filter(x => x.date && x.closed === closed).map(x => parseDay(x.date)).filter((d): d is Date => !!d);

  return <Bare>
    <SectionHeader title={capitalize(month.toLocaleDateString(t.common.locale, { month: 'long', year: 'numeric' }))}
      aside={<span className="-mr-1.5 flex gap-1">
        <Button variant="ghost" size="icon-sm" aria-label={copy.calendar.previous} onClick={() => shift(-1)}><ChevronLeft strokeWidth={1.75}/></Button>
        <Button variant="ghost" size="icon-sm" aria-label={copy.calendar.next} onClick={() => shift(1)}><ChevronRight strokeWidth={1.75}/></Button>
      </span>}/>
    <div className="px-5 py-4 md:px-6">
      <Calendar locale={calendarLocale} weekStartsOn={1} month={month} onMonthChange={setMonth} hideNavigation showOutsideDays={false} today={todayDate}
        onDayClick={date => open(formatDay(date))}
        formatters={{ formatWeekdayName: date => date.toLocaleDateString(t.common.locale, { weekday: 'narrow' }) }}
        modifiers={{ closed: days(true), special: days(false) }}
        modifiersClassNames={{
          closed: '[&>button]:bg-review-tint [&>button]:font-medium [&>button]:text-review-ink',
          special: '[&>button]:bg-accent-soft [&>button]:font-medium [&>button]:text-accent-ink',
        }}
        className="w-full bg-transparent p-0 [--cell-radius:4px] [--cell-size:--spacing(9)]"
        classNames={{ root: 'w-full', month_caption: 'sr-only', weekday: 'flex-1 font-mono text-[11px] font-medium uppercase text-muted-ink select-none', today: '[&>button]:bg-ink [&>button]:font-medium [&>button]:text-white [&>button]:hover:bg-ink [&>button]:hover:text-white' }}/>
    </div>
    <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 border-t border-line px-5 py-3 md:px-6">
      <span className={cn('flex items-center gap-1.5', MONO)}><span aria-hidden className="size-2.5 rounded-[2px] bg-review-tint ring-1 ring-review/30"/>{copy.calendar.legendClosed}</span>
      <span className={cn('flex items-center gap-1.5', MONO)}><span aria-hidden className="size-2.5 rounded-[2px] bg-accent-soft ring-1 ring-primary/30"/>{copy.calendar.legendSpecial}</span>
    </p>
  </Bare>;
}

function SpecialBadge({ exception }: { exception: Exception }) {
  if (exception.closed) return <StatusBadge tone="review">{copy.special.closed}</StatusBadge>;
  return <span className="inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-accent-soft px-2 font-mono text-xs font-medium text-accent-ink">
    <span aria-hidden className="size-1.5 rounded-full bg-primary"/>{copy.special.hours(exception.open, exception.close)}
  </span>;
}

function SpecialDays({ exceptions, today, invalid, edit, remove, addClosed, addHours, addHolidays }: {
  exceptions: Exception[]; today: string; invalid: boolean; edit: (date: string) => void; remove: (index: number) => void; addClosed: () => void; addHours: () => void; addHolidays: () => void;
}) {
  const rows = exceptions.map((exception, index) => ({ exception, index })).sort((a, b) => (a.exception.date || '9999').localeCompare(b.exception.date || '9999'));
  return <Bare>
    <SectionHeader title={copy.special.title} aside={rows.length > 0 && <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-ink tnum">{rows.length}</span>}/>
    <div className="flex flex-1 flex-col">
      {rows.length ? <ul className="divide-y divide-line">
        {rows.map(({ exception, index }) => {
          const past = !!exception.date && exception.date < today;
          return <li key={index} className={cn('flex items-center gap-2 px-5 py-2 md:px-6', past && 'opacity-60')}>
            <Button variant="ghost" className="-ml-2 h-auto min-w-0 flex-1 justify-start gap-3 px-2 py-1 font-normal" aria-label={copy.special.edit(longDate(exception.date))} onClick={() => edit(exception.date)}>
              <span className={cn('w-12 shrink-0 text-left text-sm font-medium tnum', invalid && !exception.date && 'text-review-ink')}>{exception.date ? shortDate(exception.date) : '—'}</span>
              <span className="min-w-0 truncate text-left text-sm text-ink-2">{exception.date ? capitalize(dayName(exception.date)) : copy.pickDay}{past && ` · ${copy.special.past}`}</span>
            </Button>
            <SpecialBadge exception={exception}/>
            <Button variant="ghost" size="sm" className="-mr-2 text-muted-foreground" aria-label={copy.special.removeLabel(exception.date ? longDate(exception.date) : copy.pickDay)} onClick={() => remove(index)}>{copy.special.remove}</Button>
          </li>;
        })}
      </ul> : <p className="flex flex-1 items-center justify-center px-5 py-8 text-center text-[13px] leading-[18px] text-muted-foreground md:px-6">{copy.special.empty}</p>}
      <div className="mt-auto flex flex-wrap gap-2 border-t border-line px-5 py-4 md:px-6">
        <Button variant="outline" size="sm" onClick={addClosed}>{copy.special.addClosed}</Button>
        <Button variant="outline" size="sm" onClick={addHours}>{copy.special.addHours}</Button>
        <Button variant="outline" size="sm" onClick={addHolidays}>{copy.special.addHoliday}</Button>
      </div>
    </div>
  </Bare>;
}

/** Adds or changes one special day. Opened from the calendar, the list, or the add buttons. */
function SpecialDayDialog({ start, exceptions, close, apply }: { start: { date: string; kind: 'closed' | 'hours' }; exceptions: Exception[]; close: () => void; apply: (exceptions: Exception[]) => void }) {
  const existingIndex = start.date ? exceptions.findIndex(x => x.date === start.date) : -1;
  const existing = existingIndex >= 0 ? exceptions[existingIndex] : undefined;
  const [date, setDate] = useState(start.date);
  const [kind, setKind] = useState<'closed' | 'hours'>(existing ? (existing.closed ? 'closed' : 'hours') : start.kind);
  const [open, setOpen] = useState(existing && !existing.closed ? existing.open : '19:00');
  const [closeAt, setCloseAt] = useState(existing && !existing.closed ? existing.close : '23:00');
  const [error, setError] = useState('');

  function save() {
    if (!date) { setError(copy.errors.date); return; }
    if (kind === 'hours' && (!isTime(open) || !isTime(closeAt))) { setError(copy.errors.times); return; }
    const clash = exceptions.findIndex(x => x.date === date);
    if (clash >= 0 && clash !== existingIndex) { setError(copy.errors.duplicate); return; }
    if (existingIndex < 0 && exceptions.length >= MAX_EXCEPTIONS) { setError(copy.errors.tooMany(MAX_EXCEPTIONS)); return; }
    const next: Exception = kind === 'closed' ? { date, closed: true, open: existing?.open || '08:00', close: existing?.close || '22:00' } : { date, closed: false, open, close: closeAt };
    apply(existingIndex >= 0 ? exceptions.map((x, i) => i === existingIndex ? next : x) : [...exceptions, next]);
  }

  return <Dialog open onOpenChange={value => { if (!value) close(); }}><DialogContent className="sm:max-w-md">
    <DialogHeader><DialogTitle>{existing ? capitalize(longDate(existing.date)) : copy.dayDialog.title}</DialogTitle><DialogDescription>{copy.dayDialog.text}</DialogDescription></DialogHeader>
    <div className="space-y-4">
      <FormField label={copy.dayDialog.date} error={error === copy.errors.date || error === copy.errors.duplicate ? error : undefined}>
        <DatePicker label={copy.dayDialog.date} value={date} invalid={error === copy.errors.date || error === copy.errors.duplicate} className="sm:w-full" onChange={next => { setDate(next); setError(''); }}/>
      </FormField>
      <FormField label={copy.dayDialog.kind}>
        <Tabs value={kind} onValueChange={next => { setKind(next as 'closed' | 'hours'); setError(''); }}>
          <TabsList className="w-full"><TabsTrigger value="closed">{copy.dayDialog.closed}</TabsTrigger><TabsTrigger value="hours">{copy.dayDialog.hours}</TabsTrigger></TabsList>
        </Tabs>
      </FormField>
      {kind === 'hours' && <div className="grid grid-cols-2 gap-3">
        <FormField label={copy.day.opens} htmlFor="special-from"><Input id="special-from" type="time" className="font-mono" value={open} aria-invalid={(!!error && !isTime(open)) || undefined} onChange={e => { setOpen(e.target.value); setError(''); }}/></FormField>
        <FormField label={copy.day.closes} htmlFor="special-to"><Input id="special-to" type="time" className="font-mono" value={closeAt} aria-invalid={(!!error && !isTime(closeAt)) || undefined} onChange={e => { setCloseAt(e.target.value); setError(''); }}/></FormField>
      </div>}
      {error && error !== copy.errors.date && error !== copy.errors.duplicate && <p className="text-[13px] text-review-ink">{error}</p>}
    </div>
    <DialogFooter>
      {existing && <Button variant="destructive" className="sm:mr-auto" onClick={() => apply(exceptions.filter((_, i) => i !== existingIndex))}>{copy.dayDialog.remove}</Button>}
      <Button variant="outline" onClick={close}>{t.common.cancel}</Button>
      <Button onClick={save}>{existing ? copy.dayDialog.update : copy.dayDialog.save}</Button>
    </DialogFooter>
  </DialogContent></Dialog>;
}

/** "Chiuso per ferie": one closed special day for every day of the range. */
function HolidayDialog({ open, exceptions, close, apply }: { open: boolean; exceptions: Exception[]; close: () => void; apply: (exceptions: Exception[]) => void }) {
  const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [error, setError] = useState('');
  const range: string[] = [];
  const first = parseDay(from), last = parseDay(to);
  if (first && last && last >= first) for (const d = new Date(first); d <= last && range.length <= MAX_EXCEPTIONS; d.setDate(d.getDate() + 1)) range.push(formatDay(d));

  const dismiss = () => { setFrom(''); setTo(''); setError(''); close(); };
  function save() {
    if (!first || !last) { setError(copy.errors.date); return; }
    if (last < first) { setError(copy.errors.range); return; }
    const kept = exceptions.filter(x => !range.includes(x.date));
    if (kept.length + range.length > MAX_EXCEPTIONS) { setError(copy.errors.tooMany(MAX_EXCEPTIONS)); return; }
    apply([...kept, ...range.map(date => ({ date, closed: true, open: '08:00', close: '22:00' }))]);
    setFrom(''); setTo(''); setError('');
  }

  return <Dialog open={open} onOpenChange={value => { if (!value) dismiss(); }}><DialogContent className="sm:max-w-md">
    <DialogHeader><DialogTitle>{copy.holidayDialog.title}</DialogTitle><DialogDescription>{copy.holidayDialog.text}</DialogDescription></DialogHeader>
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={copy.holidayDialog.from}><DatePicker label={copy.holidayDialog.from} value={from} invalid={!!error && !first} className="sm:w-full" onChange={next => { setFrom(next); if (!to || to < next) setTo(next); setError(''); }}/></FormField>
      <FormField label={copy.holidayDialog.to}><DatePicker label={copy.holidayDialog.to} value={to} invalid={!!error && (!last || error === copy.errors.range)} className="sm:w-full" onChange={next => { setTo(next); setError(''); }}/></FormField>
    </div>
    {error && <p className="text-[13px] text-review-ink">{error}</p>}
    <DialogFooter>
      <Button variant="outline" onClick={dismiss}>{t.common.cancel}</Button>
      <Button onClick={save}>{copy.holidayDialog.save(range.length)}</Button>
    </DialogFooter>
  </DialogContent></Dialog>;
}

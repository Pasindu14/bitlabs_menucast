'use client';
import { useState } from 'react';
import { Check, Clock3, Loader2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { DEFAULT_RESTART, restartClashMessage } from '@/lib/restart';
import { todayIn } from '@/lib/status';
import { type DayHours, type Schedule } from '@/lib/types';
import { cn } from 'cn';
import { Choice } from './choice';
import { DatePicker } from './date-picker';
import { FormField } from './form-field';

// Timezones offered for business hours. Add more here as restaurants in new countries come on board.
const TIMEZONES = [{ value: 'Europe/Rome', label: 'Italy (Rome) · CET/CEST' }, { value: 'Asia/Colombo', label: 'Sri Lanka (Colombo) · UTC+5:30' }];
// Keeps a previously saved timezone selectable even if it is not in the list.
const timezoneOptions = (current: string) => TIMEZONES.some(t => t.value === current) || !current ? TIMEZONES : [...TIMEZONES, { value: current, label: current }];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
type Errors = { timezone?: string; hours?: string; restart?: string };

/** `draft` holds unsaved edits. The parent keeps it, so changing page never throws them away. */
export function ScheduleEditor({ schedule, draft, onDraft, busy, save }: { schedule: Schedule; draft: Schedule | null; onDraft: (draft: Schedule | null) => void; busy: boolean; save: (value: Schedule) => Promise<unknown> }) {
  const [errors, setErrors] = useState<Errors>({});
  const value = draft ?? schedule; const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(schedule);
  const restart = value.restart ?? DEFAULT_RESTART;
  const change = (next: Partial<Schedule>) => onDraft({ ...value, ...next });
  const setRestart = (next: { enabled: boolean; time: string }) => { change({ restart: next }); setErrors(v => ({ ...v, restart: undefined })); };
  const setDay = (index: number, next: Partial<DayHours>) => change({ days: value.days.map((d, i) => i === index ? { ...d, ...next } : d) });

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    next.restart = restartClashMessage({ ...value, restart });
    try { new Intl.DateTimeFormat('en', { timeZone: value.timezone.trim() }); } catch { next.timezone = 'Choose your restaurant timezone.'; }
    if (value.days.some(d => d.enabled && (!d.open || !d.close))) next.hours = 'Set an opening and closing time for every open day.';
    if (value.exceptions.some(x => !x.date)) next.hours = 'Pick a date for every holiday closure.';
    setErrors(next); if (next.timezone || next.hours || next.restart) return;
    void save({ ...value, restart, timezone: value.timezone.trim() }).then(() => onDraft(null)).catch(() => {});
  }
  const problem = errors.restart || errors.hours || errors.timezone;

  return <form noValidate className="grid items-start gap-6 xl:grid-cols-[1fr_310px]" onSubmit={submit}>
    <Card className="shadow-none">
      <CardHeader className="flex flex-row items-center justify-between"><div><CardTitle className="text-sm">Automatic quiet hours</CardTitle><CardDescription className="mt-2 text-xs">{value.enabled ? 'Your screens go black when the kitchen closes.' : 'Off: screens play all day. Turn on to set opening hours.'}</CardDescription></div><Switch aria-label="Enable business hours" checked={value.enabled} onCheckedChange={enabled => change({ enabled })}/></CardHeader>
      <CardContent className="space-y-6">
        <FormField label="Restaurant timezone" error={errors.timezone} hint="Opening and closing times follow this timezone."><Choice label="Restaurant timezone" value={value.timezone} onChange={timezone => { change({ timezone }); setErrors(v => ({ ...v, timezone: undefined })); }} options={timezoneOptions(value.timezone)}/></FormField>
        <Separator/>
        <div className={cn('space-y-4 transition-opacity duration-200', !value.enabled && 'opacity-60')}>{[1, 2, 3, 4, 5, 6, 0].map(index => <div key={index} className="flex min-h-9 flex-wrap items-center gap-3">
          <Switch aria-label={`${DAYS[index]} open`} checked={value.days[index].enabled} disabled={!value.enabled} onCheckedChange={enabled => setDay(index, { enabled })}/>
          <Label className="w-20 text-xs">{DAYS[index]}</Label>
          {value.days[index].enabled ? <div className="flex items-center gap-2">
            <Input aria-label={`${DAYS[index]} opening time`} type="time" className="w-32 min-w-32 text-sm sm:w-36 sm:min-w-36" value={value.days[index].open} disabled={!value.enabled} onChange={e => setDay(index, { open: e.target.value })}/>
            <span className="text-xs text-muted-foreground">to</span>
            <Input aria-label={`${DAYS[index]} closing time`} type="time" className="w-32 min-w-32 text-sm sm:w-36 sm:min-w-36" value={value.days[index].close} disabled={!value.enabled} onChange={e => setDay(index, { close: e.target.value })}/>
          </div> : <Badge variant="secondary">Closed</Badge>}
        </div>)}</div>
        <p className="text-xs text-muted-foreground">Closing before opening means overnight hours. Matching times mean open all day.</p>
        <Separator/>
        <div className="flex items-center justify-between"><Label>Holiday closures</Label><Button type="button" variant="outline" size="sm" onClick={() => change({ exceptions: [...value.exceptions, { date: todayIn(value.timezone), closed: true, open: '08:00', close: '22:00' }] })}><Plus/>Add date</Button></div>
        {value.exceptions.map((exception, index) => <div key={index} className="flex items-center gap-3 animate-in fade-in-0 duration-200"><DatePicker label={`Holiday ${index + 1}`} value={exception.date} invalid={!!errors.hours && !exception.date} onChange={date => change({ exceptions: value.exceptions.map((v, i) => i === index ? { ...v, date } : v) })}/><Badge variant="secondary">Closed</Badge><Button type="button" variant="ghost" size="icon" aria-label={`Remove holiday ${index + 1}`} onClick={() => change({ exceptions: value.exceptions.filter((_, i) => i !== index) })}><X/></Button></div>)}
        {errors.hours && <Alert variant="destructive"><AlertDescription>{errors.hours}</AlertDescription></Alert>}
        <Separator/>
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4"><div><p className="text-sm font-medium">Nightly restart</p><p className="mt-1 max-w-md text-xs text-muted-foreground">Screens restart once a day to stay fast. It takes about 2 seconds and works without internet.</p></div><Switch aria-label="Enable nightly restart" checked={restart.enabled} onCheckedChange={enabled => setRestart({ ...restart, enabled })}/></div>
          <FormField label="Restart time" htmlFor="restart-time" error={errors.restart} hint={value.enabled ? 'Pick a time when the restaurant is closed, so nobody sees it.' : 'Screens play all day, so the restart waits for the current video or image to finish.'}><div className="w-40!"><Input id="restart-time" type="time" className="w-full text-sm" value={restart.time} disabled={!restart.enabled} aria-invalid={!!errors.restart} onChange={e => e.target.value && setRestart({ ...restart, time: e.target.value })}/></div></FormField>
        </div>
      </CardContent>
    </Card>
    <Card className="border-[#ffd9c7] bg-[#fff6f1] shadow-none"><CardHeader><Clock3 className="mb-3 size-7 text-brand"/><CardTitle className="text-base">Let your screens rest.</CardTitle><CardDescription className="text-xs leading-relaxed">The schedule is saved on each screen, so quiet hours still work when the internet drops.</CardDescription></CardHeader><CardContent className="space-y-4 text-xs leading-relaxed text-muted-foreground"><p>At closing time, playback and audio stop. At opening time, your saved playlist starts again.</p><Separator/><p>Black screen keeps the TV powered on. Keep the player open; automatic TV power-on requires device support.</p></CardContent></Card>
    {/* Always in reach, however far down the form you are. */}
    <div className={cn('sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-3 transition-[border-color,box-shadow] duration-200 xl:col-span-2', dirty && 'border-primary shadow-lg')}>
      <p className="flex items-center gap-2 text-xs" aria-live="polite">{problem ? <span className="text-destructive">Check the highlighted fields.</span> : dirty ? <><span className="size-2 rounded-full bg-brand"/>Unsaved changes</> : <><Check className="size-3.5 text-emerald-600"/><span className="text-muted-foreground">All changes saved</span></>}</p>
      <div className="flex gap-2">{dirty && <Button type="button" variant="outline" disabled={busy} onClick={() => { onDraft(null); setErrors({}); }}>Discard</Button>}<Button type="submit" disabled={busy || !dirty}>{busy && <Loader2 className="animate-spin"/>}{busy ? 'Saving…' : 'Save business hours'}</Button></div>
    </div>
  </form>;
}

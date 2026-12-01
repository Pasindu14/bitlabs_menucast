/* eslint-disable @next/next/no-img-element */
'use client';
import { ArrowRight, ArrowUpRight, Check, CloudDownload, Image as ImageIcon, ListVideo, Monitor, ShieldCheck, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { mediaUrl } from '@/lib/admin-client';
import { isSynced, playlistState, plural, screenHealth, setupSteps, timeAgo, type SetupStep } from '@/lib/status';
import type { AppState, ScreenStatus } from '@/lib/types';
import { cn } from 'cn';
import type { View } from './app-sidebar';

type StepActions = Record<SetupStep['id'], { label: string; run: () => void }>;

/** The first run: four steps, with the next one ready to press. */
function Checklist({ steps, actions }: { steps: SetupStep[]; actions: StepActions }) {
  const done = steps.filter(s => s.done).length; const next = steps.find(s => !s.done);
  return <section className="overflow-hidden rounded-2xl bg-[#111111] px-6 py-7 text-white md:px-9" aria-labelledby="setup-title">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><Badge variant="outline" className="mb-3 border-white/15 bg-white/5 text-xs tracking-wider text-white/80"><span className="size-1.5 rounded-full bg-brand"/>GET ON AIR</Badge><h2 id="setup-title" className="text-2xl font-medium tracking-[-0.8px] md:text-3xl">{done ? 'Nearly on display.' : 'Your first screen, in four steps.'}</h2></div>
      <div className="w-full max-w-56"><p className="mb-2 text-xs text-white/70">{done} of {steps.length} done</p><Progress value={(done / steps.length) * 100} aria-label="Setup progress" className="[&_[data-slot=progress-indicator]]:bg-brand [&_[data-slot=progress-indicator]]:duration-500 [&_[data-slot=progress-track]]:bg-white/10"/></div>
    </div>
    <ol className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{steps.map((step, index) => { const current = step === next; return <li key={step.id} className={cn('flex flex-col rounded-xl border border-white/10 bg-white/[0.04] p-4 transition-colors', current && 'border-brand/60 bg-white/[0.08]')}>
      <span className={cn('flex size-7 items-center justify-center rounded-full text-xs font-semibold', step.done ? 'bg-emerald-500 text-white' : current ? 'bg-primary text-white' : 'bg-white/10 text-white/70')}>{step.done ? <Check className="size-4 animate-in zoom-in-50 duration-300"/> : index + 1}</span>
      <h3 className={cn('mt-3 text-sm font-medium', step.done && 'text-white/60')}>{step.title}<span className="sr-only">{step.done ? ' (done)' : ''}</span></h3>
      <p className="mt-1 flex-1 text-xs leading-relaxed text-white/60">{step.text}</p>
      {current && <Button size="sm" className="mt-3 self-start" onClick={actions[step.id].run}>{actions[step.id].label}<ArrowRight/></Button>}
    </li>; })}</ol>
  </section>;
}

/** Once a TV is connected: is everything on air right now? */
function OnAir({ state, statuses, navigate }: { state: AppState; statuses: ScreenStatus[]; navigate: (view: View) => void }) {
  const screens = state.screens.map(screen => { const status = statuses.find(s => s.id === screen.id); return { screen, status, health: screenHealth(screen, status) }; });
  const live = screens.filter(s => s.health === 'live').length, updating = screens.filter(s => s.health === 'updating').length;
  const down = screens.filter(s => s.health === 'offline' || s.health === 'waiting');
  const total = screens.length; const allLive = live === total;
  const headline = allLive ? (total === 1 ? 'Your screen is live.' : `All ${total} screens are live.`)
    : down.length === total ? 'No screen is online right now.'
    : live ? `${live} of ${total} screens are live.` : `${plural(updating, 'screen is', 'screens are')} updating.`;
  const picture = screens.find(s => s.health === 'live' || s.health === 'updating') ?? screens[0];
  const image = picture?.screen.manifest?.items.find(item => item.type === 'image');
  return <section className="grid items-center gap-8 overflow-hidden rounded-2xl bg-[#111111] px-6 py-7 text-white md:grid-cols-[1fr_minmax(0,280px)] md:px-9" aria-live="polite">
    <div>
      <Badge variant="outline" className="mb-3 gap-2 border-white/15 bg-white/5 text-xs tracking-wider text-white/80"><span className={cn('size-1.5 rounded-full', allLive ? 'bg-emerald-400' : down.length ? 'bg-amber-400' : 'animate-pulse bg-sky-400')}/>{allLive ? 'ON AIR' : down.length ? 'NEEDS A LOOK' : 'UPDATING'}</Badge>
      <h2 className="text-2xl font-medium tracking-[-0.8px] md:text-3xl">{headline}</h2>
      {down.length ? <ul className="mt-3 space-y-1 text-sm text-white/70">{down.slice(0, 3).map(({ screen, status }) => <li key={screen.id}><span className="text-white">{screen.name}</span> · {status ? `last seen ${timeAgo(status.lastSeen)}` : 'not connected yet'}</li>)}{down.length > 3 && <li>and {down.length - 3} more</li>}</ul>
        : <p className="mt-3 text-sm text-white/70">{allLive ? 'Every TV is showing your latest content.' : 'Screens switch after the current item finishes.'}</p>}
      <Button variant="link" className="mt-4 h-auto p-0 text-xs text-brand" onClick={() => navigate('Screens')}>{down.length ? 'Check your screens' : 'View screens'} <ArrowRight className="size-3.5"/></Button>
    </div>
    {image && <figure className="hidden md:block"><div className="rounded-[10px] border-[6px] border-[#1f1f1f] bg-[#1f1f1f] shadow-xl"><img src={mediaUrl(image)} alt="" className={cn('aspect-video w-full rounded-sm object-cover transition-[filter,opacity] duration-500', picture.health !== 'live' && picture.health !== 'updating' && 'opacity-40 grayscale')}/></div><figcaption className="mt-2 truncate text-center text-xs text-white/50">{picture.screen.name} · {picture.screen.manifest?.playlistName}</figcaption></figure>}
  </section>;
}

type Metric = { label: string; value: string | number; note: string; icon: LucideIcon; warn?: boolean; view: View };

export function Overview({ state, statuses, navigate, steps }: { state: AppState; statuses: ScreenStatus[]; navigate: (view: View) => void; steps: StepActions }) {
  const total = state.screens.length;
  const health = state.screens.map(s => screenHealth(s, statuses.find(t => t.id === s.id)));
  const online = health.filter(h => h === 'live' || h === 'updating').length;
  const current = state.screens.filter(s => isSynced(s, statuses.find(t => t.id === s.id))).length;
  const videos = state.media.filter(m => m.type === 'video').length;
  const live = state.playlists.filter(p => playlistState(p) === 'live').length, changed = state.playlists.filter(p => playlistState(p) === 'changes').length;
  const setup = setupSteps(state, statuses); const connected = setup.find(s => s.id === 'connect')!.done;
  const metrics: Metric[] = [
    { label: 'Screens online', value: `${online}/${total}`, note: !total ? 'No screens yet' : online === total ? 'Everything is connected' : `${total - online} not online`, icon: Monitor, warn: total > online, view: 'Screens' },
    { label: 'Screens up to date', value: `${current}/${total}`, note: 'Holding the latest content', icon: CloudDownload, view: 'Screens' },
    { label: 'Your playlists', value: state.playlists.length, note: changed ? `${live} published · ${changed} with unpublished changes` : `${live} published`, icon: ListVideo, warn: changed > 0, view: 'Playlists' },
    { label: 'Media in your library', value: state.media.length, note: `${plural(videos, 'video')} · ${plural(state.media.length - videos, 'image')}`, icon: ImageIcon, view: 'Media library' },
  ];
  return <>
    {connected ? <OnAir state={state} statuses={statuses} navigate={navigate}/> : <Checklist steps={setup} actions={steps}/>}
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(metric => <Button key={metric.label} variant="outline" onClick={() => navigate(metric.view)} className="h-auto min-w-0 flex-col items-stretch gap-0 whitespace-normal rounded-xl bg-card p-5 text-left font-normal transition-[translate,box-shadow,scale] duration-200 ease-out hover:-translate-y-0.5 hover:bg-card hover:shadow-md">
      <span className="flex items-center justify-between gap-2"><span className="text-xs font-medium text-muted-foreground">{metric.label}</span><span className="rounded-lg bg-[#fff1ea] p-2"><metric.icon className="size-4 text-brand"/></span></span>
      <span className="mt-2 text-[30px] font-semibold tabular-nums tracking-[-1px]">{metric.value}</span>
      <span className={cn('mt-2 text-xs', metric.warn ? 'font-medium text-amber-700' : 'text-muted-foreground')}>{metric.note}</span>
    </Button>)}</div>
  </>;
}

export function Activity({ state }: { state: AppState }) {
  return <Card className="gap-4 py-5 shadow-none"><CardHeader className="px-5"><CardTitle className="text-sm">Latest activity</CardTitle></CardHeader><CardContent className="space-y-5 px-5">{state.activity.slice(0, 4).map((item, i) => <div key={item.id} className="flex gap-3 animate-in fade-in-0 slide-in-from-top-1 duration-300"><span className={`mt-1.5 block size-2 shrink-0 rounded-full ${i === 0 ? 'bg-brand' : 'bg-stone-300'}`}/><div><p className="text-xs leading-relaxed">{item.text}</p><p className="mt-1.5 text-xs text-muted-foreground first-letter:uppercase">{timeAgo(item.at)}</p></div></div>)}</CardContent></Card>;
}

export function SectionHeading({ title, text, link, onClick }: { title: string; text: string; link: string; onClick: () => void }) {
  return <div className="flex flex-row items-center justify-between gap-3"><div><CardTitle className="text-sm">{title}</CardTitle><CardDescription className="mt-1 text-xs">{text}</CardDescription></div><Button variant="ghost" size="sm" className="text-xs" onClick={onClick}>{link}<ArrowUpRight className="size-3"/></Button></div>;
}

export const OfflineNote = () => <p className="flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-3.5 text-brand"/>Screens keep playing their downloaded content, even when Wi-Fi drops.</p>;

'use client';
import { Check, Clock3, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { t } from '@/i18n';
import type { Tone } from '@/lib/status';
import { cn } from 'cn';
import { StatusBadge } from './status-badge';

export type RolloutLine = { id: string; name: string; tone: Tone; label: string; text: string; progress?: number };

const shell = 'w-[356px] max-w-[calc(100vw-2rem)] rounded-lg bg-card text-ink shadow-dialog ring-1 ring-line';
const Close = ({ id }: { id: string | number }) =>
  <Button variant="ghost" size="icon-sm" aria-label={t.playlists.rollout.close} onClick={() => toast.dismiss(id)} className="-mt-1 -mr-1 shrink-0 text-muted-ink"><X strokeWidth={1.75}/></Button>;

/** "Guardala arrivare": one line per screen until each shows the new version. Ruled: title row, one row per screen, footer. */
export function RolloutPanel({ id, title, aside, lines, footer }: { id: string | number; title: string; aside: string; lines: RolloutLine[]; footer: string }) {
  return <div className={cn(shell, 'overflow-hidden')}>
    <div className="flex items-start gap-2 border-b border-line px-4 pt-3.5 pb-3">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-5 tracking-[-0.01em]">{title}</p>
        <p className="mt-1 font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-muted-ink tnum">{aside}</p>
      </div>
      <Close id={id}/>
    </div>
    <ul className="divide-y divide-line">{lines.map(line => <li key={line.id} className="px-4 py-3">
      <div className="flex items-center justify-between gap-2"><span className="min-w-0 truncate text-sm font-medium">{line.name}</span><StatusBadge tone={line.tone}>{line.label}</StatusBadge></div>
      {line.progress !== undefined && <Progress value={line.progress} aria-label={line.name} className="mt-2"/>}
      <p className="mt-1.5 text-[13px] leading-[18px] text-muted-foreground tnum">{line.text}</p>
    </li>)}</ul>
    <p className="border-t border-line bg-head px-4 py-3 text-[13px] leading-[18px] text-muted-foreground">{footer}</p>
  </div>;
}

/** "Fatto, senza rumore": one line when it is done, or when it is taking longer than usual. */
export function RolloutNote({ id, title, text, done }: { id: string | number; title: string; text: string; done: boolean }) {
  return <div className={cn(shell, 'flex items-start gap-3 p-4')}>
    <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', done ? 'bg-live-tint text-live-ink' : 'bg-soft text-ink-2')}>
      {done ? <Check className="size-4" strokeWidth={2}/> : <Clock3 className="size-4" strokeWidth={1.75}/>}
    </span>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold leading-5">{title}</p>
      <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{text}</p>
    </div>
    <Close id={id}/>
  </div>;
}

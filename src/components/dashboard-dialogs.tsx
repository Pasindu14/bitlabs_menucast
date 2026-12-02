/* eslint-disable @next/next/no-img-element */
'use client';
import { toast } from 'sonner';
import { Clock, Copy, Info, Loader2, Lock, Monitor, RotateCcw, WifiOff } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { mediaUrl } from '@/lib/admin-client';
import type { Media, Workspace } from '@/lib/types';
import { t } from '@/i18n';
import { Note } from './page';
import { Eyebrow } from './boxes';

const copy = t.dialogs;

/** A ruled section inside a dialog: a hairline across the full width, a mono caps label, then its content. */
function Section({ label, children, className }: { label?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={cn('-mx-6 border-t border-line px-6 pt-4', className)}>
    {label && <Eyebrow className="mb-2">{label}</Eyebrow>}
    {children}
  </section>;
}

/** A two-digit mono step number in a hairline square. */
const StepNumber = ({ n }: { n: number }) =>
  <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-[4px] border border-line bg-soft font-mono text-[11px] font-medium text-ink-2 tnum">{String(n).padStart(2, '0')}</span>;

/** `blocked` explains why something cannot happen, so nobody confirms an action that will be refused. */
export type Confirmation = { title: string; description: string; label: string; destructive?: boolean; blocked?: boolean; run?: () => Promise<void> | void };

/** Confirm with facts: the title names the thing, the description says what changes and for whom. */
export function ConfirmDialog({ request, busy, close }: { request: Confirmation | null; busy: boolean; close: () => void }) {
  return <Dialog open={!!request} onOpenChange={open => { if (!open && !busy) close(); }}><DialogContent className="sm:max-w-[480px]">
    <DialogHeader><DialogTitle className="break-words pr-6">{request?.title}</DialogTitle><DialogDescription className="text-pretty">{request?.description}</DialogDescription></DialogHeader>
    <DialogFooter>{request?.blocked ? <Button onClick={close}>{copy.confirm.understood}</Button> : <>
      <Button variant="outline" disabled={busy} onClick={close}>{copy.confirm.cancel}</Button>
      <Button variant={request?.destructive ? 'destructive' : 'default'} disabled={busy} onClick={() => { void request?.run?.(); }}>{busy && <Loader2 className="animate-spin motion-reduce:animate-none"/>}{request?.label}</Button>
    </>}</DialogFooter>
  </DialogContent></Dialog>;
}

export function PreviewDialog({ media, close }: { media: Media | null; close: () => void }) {
  const facts = media ? [media.type === 'video' ? copy.preview.video : copy.preview.image, t.common.bytes(media.size)].join(' · ') : '';
  return <Dialog open={!!media} onOpenChange={open => { if (!open) close(); }}><DialogContent className="sm:max-w-4xl">
    <DialogHeader>
      <Eyebrow className="tnum">{facts}</Eyebrow>
      <DialogTitle className="break-words pr-8">{media?.name}</DialogTitle>
      <DialogDescription>{copy.preview.note}</DialogDescription>
    </DialogHeader>
    {/* The picture sits flush to the dialog's edges, under a hairline, like a cell. */}
    {media && <div className="-mx-6 -mb-6 overflow-hidden rounded-b-2xl border-t border-line bg-[#0B0B10]">
      {media.type === 'video'
        ? <video className="max-h-[65vh] w-full" src={mediaUrl(media)} controls autoPlay muted playsInline/>
        : <img className="max-h-[65vh] w-full object-contain" src={mediaUrl(media)} alt={media.name}/>}
    </div>}
  </DialogContent></Dialog>;
}

export function ConnectionDialog({ token, mode, close }: { token: string; mode?: Workspace['mode']; close: () => void }) {
  const text = copy.connection;
  const link = token && typeof location !== 'undefined' ? `${location.origin}/player/#key=${token}` : '';
  const copyLink = () => { void navigator.clipboard.writeText(link).then(() => toast.success(text.copied), () => toast.error(text.copyFailed)); };
  return <Dialog open={!!token} onOpenChange={open => { if (!open) close(); }}><DialogContent className="sm:max-w-[520px]">
    <DialogHeader><DialogTitle>{text.title}</DialogTitle><DialogDescription className="text-pretty">{text.description}</DialogDescription></DialogHeader>
    <Section className="grid gap-2">
      <Label htmlFor="connection-link" className="font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.12em] text-muted-ink">{text.label}</Label>
      <Input id="connection-link" readOnly value={link} className="font-mono text-[13px]" onFocus={e => e.currentTarget.select()}/>
    </Section>
    <Section label={text.stepsLabel}>
      <ol className="divide-y divide-line">
        {text.steps.map((step, i) => <li key={step} className="flex items-center gap-3 py-2.5 text-sm leading-5 text-ink-2"><StepNumber n={i + 1}/>{step}</li>)}
      </ol>
    </Section>
    <Section className="grid gap-2">
      <Note icon={Lock} tone="neutral">{text.private}</Note>
      <Note icon={Info}>{mode === 'local' ? text.local : text.https}</Note>
    </Section>
    <DialogFooter>
      <Button variant="outline" onClick={() => window.open(link, '_blank', 'noopener,noreferrer')}><Monitor strokeWidth={1.75}/>{text.open}</Button>
      <Button onClick={copyLink}><Copy strokeWidth={1.75}/>{text.copy}</Button>
    </DialogFooter>
  </DialogContent></Dialog>;
}

const FACT_ICONS = [WifiOff, RotateCcw, Clock];

export function HelpDialog({ open, change }: { open: boolean; change: (open: boolean) => void }) {
  const text = copy.help;
  return <Dialog open={open} onOpenChange={change}><DialogContent className="sm:max-w-[560px]">
    <DialogHeader><DialogTitle>{text.title}</DialogTitle><DialogDescription>{text.description}</DialogDescription></DialogHeader>
    <Section label={text.stepsLabel}>
      <ol className="divide-y divide-line">
        {text.steps.map((step, i) => <li key={step.title} className="flex gap-3 py-3">
          <StepNumber n={i + 1}/>
          <div className="min-w-0"><h3 className="text-sm font-medium leading-5">{step.title}</h3><p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{step.text}</p></div>
        </li>)}
      </ol>
    </Section>
    <Section label={text.factsLabel}>
      <ul className="divide-y divide-line">
        {text.facts.map((fact, i) => {
          const Icon = FACT_ICONS[i] || Info;
          return <li key={fact.title} className="flex gap-3 py-3">
            <span className="flex size-6 shrink-0 items-center justify-center text-muted-ink"><Icon className="size-4" strokeWidth={1.75} aria-hidden/></span>
            <div className="min-w-0"><h3 className="text-sm font-medium leading-5">{fact.title}</h3><p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">{fact.text}</p></div>
          </li>;
        })}
      </ul>
    </Section>
    <Note icon={Info}>{text.note}</Note>
    <DialogFooter><Button onClick={() => change(false)}>{text.close}</Button></DialogFooter>
  </DialogContent></Dialog>;
}

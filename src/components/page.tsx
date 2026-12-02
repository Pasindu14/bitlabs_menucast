import { cn } from 'cn';
import type { LucideIcon } from 'lucide-react';
import { Band, Eyebrow } from './boxes';

/**
 * The first band of every page: mono crumbs, a big tight title, one line of muted facts, actions on the right.
 * It is a Band, so the page's next band draws the ruled line under it.
 */
export function PageHeader({ title, text, actions, eyebrow, className }: { title: React.ReactNode; text?: React.ReactNode; actions?: React.ReactNode; eyebrow?: React.ReactNode; className?: string }) {
  return <Band first as="header" className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-7 pt-8 md:pt-10', className)}>
    <div className="min-w-0">
      {eyebrow && <Eyebrow className="mb-3">{eyebrow}</Eyebrow>}
      <h1 className="font-heading text-[30px] font-semibold leading-[1.1] tracking-[-0.035em] text-balance md:text-[36px]">{title}</h1>
      {text && <p className="mt-2.5 max-w-2xl text-[15px] leading-6 text-muted-foreground">{text}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </Band>;
}

/** A cell header row: title, optional muted note and action on the right, a line below. */
export function SectionHeader({ title, aside, className }: { title: React.ReactNode; aside?: React.ReactNode; className?: string }) {
  return <div className={cn('flex min-h-[52px] flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 md:px-6', className)}>
    <h2 className="text-sm font-medium leading-5">{title}</h2>
    {aside && <div className="flex items-center gap-3 text-[13px] text-muted-foreground">{aside}</div>}
  </div>;
}

/** Reassurance box with an icon ("Never a black screen…"): a tinted strip with a hairline edge. */
export function Note({ icon: Icon, children, tone = 'accent', className }: { icon: LucideIcon; children: React.ReactNode; tone?: 'accent' | 'live' | 'offline' | 'review' | 'neutral'; className?: string }) {
  const tones = { accent: 'bg-accent-soft text-accent-ink border-primary/20', live: 'bg-live-tint text-live-ink border-live/25', offline: 'bg-offline-tint text-offline-ink border-offline/25', review: 'bg-review-tint text-review-ink border-review/20', neutral: 'bg-soft text-ink-2 border-line' };
  return <div className={cn('flex gap-2.5 rounded-md border px-4 py-3 text-sm leading-5', tones[tone], className)}>
    <Icon className="mt-0.5 size-4 shrink-0" strokeWidth={1.75}/><div className="min-w-0">{children}</div>
  </div>;
}

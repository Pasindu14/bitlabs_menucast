import { cn } from 'cn';
import { STATUS, type Tone } from '@/lib/status';

/** Dot + label on the status tint, 22 px tall. Never a bare colour. */
export function StatusBadge({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const s = STATUS[tone];
  return <span className={cn('inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium tnum', s.tint, s.text, className)}>
    <span aria-hidden className={cn('size-1.5 rounded-full', s.dot)}/>{children}
  </span>;
}

/** Just the dot, for legends and dense lists where the label sits beside it. */
export function StatusDot({ tone, className }: { tone: Tone; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2 shrink-0 rounded-full', STATUS[tone].dot, className)}/>;
}

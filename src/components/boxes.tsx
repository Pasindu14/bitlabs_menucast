import { cn } from 'cn';
import type { LucideIcon } from 'lucide-react';

/*
 * The box system (after shadcn.io): every page is one ruled column. Side rails run the full height; each Band starts
 * with a hairline that runs edge to edge across the window, with a "+" where it crosses a rail. Inside a band, Cells
 * sit flush in a grid whose 1 px gaps are the lines. Small labels are mono caps. No floating cards, no gaps.
 */

/** A "+" mark centred on a line crossing. */
export function Cross({ className }: { className?: string }) {
  return <svg aria-hidden viewBox="0 0 11 11" className={cn('pointer-events-none absolute z-10 size-[11px] text-ink/45', className)}>
    <path d="M5.5 0v11M0 5.5h11" stroke="currentColor" strokeWidth="1"/>
  </svg>;
}

/** The page column: rails left and right, full height. Pages are a stack of Bands inside it. */
export function Column({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('relative mx-auto flex min-h-full w-full max-w-[1180px] flex-1 flex-col border-x border-line bg-card', className)}>{children}</div>;
}

/**
 * A horizontal section. Its top line bleeds past the rails to the window edges (the scroller clips it), with crosses
 * on the rails. `flush` drops the padding for bands that hold Cells; `grow` lets the last band fill the column.
 */
export function Band({ children, className, flush, grow, first, as: Tag = 'section', ...rest }: {
  children: React.ReactNode; className?: string; flush?: boolean; grow?: boolean; first?: boolean; as?: 'section' | 'div' | 'header';
} & React.AriaAttributes) {
  return <Tag {...rest} className={cn('relative', !flush && 'px-5 py-6 md:px-8', grow && 'flex-1', className)}>
    {!first && <>
      <span aria-hidden className="pointer-events-none absolute -top-px left-[-100vw] right-[-100vw] h-px bg-line"/>
      <Cross className="-left-[6px] -top-[6px]"/><Cross className="-right-[6px] -top-[6px]"/>
    </>}
    {children}
  </Tag>;
}

/** Flush cells in a grid; the 1 px gaps are the lines. Give it the column classes (e.g. "lg:grid-cols-12"). */
export function Cells({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('grid grid-cols-1 gap-px bg-line', className)}>{children}</div>;
}

/** One cell: optional header row (icon, title, aside), then content. */
export function Cell({ title, icon: Icon, aside, className, children, padded = true }: {
  title?: React.ReactNode; icon?: LucideIcon; aside?: React.ReactNode; className?: string; children?: React.ReactNode; padded?: boolean;
}) {
  return <div className={cn('flex min-w-0 flex-col bg-card', padded && 'p-5 md:p-6', className)}>
    {title && <div className={cn('mb-4 flex min-h-7 items-center justify-between gap-3', !padded && 'mb-0 border-b border-line px-5 py-3 md:px-6')}>
      <h2 className="flex min-w-0 items-center gap-2 text-sm font-medium">{Icon && <Icon className="size-4 shrink-0 text-muted-ink" strokeWidth={1.75}/>}<span className="truncate">{title}</span></h2>
      {aside && <div className="flex shrink-0 items-center gap-2 text-[13px] text-muted-foreground">{aside}</div>}
    </div>}
    {children}
  </div>;
}

/** Small mono caps, for crumbs above titles and labels above numbers. */
export function Eyebrow({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn('font-mono text-[11px] font-medium uppercase leading-4 tracking-[0.12em] text-muted-ink', className)}>{children}</p>;
}

/** A big number with its mono label and a muted line under it. */
export function Metric({ label, value, total, detail, dot }: { label: React.ReactNode; value: React.ReactNode; total?: React.ReactNode; detail?: React.ReactNode; dot?: React.ReactNode }) {
  return <>
    <Eyebrow className="flex items-center gap-2">{dot}{label}</Eyebrow>
    <p className="mt-3 font-heading text-[34px] font-semibold leading-none tracking-[-0.04em] tnum">{value}{total !== undefined && <span className="ml-1.5 text-base font-medium tracking-normal text-muted-foreground">/ {total}</span>}</p>
    {detail && <p className="mt-2.5 text-[13px] leading-[18px] text-muted-foreground">{detail}</p>}
  </>;
}

/** A toolbar band row: filters on the left, a muted count, actions on the right. */
export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>;
}

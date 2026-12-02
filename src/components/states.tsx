'use client';
import type { ReactNode } from 'react';
import { SearchX, type LucideIcon } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { t } from '@/i18n';
import { Band, Cells } from './boxes';

const copy = t.dialogs.states;

/** A small hairline square for the icon of a quiet state. */
function Mark({ icon: Icon }: { icon: LucideIcon }) {
  return <div className="flex size-10 items-center justify-center rounded-md border border-line bg-soft text-muted-ink"><Icon className="size-[18px]" strokeWidth={1.75} aria-hidden/></div>;
}

/** Nothing here yet, quiet and centred inside its cell: what it is, why it is empty, and the one thing to do next. */
export function Empty({ icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action: ReactNode }) {
  return <div className="flex flex-1 flex-col items-center justify-center bg-card px-6 py-14 text-center">
    <Mark icon={icon}/>
    <h2 className="mt-4 text-[15px] font-medium leading-5 tracking-[-0.01em] text-balance">{title}</h2>
    <p className="mt-1.5 max-w-sm text-[13px] leading-[18px] text-muted-foreground text-pretty">{text}</p>
    {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
  </div>;
}

/** A search or filter that matched nothing, with the way back to everything. */
export function NoResults({ what, query, clear }: { what: string; query: string; clear: () => void }) {
  return <div role="status" className="flex flex-1 flex-col items-center justify-center bg-card px-6 py-14 text-center">
    <Mark icon={SearchX}/>
    <p className="mt-4 max-w-sm break-words text-sm leading-5 text-ink-2">{copy.noMatch(what, query)}</p>
    <Button variant="outline" className="mt-4" onClick={clear}>{query ? copy.clearSearch : copy.showAll}</Button>
  </div>;
}

// Placeholders hold still for people who asked for less motion.
const Bone = ({ className }: { className?: string }) => <Skeleton className={cn('rounded-sm motion-reduce:animate-none', className)}/>;
const repeat = (count: number, render: (i: number) => ReactNode) => Array.from({ length: count }, (_, i) => render(i));

/** The PageHeader band: mono crumbs, the big title, one muted line, actions on the right. */
function HeaderBand({ actions = 1 }: { actions?: number }) {
  return <Band first className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-7 pt-8 md:pt-10">
    <div className="min-w-0 space-y-3"><Bone className="h-3 w-40"/><Bone className="h-9 w-64 max-w-[70vw]"/><Bone className="h-4 w-80 max-w-[70vw]"/></div>
    {actions > 0 && <div className="flex gap-2">{repeat(actions, i => <Bone key={i} className="h-[34px] w-32 rounded-md"/>)}</div>}
  </Band>;
}

/** The toolbar band: segmented filter, search, a mono count. */
function ToolbarBand() {
  return <Band className="py-3"><div className="flex flex-wrap items-center gap-3">
    <Bone className="h-[34px] w-72 max-w-full rounded-md"/><Bone className="h-[34px] w-60 max-w-full rounded-md"/><Bone className="h-3 w-20 sm:ml-auto"/>
  </div></Band>;
}

/** A plain padded cell. */
const Box = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn('flex min-w-0 flex-col gap-3 bg-card p-5 md:p-6', className)}>{children}</div>;

/** A cell header row with its hairline. */
const HeadRow = () => <div className="flex min-h-[52px] items-center border-b border-line px-5 md:px-6"><Bone className="h-4 w-32"/></div>;

/** A TV preview on top and two lines underneath. */
const TvBox = () => <Box><Bone className="aspect-video w-full rounded-[4px]"/><Bone className="h-4 w-2/3"/><Bone className="h-3.5 w-1/2"/></Box>;

/** A list cell: header row, then rows split by hairlines. */
function ListBox({ rows, className }: { rows: number; className?: string }) {
  return <div className={cn('bg-card', className)}>
    <HeadRow/>
    {repeat(rows, i => <div key={i} className="flex items-center gap-3 border-b border-line px-5 py-3.5 last:border-b-0 md:px-6"><Bone className="size-9 shrink-0 rounded-[4px]"/><div className="flex-1 space-y-2"><Bone className="h-4 w-1/2"/><Bone className="h-3.5 w-1/3"/></div><Bone className="hidden h-[22px] w-20 rounded-full sm:block"/></div>)}
  </div>;
}

/** A form cell: header row, a label, a field and a button. */
const FormBox = () => <div className="bg-card"><HeadRow/><div className="space-y-3 p-5 md:p-6"><Bone className="h-4 w-28"/><Bone className="h-[34px] w-full rounded-md"/><Bone className="h-[34px] w-28 rounded-md"/></div></div>;

/** Placeholders shaped like the page being loaded, as Bands, so content arrives without a jump. `view` is the English view id. */
export function ViewSkeleton({ view }: { view: string }) {
  let body: ReactNode;
  if (view === 'Overview') body = <>
    <HeaderBand/>
    <Band flush><Cells className="grid-cols-2 lg:grid-cols-4">{repeat(4, i => <Box key={i}><Bone className="h-3 w-24"/><Bone className="h-8 w-14"/><Bone className="h-3.5 w-28"/></Box>)}</Cells></Band>
    <Band flush><Cells className="sm:grid-cols-2 lg:grid-cols-12">
      <Box className="sm:col-span-2 lg:col-span-6"><Bone className="h-4 w-32"/><Bone className="h-2.5 w-full rounded-full"/><Bone className="h-3.5 w-2/3"/></Box>
      {repeat(2, i => <Box key={i} className="lg:col-span-3"><Bone className="h-4 w-24"/><Bone className="h-7 w-full"/><Bone className="h-3.5 w-1/2"/></Box>)}
    </Cells></Band>
    <Band flush><ListBox rows={4}/></Band>
  </>;
  else if (view === 'Screens' || view === 'Media library') body = <>
    <HeaderBand/>
    <ToolbarBand/>
    <Band flush><Cells className="sm:grid-cols-2 xl:grid-cols-3">{repeat(6, i => <TvBox key={i}/>)}</Cells></Band>
  </>;
  else if (view === 'Playlists' || view === 'Restaurants') body = <>
    <HeaderBand/>
    <ToolbarBand/>
    <Band flush><ListBox rows={5}/></Band>
  </>;
  else if (view === 'Business hours') body = <>
    <HeaderBand/>
    <Band flush><Cells className="xl:grid-cols-[1fr_320px]">
      <div className="bg-card"><HeadRow/>{repeat(7, i => <div key={i} className="flex items-center gap-4 border-b border-line px-5 py-3.5 last:border-b-0 md:px-6"><Bone className="h-4 w-20 shrink-0"/><Bone className="h-6 flex-1"/></div>)}</div>
      <div className="divide-y divide-line bg-card">{repeat(2, i => <Box key={i}><Bone className="h-4 w-32"/><Bone className="h-3.5 w-full"/><Bone className="h-3.5 w-2/3"/></Box>)}</div>
    </Cells></Band>
  </>;
  else if (view === 'Settings') body = <>
    <HeaderBand actions={0}/>
    <Band flush><Cells className="lg:grid-cols-2">{repeat(2, i => <FormBox key={i}/>)}</Cells></Band>
    <Band flush><HeadRow/><Cells className="md:grid-cols-2">{repeat(4, i => <Box key={i}><Bone className="h-4 w-28"/><Bone className="h-3.5 w-full"/><Bone className="h-3.5 w-2/3"/></Box>)}</Cells></Band>
  </>;
  else body = <>
    <HeaderBand/>
    <Band flush><ListBox rows={4}/></Band>
  </>;
  return <div className="contents" aria-busy="true" aria-label={copy.loading}>{body}</div>;
}

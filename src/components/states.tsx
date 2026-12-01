'use client';
import type { ReactNode } from 'react';
import { SearchX, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action: ReactNode }) {
  return <Card className="items-center py-14 text-center shadow-none"><Icon className="size-9 text-muted-foreground"/><CardTitle className="text-base">{title}</CardTitle><CardDescription className="max-w-sm px-5 text-xs">{text}</CardDescription>{action}</Card>;
}

export function NoResults({ what, query, clear }: { what: string; query: string; clear: () => void }) {
  return <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
    <SearchX className="size-8 text-muted-foreground"/>
    <p className="max-w-sm break-words text-sm text-muted-foreground">{query ? `No ${what} match “${query}”.` : `No ${what} in this filter.`}</p>
    <Button variant="outline" onClick={clear}>{query ? 'Clear search' : 'Show all'}</Button>
  </div>;
}

const repeat = (count: number, className: string) => Array.from({ length: count }, (_, i) => <Skeleton key={i} className={className}/>);

/** Placeholders shaped like the page being loaded, so content arrives without a jump. */
export function ViewSkeleton({ view }: { view: string }) {
  return <div className="space-y-6" aria-busy="true" aria-label="Loading">
    {view === 'Overview' ? <><Skeleton className="h-52 rounded-2xl"/><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{repeat(4, 'h-36 rounded-xl')}</div><Skeleton className="h-64 rounded-xl"/></>
      : view === 'Media library' || view === 'Playlists' || view === 'Restaurants' ? <><Skeleton className="h-9 w-64"/><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{repeat(3, 'h-64 rounded-xl')}</div></>
      : view === 'Screens' ? <Skeleton className="h-80 rounded-xl"/>
      : <div className="grid gap-6 xl:grid-cols-[1fr_310px]"><Skeleton className="h-[28rem] rounded-xl"/><Skeleton className="hidden h-64 rounded-xl xl:block"/></div>}
  </div>;
}

'use client';
import { useEffect, useMemo, useState } from 'react';
import { Image as ImageIcon, ListVideo, Monitor, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Skeleton } from '@/components/ui/skeleton';
import type { AppState } from '@/lib/types';
import { t } from '@/i18n';
import { cn } from 'cn';

export type SearchHit = { kind: 'screen' | 'playlist' | 'media'; id: string };

/** 56 px bar: where you are on the left, search on the right. ⌘K / Ctrl+K opens the search from anywhere. */
export function Topbar({ crumbs, state, open }: { crumbs: (string | undefined)[]; state?: AppState; open: (hit: SearchHit) => void }) {
  const [searching, setSearching] = useState(false);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setSearching(true); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  return <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-card px-4 md:px-8">
    <div className="flex min-w-0 items-center gap-2">
      <SidebarTrigger className="-ml-1 text-ink-2" aria-label={t.shell.menu}/><span aria-hidden className="mx-1 h-5 w-px bg-line"/>
      <nav aria-label="Percorso" className="flex min-w-0 items-center gap-2 text-sm">{crumbs.map((crumb, index) => <span key={index} className="flex min-w-0 items-center gap-2">
        {index > 0 && <span aria-hidden className="text-line-strong">/</span>}
        {crumb ? <span className={cn('truncate', index === crumbs.length - 1 ? 'font-medium text-ink' : 'text-muted-ink')} aria-current={index === crumbs.length - 1 ? 'page' : undefined}>{crumb}</span> : <Skeleton className="h-3 w-24"/>}
      </span>)}</nav>
    </div>
    <Button variant="outline" onClick={() => setSearching(true)} disabled={!state} aria-label={t.shell.search.label}
      className="w-[34px] justify-start gap-2 border-line px-2.5 font-normal text-muted-ink shadow-none hover:border-line-strong hover:bg-card sm:w-64">
      <Search className="size-4 shrink-0" strokeWidth={1.75}/><span className="hidden flex-1 truncate text-left sm:block">{t.shell.search.placeholder}</span>
      <kbd className="hidden rounded bg-soft px-1.5 py-0.5 font-sans text-[11px] font-medium text-muted-ink sm:block">{mac ? '⌘K' : 'Ctrl K'}</kbd>
    </Button>
    {state && <SearchDialog open={searching} close={() => setSearching(false)} state={state} pick={hit => { setSearching(false); open(hit); }}/>}
  </header>;
}

function SearchDialog({ open, close, state, pick }: { open: boolean; close: () => void; state: AppState; pick: (hit: SearchHit) => void }) {
  const [query, setQuery] = useState(''); const [active, setActive] = useState(0);
  const hits = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = (name: string) => !q || name.toLowerCase().includes(q);
    return [
      ...state.screens.filter(s => match(s.name) || match(s.location || '')).map(s => ({ kind: 'screen' as const, id: s.id, name: s.name, meta: s.location })),
      ...state.playlists.filter(p => match(p.name)).map(p => ({ kind: 'playlist' as const, id: p.id, name: p.name, meta: t.common.count(p.items.length, 'elemento', 'elementi') })),
      ...state.media.filter(m => match(m.name)).map(m => ({ kind: 'media' as const, id: m.id, name: m.name, meta: t.common.bytes(m.size) })),
    ].slice(0, 30);
  }, [query, state]);
  const icons = { screen: Monitor, playlist: ListVideo, media: ImageIcon };
  const groups = { screen: t.shell.search.groups.screens, playlist: t.shell.search.groups.playlists, media: t.shell.search.groups.media };
  const choose = (index: number) => { const hit = hits[index]; if (hit) { pick({ kind: hit.kind, id: hit.id }); setQuery(''); } };
  return <Dialog open={open} onOpenChange={next => { if (!next) { close(); setQuery(''); } }}>
    <DialogContent showCloseButton={false} className="top-[15vh] translate-y-0 gap-0 p-0 sm:max-w-lg">
      <DialogTitle className="sr-only">{t.shell.search.label}</DialogTitle>
      <div className="relative border-b border-line p-2">
        <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted-ink" strokeWidth={1.75}/>
        <Input autoFocus value={query} placeholder={t.shell.search.placeholder} aria-label={t.shell.search.label} className="h-10 border-0 pl-9 shadow-none focus-visible:outline-0"
          onChange={e => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={e => { if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(a + 1, hits.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(a - 1, 0)); } if (e.key === 'Enter') choose(active); }}/>
      </div>
      <ul role="listbox" aria-label={t.shell.search.label} className="max-h-80 overflow-y-auto p-2">
        {!hits.length && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t.shell.search.empty}</li>}
        {hits.map((hit, index) => { const Icon = icons[hit.kind]; const first = index === 0 || hits[index - 1].kind !== hit.kind; return <li key={`${hit.kind}-${hit.id}`}>
          {first && <div className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-[0.44px] text-muted-ink">{groups[hit.kind]}</div>}
          <Button variant="ghost" role="option" aria-selected={index === active} onMouseEnter={() => setActive(index)} onClick={() => choose(index)}
            className={cn('h-auto w-full justify-start gap-3 px-3 py-2 text-left font-normal shadow-none', index === active && 'bg-soft')}>
            <Icon className="size-4 shrink-0 text-muted-ink" strokeWidth={1.75}/><span className="min-w-0 flex-1 truncate">{hit.name}</span>{hit.meta && <span className="shrink-0 text-xs text-muted-foreground">{hit.meta}</span>}
          </Button>
        </li>; })}
      </ul>
    </DialogContent>
  </Dialog>;
}

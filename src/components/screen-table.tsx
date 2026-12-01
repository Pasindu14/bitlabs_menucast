'use client';
import { CheckCheck, CloudDownload, Info, Loader2, Monitor, MoreHorizontal, Plus, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { screenHealth, screenNote, timeAgo, type ScreenHealth, type ScreenNote } from '@/lib/status';
import { type Screen, type ScreenStatus } from '@/lib/types';
import { cn } from 'cn';

export type ScreenActions = {
  connect: () => void;
  push: (screen: Screen) => void;
  edit: (screen: Screen) => void;
  reconnect: (screen: Screen) => void;
  remove: (screen: Screen) => void;
};
type RowProps = { screen: Screen; status?: ScreenStatus; actions: ScreenActions; busy: boolean };

const BADGES: Record<ScreenHealth, { label: string; badge: string; dot: string }> = {
  live: { label: 'Live', badge: 'bg-emerald-50 text-emerald-800', dot: 'bg-emerald-600' },
  updating: { label: 'Updating', badge: 'bg-sky-50 text-sky-800', dot: 'bg-sky-600 animate-pulse' },
  offline: { label: 'Offline', badge: 'bg-amber-50 text-amber-800', dot: 'bg-amber-600' },
  waiting: { label: 'Not connected yet', badge: 'bg-muted text-muted-foreground', dot: 'bg-stone-400' },
};

function Health({ screen, status }: { screen: Screen; status?: ScreenStatus }) {
  const health = screenHealth(screen, status); const style = BADGES[health];
  return <div className="flex flex-col items-start gap-1">
    <Badge variant="secondary" className={cn('gap-1.5 py-1 text-xs font-medium transition-colors', style.badge)}><span className={cn('size-1.5 rounded-full', style.dot)}/>{style.label}</Badge>
    {health === 'offline' && status && <span className="text-xs text-muted-foreground">Last seen {timeAgo(status.lastSeen)}</span>}
  </div>;
}

const NOTE_STYLES: Record<ScreenNote['tone'], string> = {
  ok: 'bg-emerald-50 text-emerald-800',
  warning: 'bg-amber-50 text-amber-800',
  error: 'bg-destructive/5 text-destructive',
};

function Content({ screen, status }: { screen: Screen; status?: ScreenStatus }) {
  const health = screenHealth(screen, status); const note = screenNote(status?.error);
  const total = status?.total || screen.manifest?.items.length || 0;
  const text = health === 'waiting' ? 'Waiting for the TV'
    : health === 'live' ? `${status!.cached} of ${total} files ready`
    : health === 'offline' ? `${status!.cached} of ${total} files when last seen`
    : status!.cached < total ? `Downloading ${status!.cached} of ${total}`
    : 'Switching to the new content';
  return <div>
    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
      {health === 'live' ? <CheckCheck className="size-3.5 text-emerald-600"/> : <CloudDownload className="size-3.5"/>}{text}
    </div>
    {note && <p title={status?.error} className={`mt-1.5 flex max-w-sm items-start gap-1.5 whitespace-normal break-words rounded-md px-2 py-1.5 text-xs leading-snug ${NOTE_STYLES[note.tone]}`}>
      {note.tone === 'ok' ? <Info className="mt-px size-3 shrink-0"/> : <TriangleAlert className="mt-px size-3 shrink-0"/>}<span>{note.text}</span>
    </p>}
  </div>;
}

function Name({ screen }: { screen: Screen }) {
  return <div className="flex min-w-0 items-center gap-3">
    <span className="rounded-lg border bg-muted/40 p-2.5"><Monitor className="size-4 text-muted-foreground"/></span>
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold">{screen.name}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">{screen.location || 'No location set'}</p>
    </div>
  </div>;
}

function Menu({ screen, actions, busy }: Omit<RowProps, 'status'>) {
  return <DropdownMenu>
    <DropdownMenuTrigger render={<Button variant="ghost" size="icon" disabled={busy} aria-label={`Actions for ${screen.name}`}/>}>{busy ? <Loader2 className="animate-spin"/> : <MoreHorizontal/>}</DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-52">
      <DropdownMenuItem onClick={() => actions.push(screen)}>Push latest changes now</DropdownMenuItem>
      <DropdownMenuItem onClick={() => actions.edit(screen)}>Edit screen &amp; layout</DropdownMenuItem>
      <DropdownMenuItem onClick={() => actions.reconnect(screen)}>New connection link</DropdownMenuItem>
      <DropdownMenuItem className="text-destructive" onClick={() => actions.remove(screen)}>Remove screen</DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>;
}

/** `screens` are the rows to show; `total` tells an empty restaurant apart from an empty search. */
export function ScreenTable({ screens, total, statuses, actions, isBusy }: { screens: Screen[]; total: number; statuses: ScreenStatus[]; actions: ScreenActions; isBusy: (screen: Screen) => boolean }) {
  if (!total) {
    return <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 rounded-2xl bg-muted p-4"><Monitor className="size-7 text-muted-foreground"/></div>
      <h3 className="text-sm font-semibold">Your first screen starts here</h3>
      <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted-foreground">Connect a screen, choose its playlist, and let your menu do the talking.</p>
      <Button className="mt-5" onClick={actions.connect}><Plus/>Connect screen</Button>
    </div>;
  }
  if (!screens.length) return null;
  const rows: RowProps[] = screens.map(screen => ({ screen, status: statuses.find(s => s.id === screen.id), actions, busy: isBusy(screen) }));
  return <>
    {/* Phones get stacked cards, so nothing scrolls sideways. */}
    <ul className="divide-y sm:hidden">{rows.map(row => <li key={row.screen.id} className="space-y-3 p-4">
      <div className="flex items-center justify-between gap-2"><Name screen={row.screen}/><Menu {...row}/></div>
      <div className="flex items-start justify-between gap-3"><Health {...row}/><p className="truncate text-xs text-muted-foreground">{row.screen.manifest?.playlistName || 'Not published'}</p></div>
      <Content {...row}/>
    </li>)}</ul>
    <div className="hidden sm:block"><Table>
      <TableHeader><TableRow>
        <TableHead className="pl-6">Screen</TableHead>
        <TableHead>Status</TableHead>
        <TableHead className="hidden md:table-cell">Playlist</TableHead>
        <TableHead className="hidden lg:table-cell">Content on TV</TableHead>
        <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
      </TableRow></TableHeader>
      <TableBody>{rows.map(row => <TableRow key={row.screen.id}>
        <TableCell className="py-4 pl-6"><Name screen={row.screen}/></TableCell>
        <TableCell><Health {...row}/></TableCell>
        <TableCell className="hidden text-xs md:table-cell">{row.screen.manifest?.playlistName || 'Not published'}</TableCell>
        <TableCell className="hidden lg:table-cell"><Content {...row}/></TableCell>
        <TableCell><Menu {...row}/></TableCell>
      </TableRow>)}</TableBody>
    </Table></div>
  </>;
}

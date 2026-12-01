'use client';
import { CheckCheck, CloudDownload, Monitor, MoreHorizontal, Plus, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ONLINE_WINDOW_MS, type Screen, type ScreenStatus } from '@/lib/types';

export const isOnline = (lastSeen?: string) => !!lastSeen && Date.now() - new Date(lastSeen).getTime() < ONLINE_WINDOW_MS;

export type ScreenActions = {
  connect: () => void;
  push: (screen: Screen) => void;
  edit: (screen: Screen) => void;
  reconnect: (screen: Screen) => void;
  remove: (screen: Screen) => void;
};

/** `screens` are the rows to show; `total` tells an empty restaurant apart from an empty search. */
export function ScreenTable({ screens, total, statuses, actions }: { screens: Screen[]; total: number; statuses: ScreenStatus[]; actions: ScreenActions }) {
  if (!total) {
    return <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 rounded-2xl bg-muted p-4"><Monitor className="size-7 text-muted-foreground"/></div>
      <h3 className="text-sm font-semibold">Your first screen starts here</h3>
      <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted-foreground">Connect a screen, choose its playlist, and let your menu do the talking.</p>
      <Button className="mt-5" onClick={actions.connect}><Plus/>Connect screen</Button>
    </div>;
  }
  return <Table>
    <TableHeader><TableRow>
      <TableHead className="pl-6">Screen</TableHead>
      <TableHead>Status</TableHead>
      <TableHead className="hidden md:table-cell">Playlist</TableHead>
      <TableHead className="hidden lg:table-cell">Local content</TableHead>
      <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
    </TableRow></TableHeader>
    <TableBody>{screens.map(screen => <ScreenRow key={screen.id} screen={screen} status={statuses.find(s => s.id === screen.id)} actions={actions}/>)}</TableBody>
  </Table>;
}

function ScreenRow({ screen, status, actions }: { screen: Screen; status?: ScreenStatus; actions: ScreenActions }) {
  const connected = isOnline(status?.lastSeen);
  const synced = status?.version === screen.manifest?.version && status?.cached === status?.total;
  return <TableRow>
    <TableCell className="py-4 pl-6">
      <div className="flex items-center gap-3">
        <span className="rounded-lg border bg-muted/40 p-2.5"><Monitor className="size-4 text-muted-foreground"/></span>
        <div>
          <p className="text-sm font-semibold">{screen.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">{screen.location || 'No location set'}</p>
        </div>
      </div>
    </TableCell>
    <TableCell>
      <Badge variant="secondary" className={connected ? 'status-online' : 'status-neutral'}>
        <span className={`size-1.5 rounded-full ${connected ? 'bg-emerald-600' : 'bg-stone-400'}`}/>
        {connected ? 'Online' : status ? 'Offline' : 'Awaiting connection'}
      </Badge>
    </TableCell>
    <TableCell className="hidden text-xs md:table-cell">{screen.manifest?.playlistName || 'Not published'}</TableCell>
    <TableCell className="hidden lg:table-cell">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {synced ? <CheckCheck className="size-3.5 text-emerald-600"/> : <CloudDownload className="size-3.5"/>}
        {synced ? `${status?.cached || 0} files cached` : status ? `${status.cached}/${screen.manifest?.items.length || 0} downloaded` : 'Waiting for screen'}
      </div>
      {status?.error && <p className="mt-1.5 flex max-w-sm items-start gap-1.5 whitespace-normal break-words rounded-md bg-destructive/5 px-2 py-1.5 text-xs leading-snug text-destructive">
        <TriangleAlert className="mt-px size-3 shrink-0"/><span>{status.error}</span>
      </p>}
    </TableCell>
    <TableCell>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon" aria-label={`Actions for ${screen.name}`}/>}><MoreHorizontal/></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => actions.push(screen)}>Push latest changes now</DropdownMenuItem>
          <DropdownMenuItem onClick={() => actions.edit(screen)}>Edit screen &amp; layout</DropdownMenuItem>
          <DropdownMenuItem onClick={() => actions.reconnect(screen)}>New connection link</DropdownMenuItem>
          <DropdownMenuItem className="text-destructive" onClick={() => actions.remove(screen)}>Remove screen</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </TableCell>
  </TableRow>;
}

'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CircleHelp, FolderOpen, ListVideo, Loader2, LogIn, LogOut, Plus, Search, UploadCloud, WifiOff, Cloud, HardDrive, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { createClient } from '@/utils/supabase/client';
import { selectRestaurant } from '@/lib/admin-client';
import { buzz } from '@/lib/haptics';
import { isOnline, mediaRemovalBlock, playlistRemovalBlock } from '@/lib/status';
import { formatBytes, type Media, type Playlist, type RestaurantSummary, type Schedule, type Screen } from '@/lib/types';
import { useOnline } from '@/hooks/use-online';
import { useRollout } from '@/hooks/use-rollout';
import { useView } from '@/hooks/use-view';
import { actionKey, useWorkspace } from '@/hooks/use-workspace';
import { AppSidebar, VIEWS, type View } from './app-sidebar';
import { ConfirmDialog, ConnectionDialog, HelpDialog, PreviewDialog, type Confirmation } from './dashboard-dialogs';
import { MediaCard } from './media-card';
import { Activity, OfflineNote, Overview, SectionHeading } from './overview';
import { PlaylistDialog, type PlaylistDraft } from './playlist-dialog';
import { PlaylistsView } from './playlists-view';
import { AddRestaurantDialog, RestaurantsView } from './restaurants';
import { ScheduleEditor } from './schedule-editor';
import { ScreenDialog } from './screen-dialog';
import { ScreenTable, type ScreenActions } from './screen-table';
import { SettingsPanel } from './settings-panel';
import { Empty, NoResults, ViewSkeleton } from './states';
import { UploadDialog } from './upload-dialog';

const SUBTITLES: Record<View, string> = { Restaurants: 'Every restaurant you manage, each with its own screens and content.', Overview: 'Your menus, your moments. All your screens in one place.', Screens: 'A clear view of every screen in your restaurant.', 'Media library': 'Everything you need to make your screens look delicious.', Playlists: 'Put your best content on repeat.', 'Business hours': 'Open for business. Quiet when you’re not.', Settings: 'Make this workspace your own.' };
type HoursDraft = { restaurantId: string; value: Schedule };

export function Dashboard() {
  const [view, setView] = useView<View>(VIEWS, 'Overview');
  const [search, setSearch] = useState(''); const [mediaFilter, setMediaFilter] = useState('all'); const [screenFilter, setScreenFilter] = useState('all');
  const [uploadOpen, setUploadOpen] = useState(false); const [helpOpen, setHelpOpen] = useState(false); const [addOpen, setAddOpen] = useState(false);
  const [screenEditor, setScreenEditor] = useState<Screen | 'new' | null>(null); const [playlistEditor, setPlaylistEditor] = useState<Playlist | 'new' | null>(null);
  const [preview, setPreview] = useState<Media | null>(null); const [connection, setConnection] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null); const [confirming, setConfirming] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<RestaurantSummary | null>(null);
  const [hoursDraft, setHoursDraft] = useState<HoursDraft | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const online = useOnline();

  const closeEditors = useCallback(() => { setScreenEditor(null); setPlaylistEditor(null); setPreview(null); setConfirmation(null); setConnection(''); setUploadOpen(false); setSearch(''); setHoursDraft(null); }, []);
  const { workspace, account, error, pending, refresh, action, pairScreen, enterRestaurant } = useWorkspace(closeEditors);
  const follow = useRollout(workspace, refresh);

  const state = workspace?.state; const statuses = workspace?.statuses || [];
  const schedule = state?.schedule;
  const draft = hoursDraft && hoursDraft.restaurantId === workspace?.restaurantId ? hoursDraft.value : null;
  const unsavedHours = !!draft && JSON.stringify(draft) !== JSON.stringify(schedule);

  // Every page starts at its top, including after Back.
  useEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [view]);
  useEffect(() => {
    if (!unsavedHours) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsavedHours]);

  const navigate = (next: View) => { setView(next); setSearch(''); };
  const busyWith = (type: string, id?: string) => pending.has(actionKey(type, id));
  const saving = pending.size > 0;

  async function signOut() {
    setSigningOut(true);
    try { if (account?.email) await createClient().auth.signOut(); selectRestaurant(''); location.assign('/login'); }
    catch { setSigningOut(false); toast.error('Could not sign out. Please try again.'); }
  }

  /** Unsaved business hours belong to one restaurant, so leaving it asks first. */
  function leaveRestaurant(proceed: () => void) {
    if (!unsavedHours) { proceed(); return; }
    setConfirmation({ title: 'Discard unsaved business hours?', description: 'Your changes to this restaurant’s hours have not been saved.', label: 'Discard and continue', destructive: true, run: () => { setConfirmation(null); setHoursDraft(null); proceed(); } });
  }
  const switchTo = (id: string) => {
    if (id === account?.restaurantId) { if (view === 'Restaurants') navigate('Overview'); return; }
    leaveRestaurant(() => { void enterRestaurant('select', { id }, 'Switched restaurant', view === 'Restaurants' ? () => navigate('Overview') : undefined).catch(() => {}); });
  };
  const addRestaurant = () => leaveRestaurant(() => setAddOpen(true));

  /** Runs a confirmed request while the dialog shows progress; it stays open if the request fails. */
  async function whileConfirming(task: () => Promise<unknown>) {
    setConfirming(true);
    try { await task(); setConfirmation(null); } catch { /* the error is already shown */ } finally { setConfirming(false); }
  }
  /** Removing library items hides them at once; they come back by themselves if the server refuses. */
  function askRemoveFile(type: 'deleteMedia' | 'deletePlaylist', id: string, name: string, blocked: string | undefined) {
    if (blocked) { setConfirmation({ title: `${name} is still in use`, description: blocked, label: '', blocked: true }); return; }
    setConfirmation({ title: `Remove ${name}?`, description: type === 'deleteMedia' ? 'The file is deleted from your library.' : 'The playlist is deleted. Your media stays in the library.', label: 'Remove', destructive: true, run: () => { setConfirmation(null); return action({ type, id }, 'Removed').then(() => {}, () => {}); } });
  }

  async function publish(playlist: Playlist) {
    try {
      const { fresh } = await action({ type: 'publish', id: playlist.id });
      const targets = fresh?.state.screens.filter(s => s.playlistId === playlist.id).map(s => s.id) || [];
      if (fresh && targets.length) follow(fresh, targets);
      else toast.success('Published', { description: 'Choose this playlist on a screen to show it.' });
    } catch { /* the error is already shown */ }
  }
  async function savePlaylist(value: PlaylistDraft, andPublish: boolean) {
    const { id, fresh } = await action(value, andPublish ? undefined : 'Draft saved. Publish when you’re ready.');
    setPlaylistEditor(null);
    const saved = fresh?.state.playlists.find(p => p.id === id);
    if (andPublish && saved) await publish(saved);
    else if (andPublish) toast.message('Draft saved', { description: 'Publish it from the Playlists page.' });
  }
  async function saveScreen(value: Record<string, unknown> & { type: string; id?: string }) {
    if (typeof value.pairCode === 'string') {
      const { fresh, screenId } = await pairScreen(value);
      setScreenEditor(null); buzz();
      if (fresh && screenId) follow(fresh, [screenId]); else toast.success('Screen paired. The TV connects within a few seconds.');
      return;
    }
    const creating = screenEditor === 'new';
    const result = await action(value, creating ? 'Screen created. Open its link on your TV.' : undefined);
    setScreenEditor(null);
    if (result.token) setConnection(result.token);
    if (!creating) { if (result.fresh && value.id) follow(result.fresh, [value.id]); else toast.success('Screen updated'); }
  }

  const screenActions: ScreenActions = {
    connect: () => setScreenEditor('new'),
    push: screen => { void action({ type: 'pushScreen', id: screen.id }).then(({ fresh }) => { if (fresh) follow(fresh, [screen.id]); else toast.success('Pushed to the screen.'); }, () => {}); },
    edit: setScreenEditor,
    reconnect: screen => setConfirmation({ title: `New connection link for ${screen.name}?`, description: 'The current key stops working straight away. The TV stops receiving updates until you open the new link on it, or disconnect it and pair it again.', label: 'Create new link', run: () => whileConfirming(async () => { const { token } = await action({ type: 'rotateScreen', id: screen.id }, 'New screen key created'); if (token) setConnection(token); }) }),
    remove: screen => setConfirmation({ title: `Remove ${screen.name}?`, description: 'This revokes the connection key. An offline screen may keep its downloaded content until you clear it on the device.', label: 'Remove', destructive: true, run: () => whileConfirming(() => action({ type: 'deleteScreen', id: screen.id }, 'Screen removed')) }),
  };
  const screenBusy = (screen: Screen) => busyWith('pushScreen', screen.id);

  // Items being removed disappear immediately.
  const library = state?.media.filter(m => !busyWith('deleteMedia', m.id)) || [];
  const playlists = state?.playlists.filter(p => !busyWith('deletePlaylist', p.id)) || [];
  const query = search.trim().toLowerCase();
  const media = library.filter(m => m.name.toLowerCase().includes(query) && (mediaFilter === 'all' || m.type === mediaFilter));
  const screens = state?.screens.filter(s => s.name.toLowerCase().includes(query) && (screenFilter === 'all' || (screenFilter === 'online') === isOnline(statuses.find(t => t.id === s.id)?.lastSeen))) || [];
  const foundPlaylists = playlists.filter(p => p.name.toLowerCase().includes(query));
  const clearSearch = () => { setSearch(''); setMediaFilter('all'); setScreenFilter('all'); };
  const mediaCard = (item: Media) => <MediaCard key={item.id} item={item} usedIn={playlists.filter(p => p.items.some(i => i.mediaId === item.id)).length} preview={setPreview} remove={m => askRemoveFile('deleteMedia', m.id, m.name, mediaRemovalBlock(state!, m.id))}/>;

  // While switching, the list already knows the new name; a brand-new restaurant shows a placeholder.
  const restaurantName = state?.settings.name || account?.restaurants.find(r => r.id === account.restaurantId)?.name || (error ? 'My restaurant' : '');
  const signedOut = error?.status === 401;
  const addLabel = view === 'Media library' ? 'Upload media' : view === 'Playlists' ? 'Create playlist' : 'Connect screen';

  return <SidebarProvider style={{ '--sidebar-width': '15rem' } as React.CSSProperties}>
    <AppSidebar view={view} navigate={navigate} account={account} restaurantName={restaurantName} screenCount={state?.screens.length || 0} unsavedHours={unsavedHours} help={() => setHelpOpen(true)} switchTo={switchTo} addRestaurant={addRestaurant}/>
    <SidebarInset className="h-svh min-h-0 min-w-0 overflow-hidden bg-background">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b bg-card px-5 md:px-8">
        <div className="flex min-w-0 items-center gap-3"><SidebarTrigger/><Separator orientation="vertical" className="!h-8"/>{restaurantName ? <span className="truncate text-xs font-medium">{restaurantName}</span> : <Skeleton className="h-3 w-28"/>}</div>
        <div className="flex items-center gap-3">
          {account ? <><Badge variant="outline" className="hidden gap-1.5 py-1.5 text-xs sm:flex">{account.mode === 'cloud' ? <Cloud className="size-3"/> : <HardDrive className="size-3"/>}{account.mode === 'cloud' ? 'Cloud workspace' : 'Local workspace'}</Badge><Button variant="outline" className="h-8 text-xs" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? <Loader2 className="size-3.5 animate-spin"/> : account.email ? <LogOut className="size-3.5"/> : <LogIn className="size-3.5"/>}{account.email ? 'Sign out' : 'Sign in'}</Button></>
            : error ? <Button variant="outline" className="h-8 text-xs" onClick={() => location.assign('/login')}><LogIn className="size-3.5"/>Sign in</Button> : <Skeleton className="h-8 w-24"/>}
        </div>
      </header>
      {!online && <div role="status" className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-900 animate-in fade-in-0 slide-in-from-top-2 md:px-8"><WifiOff className="size-3.5 shrink-0"/>You’re offline. Showing what was last loaded; changes need a connection. Your screens keep playing.</div>}
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto"><main className="mx-auto w-full max-w-[1600px] p-5 md:p-8 lg:p-10">
        <div key={`${view}-${workspace?.restaurantId || ''}`} className="space-y-7 animate-in fade-in-0 duration-200">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div><h1 className="text-[27px] font-semibold tracking-[-1px] md:text-[30px]">{view === 'Overview' ? 'A good day to be on display.' : view}</h1><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{SUBTITLES[view]}</p></div>
            {view === 'Restaurants' && <Button className="h-9 text-xs" disabled={!account} onClick={addRestaurant}><Plus/>Add restaurant</Button>}
            {view !== 'Settings' && view !== 'Business hours' && view !== 'Restaurants' && <div className="flex gap-2">{view === 'Overview' && <Button variant="outline" className="h-9 bg-card text-xs" disabled={!state} onClick={() => setUploadOpen(true)}><UploadCloud/>Upload media</Button>}<Button className="h-9 text-xs" disabled={!state} onClick={() => view === 'Media library' ? setUploadOpen(true) : view === 'Playlists' ? setPlaylistEditor('new') : setScreenEditor('new')}><Plus/>{addLabel}</Button></div>}
          </div>
          {/* With data on screen a failed refresh is a quiet note; without data it explains how to recover. */}
          {error && online && (state
            ? <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"><span>Couldn’t refresh just now. {signedOut ? error.message : 'Showing the last loaded data.'}</span><Button variant="outline" size="sm" onClick={() => signedOut ? location.assign('/login') : void refresh()}>{signedOut ? 'Sign in' : 'Try again'}</Button></div>
            : <Alert variant="destructive"><CircleHelp/><AlertTitle>{error.message.includes('Supabase setup') ? 'Finish your Supabase setup' : signedOut ? 'Please sign in' : 'Workspace unavailable'}</AlertTitle><AlertDescription className="break-words">{error.message}<div className="mt-3 flex gap-2"><Button variant="outline" size="sm" onClick={() => void refresh()}>Try again</Button>{signedOut && <Button size="sm" onClick={() => location.assign('/login')}>Sign in</Button>}</div></AlertDescription></Alert>)}
          {!state && !error && <ViewSkeleton view={view}/>}
          {state && <>
            {view === 'Overview' && <>
              <Overview state={state} statuses={statuses} navigate={navigate} steps={{
                upload: { label: 'Upload media', run: () => setUploadOpen(true) },
                playlist: { label: 'Create playlist', run: () => setPlaylistEditor('new') },
                publish: { label: 'Open playlists', run: () => navigate('Playlists') },
                connect: { label: state.screens.length ? 'View screens' : 'Connect screen', run: () => state.screens.length ? navigate('Screens') : setScreenEditor('new') },
              }}/>
              <div className="grid items-start gap-6 xl:grid-cols-[1fr_300px]"><Card className="gap-0 overflow-hidden py-0 shadow-none"><CardHeader className="block border-b px-6 py-5"><SectionHeading title="Your screens" text="A little peace of mind, at a glance." link="View all" onClick={() => navigate('Screens')}/></CardHeader><ScreenTable screens={state.screens.slice(0, 4)} total={state.screens.length} statuses={statuses} actions={screenActions} isBusy={screenBusy}/></Card><Activity state={state}/></div>
              <section className="space-y-4"><SectionHeading title="Fresh from your library" text="Your next great screen moment is already here." link="Browse library" onClick={() => navigate('Media library')}/><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{library.slice(0, 3).map(mediaCard)}</div></section>
              <OfflineNote/>
            </>}
            {view === 'Screens' && <Card className="gap-0 overflow-hidden py-0 shadow-none">{!!state.screens.length && <CardHeader className="flex flex-col items-start justify-between gap-3 border-b p-5 sm:flex-row sm:items-center"><Tabs value={screenFilter} onValueChange={setScreenFilter}><TabsList><TabsTrigger value="all">All screens</TabsTrigger><TabsTrigger value="online">Online</TabsTrigger><TabsTrigger value="offline">Offline</TabsTrigger></TabsList></Tabs><SearchBox value={search} change={setSearch} placeholder="Find a screen…"/></CardHeader>}<ScreenTable screens={screens} total={state.screens.length} statuses={statuses} actions={screenActions} isBusy={screenBusy}/>{!screens.length && !!state.screens.length && <NoResults what="screens" query={search.trim()} clear={clearSearch}/>}</Card>}
            {view === 'Media library' && (!library.length
              ? <Empty icon={FolderOpen} title="Room for something delicious" text="Upload images and videos, then add them to a playlist." action={<Button onClick={() => setUploadOpen(true)}><Plus/>Upload media</Button>}/>
              : <><div className="flex flex-wrap items-center justify-between gap-4"><Tabs value={mediaFilter} onValueChange={setMediaFilter}><TabsList><TabsTrigger value="all">All media</TabsTrigger><TabsTrigger value="image">Images</TabsTrigger><TabsTrigger value="video">Videos</TabsTrigger></TabsList></Tabs><SearchBox value={search} change={setSearch} placeholder="Search your library…"/></div>{media.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{media.map(mediaCard)}</div> : <NoResults what="media" query={search.trim()} clear={clearSearch}/>}<p className="text-xs text-muted-foreground">{formatBytes(library.reduce((sum, item) => sum + item.size, 0))} in your library · Files download to each assigned screen before playback.</p></>)}
            {view === 'Playlists' && (!playlists.length
              ? <Empty icon={ListVideo} title="Start a new rotation" text="Choose your media, put it in order, and send it to your screens." action={<Button onClick={() => setPlaylistEditor('new')}><Plus/>Create playlist</Button>}/>
              : <><SearchBox value={search} change={setSearch} placeholder="Find a playlist…"/>{foundPlaylists.length ? <PlaylistsView state={state} playlists={foundPlaylists} publishing={id => busyWith('publish', id)} edit={setPlaylistEditor} publish={playlist => void publish(playlist)} remove={playlist => askRemoveFile('deletePlaylist', playlist.id, playlist.name, playlistRemovalBlock(state, playlist.id))}/> : <NoResults what="playlists" query={search.trim()} clear={clearSearch}/>}</>)}
            {view === 'Restaurants' && <RestaurantsView restaurants={account?.restaurants || []} currentId={account?.restaurantId || ''} open={switchTo} add={addRestaurant} remove={setRemoveTarget}/>}
            {view === 'Business hours' && <ScheduleEditor schedule={state.schedule} draft={draft} onDraft={value => setHoursDraft(value && { restaurantId: workspace!.restaurantId, value })} busy={busyWith('saveSchedule')} save={value => action({ type: 'saveSchedule', schedule: value }, 'Hours saved and queued for every screen.').then(() => buzz())}/>}
            {view === 'Settings' && <SettingsPanel key={`${workspace!.restaurantId}-${state.settings.name}`} state={state} workspace={workspace!} busy={busyWith('saveSettings')} save={name => action({ type: 'saveSettings', name }, 'Changes saved')} signOut={() => void signOut()} signingOut={signingOut}/>}
          </>}
        </div>
      </main></div>
    </SidebarInset>
    <AddRestaurantDialog open={addOpen} busy={busyWith('restaurant-create')} close={() => setAddOpen(false)} create={async name => { await enterRestaurant('create', { name }, `Added ${name}`, () => { setAddOpen(false); navigate('Overview'); }); }}/>
    <Dialog open={!!removeTarget} onOpenChange={open => { if (!open && !saving) setRemoveTarget(null); }}><DialogContent><DialogHeader><DialogTitle className="break-words leading-snug">Remove {removeTarget?.name}?</DialogTitle><DialogDescription>This permanently deletes its {removeTarget?.media} media files, {removeTarget?.playlists} playlists and {removeTarget?.screens} screens. Connected screens keep playing downloaded content until cleared on the device, but can no longer update.</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" disabled={saving} onClick={() => setRemoveTarget(null)}>Cancel</Button><Button variant="destructive" disabled={saving} onClick={() => { if (removeTarget) void enterRestaurant('delete', { id: removeTarget.id }, 'Restaurant removed').then(() => setRemoveTarget(null)).catch(() => {}); }}>{removeTarget && busyWith('restaurant-delete', removeTarget.id) && <Loader2 className="animate-spin"/>}Remove restaurant</Button></DialogFooter></DialogContent></Dialog>
    <UploadDialog mode={account?.mode} open={uploadOpen} close={() => setUploadOpen(false)} refresh={refresh}/>
    {state && screenEditor && <ScreenDialog screen={screenEditor} state={state} busy={saving} close={() => setScreenEditor(null)} save={saveScreen}/>}
    {state && playlistEditor && <PlaylistDialog playlist={playlistEditor} state={state} busy={saving} close={() => setPlaylistEditor(null)} save={savePlaylist} uploader={(open, close) => <UploadDialog mode={account?.mode} open={open} close={close} refresh={refresh}/>}/>}
    <PreviewDialog media={preview} close={() => setPreview(null)}/>
    <ConnectionDialog token={connection} mode={account?.mode} close={() => setConnection('')}/>
    <ConfirmDialog request={confirmation} busy={confirming} close={() => setConfirmation(null)}/>
    <HelpDialog open={helpOpen} change={setHelpOpen}/>
  </SidebarProvider>;
}
function SearchBox({ value, change, placeholder }: { value: string; change: (value: string) => void; placeholder: string }) {
  return <div className="relative w-full sm:w-64">
    <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"/>
    <Input aria-label={placeholder} value={value} onChange={e => change(e.target.value)} placeholder={placeholder} className="h-9 bg-card px-9 text-xs"/>
    {value && <Button variant="ghost" size="icon-xs" aria-label="Clear search" className="absolute right-1.5 top-1/2 -translate-y-1/2" onClick={() => change('')}><X/></Button>}
  </div>;
}

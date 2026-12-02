'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CircleHelp, Loader2, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { createClient } from '@/utils/supabase/client';
import { selectRestaurant } from '@/lib/admin-client';
import { buzz } from '@/lib/haptics';
import { attention, mediaRemovalBlock, playlistRemovalBlock, stateCounts } from '@/lib/status';
import type { Media, Playlist, RestaurantSummary, Schedule, Screen } from '@/lib/types';
import { useNow } from '@/hooks/use-now';
import { useOnline } from '@/hooks/use-online';
import { useRollout } from '@/hooks/use-rollout';
import { useView } from '@/hooks/use-view';
import { actionKey, useWorkspace } from '@/hooks/use-workspace';
import { t } from '@/i18n';
import { AppSidebar, VIEWS, VIEW_LABEL, type View } from './app-sidebar';
import { ConfirmDialog, ConnectionDialog, HelpDialog, PreviewDialog, type Confirmation } from './dashboard-dialogs';
import { HoursPage } from './schedule-editor';
import { MediaPage } from './media-view';
import { OverviewPage } from './overview';
import { PlaylistEditor, type PlaylistDraft } from './playlist-editor';
import { PlaylistsPage } from './playlists-view';
import { PublishDialog } from './publish-dialog';
import { AddRestaurantDialog, VenuesPage } from './restaurants';
import { ScreenDialog } from './screen-dialog';
import { ScreensPage, type ScreenActions } from './screens-view';
import { SettingsPage } from './settings-panel';
import { MenuPage } from './menu-page';
import { ViewSkeleton } from './states';
import { Band, Column } from './boxes';
import { Topbar, type SearchHit } from './topbar';
import { UploadDialog } from './upload-dialog';

type HoursDraft = { restaurantId: string; value: Schedule };
const copy = t.dialogs.dashboard;

export function Dashboard() {
  const [view, setView] = useView<View>(VIEWS, 'Overview');
  const [uploadOpen, setUploadOpen] = useState(false); const [helpOpen, setHelpOpen] = useState(false); const [addOpen, setAddOpen] = useState(false);
  const [screenEditor, setScreenEditor] = useState<Screen | 'new' | null>(null); const [playlistEditor, setPlaylistEditor] = useState<Playlist | 'new' | null>(null);
  const [selectedScreen, setSelectedScreen] = useState<string | null>(null);
  const [publishTarget, setPublishTarget] = useState<Playlist | null>(null);
  const [preview, setPreview] = useState<Media | null>(null); const [connection, setConnection] = useState('');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null); const [confirming, setConfirming] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<RestaurantSummary | null>(null);
  const [hoursDraft, setHoursDraft] = useState<HoursDraft | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const online = useOnline();
  const now = useNow();

  const closeEditors = useCallback(() => { setScreenEditor(null); setPlaylistEditor(null); setPreview(null); setConfirmation(null); setConnection(''); setUploadOpen(false); setHoursDraft(null); setSelectedScreen(null); setPublishTarget(null); }, []);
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

  const navigate = (next: View) => { setView(next); if (next !== 'Screens') setSelectedScreen(null); };
  const busyWith = (type: string, id?: string) => pending.has(actionKey(type, id));
  const saving = pending.size > 0;

  async function signOut() {
    setSigningOut(true);
    try { if (account?.email) await createClient().auth.signOut(); selectRestaurant(''); location.assign('/login'); }
    catch { setSigningOut(false); toast.error(t.shell.account.signOutFailed); }
  }

  /** Unsaved business hours belong to one restaurant, so leaving it asks first. */
  function leaveRestaurant(proceed: () => void) {
    if (!unsavedHours) { proceed(); return; }
    setConfirmation({ ...copy.discardHours, destructive: true, run: () => { setConfirmation(null); setHoursDraft(null); proceed(); } });
  }
  const switchTo = (id: string) => {
    if (id === account?.restaurantId) { if (view === 'Restaurants') navigate('Overview'); return; }
    leaveRestaurant(() => { void enterRestaurant('select', { id }, copy.switched, view === 'Restaurants' ? () => navigate('Overview') : undefined).catch(() => {}); });
  };
  const addRestaurant = () => leaveRestaurant(() => setAddOpen(true));

  /** Runs a confirmed request while the dialog shows progress; it stays open if the request fails. */
  async function whileConfirming(task: () => Promise<unknown>) {
    setConfirming(true);
    try { await task(); setConfirmation(null); } catch { /* the error is already shown */ } finally { setConfirming(false); }
  }
  /** Removing library items hides them at once; they come back by themselves if the server refuses. */
  function askRemoveFile(type: 'deleteMedia' | 'deletePlaylist', id: string, name: string, blocked: string | undefined) {
    if (blocked) { setConfirmation({ title: copy.inUse(name), description: blocked, label: '', blocked: true }); return; }
    setConfirmation({ title: copy.removeTitle(name), description: type === 'deleteMedia' ? copy.removeMedia : copy.removePlaylist, label: t.common.remove, destructive: true, run: () => { setConfirmation(null); return action({ type, id }, copy.removed).then(() => {}, () => {}); } });
  }

  /** Publishing sends the playlist to every screen that uses it, then follows them until they show it. */
  async function publish(playlist: Playlist) {
    try {
      const { fresh } = await action({ type: 'publish', id: playlist.id });
      setPublishTarget(null);
      const targets = fresh?.state.screens.filter(s => s.playlistId === playlist.id).map(s => s.id) || [];
      if (fresh && targets.length) follow(fresh, targets);
      else toast.success(copy.published, { description: copy.publishedNoScreens });
    } catch { /* the error is already shown */ }
  }
  /** The editor saves first; publishing then asks for confirmation with the facts. */
  async function savePlaylist(value: PlaylistDraft, andPublish: boolean) {
    const { id, fresh } = await action(value, andPublish ? undefined : copy.draftSaved);
    const saved = fresh?.state.playlists.find(p => p.id === id);
    if (andPublish && saved) { setPlaylistEditor(saved); setPublishTarget(saved); }
    else if (!andPublish && saved) setPlaylistEditor(saved);
  }
  async function saveScreen(value: Record<string, unknown> & { type: string; id?: string }) {
    if (typeof value.pairCode === 'string') {
      const { fresh, screenId } = await pairScreen(value);
      buzz();
      if (fresh && screenId) follow(fresh, [screenId]); else toast.success(copy.paired);
      return screenId;
    }
    const creating = screenEditor === 'new';
    const result = await action(value, creating ? copy.screenCreated : undefined);
    setScreenEditor(null);
    if (result.token) setConnection(result.token);
    if (!creating) { if (result.fresh && value.id) follow(result.fresh, [value.id]); else toast.success(copy.screenUpdated); }
    return result.id;
  }

  const screenActions: ScreenActions = {
    connect: () => setScreenEditor('new'),
    push: screen => { void action({ type: 'pushScreen', id: screen.id }).then(({ fresh }) => { if (fresh) follow(fresh, [screen.id]); else toast.success(copy.pushed); }, () => {}); },
    edit: setScreenEditor,
    reconnect: screen => setConfirmation({ ...copy.reconnect(screen.name), run: () => whileConfirming(async () => { const { token } = await action({ type: 'rotateScreen', id: screen.id }, copy.reconnected); if (token) setConnection(token); }) }),
    remove: screen => setConfirmation({ ...copy.removeScreen(screen.name), destructive: true, run: () => whileConfirming(async () => { await action({ type: 'deleteScreen', id: screen.id }, copy.screenRemoved); setSelectedScreen(null); }) }),
  };

  // Items being removed disappear immediately.
  const library = state?.media.filter(m => !busyWith('deleteMedia', m.id)) || [];
  const playlists = state?.playlists.filter(p => !busyWith('deletePlaylist', p.id)) || [];

  // While switching, the list already knows the new name; a brand-new restaurant shows a placeholder.
  const restaurantName = state?.settings.name || account?.restaurants.find(r => r.id === account.restaurantId)?.name || (error ? copy.fallbackVenue : '');
  const signedOut = error?.status === 401;
  const openSearchHit = (hit: SearchHit) => {
    if (!state) return;
    if (hit.kind === 'screen') { navigate('Screens'); setSelectedScreen(hit.id); }
    else if (hit.kind === 'playlist') { const p = state.playlists.find(x => x.id === hit.id); if (p) setPlaylistEditor(p); }
    else { navigate('Media library'); const m = state.media.find(x => x.id === hit.id); if (m) setPreview(m); }
  };
  const openScreen = (id: string) => { navigate('Screens'); setSelectedScreen(id); };
  const openPlaylist = (id: string) => { const p = state?.playlists.find(x => x.id === id); if (p) setPlaylistEditor(p); };
  const askPublish = (id: string) => { const p = state?.playlists.find(x => x.id === id); if (p) setPublishTarget(p); };
  const counts = { screens: state?.screens.length || 0, playlists: playlists.length, media: library.length, attention: state ? attention(state, statuses, now).length : 0 };
  const crumbs = view === 'Overview' || view === 'Restaurants' ? [VIEW_LABEL[view]] : [restaurantName || undefined, VIEW_LABEL[view]];

  // Editing a playlist is a full-page focus mode with its own top bar.
  const editing = state && playlistEditor;

  return <SidebarProvider defaultOpen={false} style={{ '--sidebar-width': '244px', '--sidebar-width-icon': '52px' } as React.CSSProperties}>
    {!editing && <AppSidebar view={view} navigate={navigate} account={account} restaurantName={restaurantName} counts={counts} unsavedHours={unsavedHours} help={() => setHelpOpen(true)} switchTo={switchTo} addRestaurant={addRestaurant} signOut={() => void signOut()} signingOut={signingOut}/>}
    <SidebarInset className="h-svh min-h-0 min-w-0 overflow-hidden bg-background">
      {editing ? <PlaylistEditor key={playlistEditor === 'new' ? 'new' : playlistEditor.id} playlist={playlistEditor} state={state} statuses={statuses} busy={saving} close={() => setPlaylistEditor(null)} save={savePlaylist}
        uploader={(open, close) => <UploadDialog mode={account?.mode} open={open} close={close} refresh={refresh}/>}/> : <>
        <Topbar crumbs={crumbs} state={state} open={openSearchHit}/>
        {!online && <div role="status" className="flex shrink-0 items-center gap-2 border-b border-offline/20 bg-offline-tint px-4 py-2 text-[13px] text-offline-ink md:px-8"><WifiOff className="size-4 shrink-0" strokeWidth={1.75}/>{t.common.offline.banner}</div>}
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden"><main className="flex min-h-full flex-col md:px-8">
          <Column key={`${view}-${workspace?.restaurantId || ''}`}>
            {/* With data on screen a failed refresh is a quiet note; without data it explains how to recover. */}
            {error && online && <Band first className="py-4">{state
              ? <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-offline-tint px-4 py-2.5 text-[13px] text-offline-ink"><span>{signedOut ? error.message : t.common.offline.refreshFailed}</span><Button variant="outline" size="sm" onClick={() => signedOut ? location.assign('/login') : void refresh()}>{signedOut ? t.shell.account.signIn : t.common.retry}</Button></div>
              : <Alert variant="destructive"><CircleHelp/><AlertTitle>{error.message.includes('Supabase setup') ? copy.setupTitle : signedOut ? copy.signInTitle : copy.unavailableTitle}</AlertTitle><AlertDescription className="break-words">{error.message}<div className="mt-3 flex gap-2"><Button variant="outline" size="sm" onClick={() => void refresh()}>{t.common.retry}</Button>{signedOut && <Button size="sm" onClick={() => location.assign('/login')}>{t.shell.account.signIn}</Button>}</div></AlertDescription></Alert>}</Band>}
            {!state && !error && <ViewSkeleton view={view}/>}
            {state && workspace && account && <>
              {view === 'Overview' && <OverviewPage state={state} statuses={statuses} now={now} account={account} restaurantName={restaurantName}
                navigate={navigate} openScreen={openScreen} openPlaylist={openPlaylist} publish={askPublish} pushScreen={screenActions.push}
                connect={() => setScreenEditor('new')} upload={() => setUploadOpen(true)} createPlaylist={() => setPlaylistEditor('new')}
                addRestaurant={addRestaurant} switchTo={switchTo} busy={busyWith}/>}
              {view === 'Screens' && <ScreensPage state={state} statuses={statuses} now={now} restaurantName={restaurantName} actions={screenActions}
                isBusy={screen => busyWith('pushScreen', screen.id)} selectedId={selectedScreen} select={setSelectedScreen} openPlaylist={openPlaylist}/>}
              {view === 'Media library' && <MediaPage state={state} media={library} mode={account.mode} refresh={refresh} preview={setPreview}
                remove={m => askRemoveFile('deleteMedia', m.id, m.name, mediaRemovalBlock(state, m.id))}/>}
              {view === 'Playlists' && <PlaylistsPage state={state} statuses={statuses} now={now} playlists={playlists} publishing={id => busyWith('publish', id)}
                edit={setPlaylistEditor} publish={p => setPublishTarget(p)} remove={p => askRemoveFile('deletePlaylist', p.id, p.name, playlistRemovalBlock(state, p.id))}/>}
              {view === 'Restaurants' && <VenuesPage restaurants={account.restaurants} currentId={account.restaurantId} open={switchTo} add={addRestaurant} remove={setRemoveTarget}/>}
              {view === 'Business hours' && <HoursPage schedule={state.schedule} screenCount={state.screens.length} draft={draft} onDraft={value => setHoursDraft(value && { restaurantId: workspace.restaurantId, value })}
                busy={busyWith('saveSchedule')} save={value => action({ type: 'saveSchedule', schedule: value }, copy.hoursSaved(state.screens.length)).then(() => buzz())}/>}
              {view === 'Menu' && <MenuPage key={workspace.restaurantId} state={state} restaurantName={restaurantName} saving={busyWith('saveMenu')} refresh={refresh}
                save={menu => action({ type: 'saveMenu', menu }, t.menu.toast.saved)}/>}
              {view === 'Settings' && <SettingsPage key={`${workspace.restaurantId}-${state.settings.name}`} state={state} workspace={workspace} busy={busyWith('saveSettings')}
                save={name => action({ type: 'saveSettings', name }, copy.settingsSaved)} signOut={() => void signOut()} signingOut={signingOut}/>}
            </>}
            <Band className="min-h-8 flex-1" aria-hidden><span/></Band>
          </Column>
        </main></div>
        {state && <footer role="status" className="flex h-9 shrink-0 items-center border-t border-line bg-card px-4 text-[13px] text-muted-foreground md:px-6">{t.shell.footer(stateCounts(state, statuses, now).live, state.screens.length, counts.attention)}</footer>}
      </>}
    </SidebarInset>
    <AddRestaurantDialog open={addOpen} busy={busyWith('restaurant-create')} close={() => setAddOpen(false)} create={async name => { await enterRestaurant('create', { name }, copy.venueAdded(name), () => { setAddOpen(false); navigate('Overview'); }); }}/>
    <Dialog open={!!removeTarget} onOpenChange={open => { if (!open && !saving) setRemoveTarget(null); }}><DialogContent>
      <DialogHeader><DialogTitle className="break-words">{copy.removeVenue.title(removeTarget?.name || '')}</DialogTitle><DialogDescription>{removeTarget && copy.removeVenue.text(removeTarget)}</DialogDescription></DialogHeader>
      <DialogFooter><Button variant="outline" disabled={saving} onClick={() => setRemoveTarget(null)}>{t.common.cancel}</Button><Button variant="destructive" disabled={saving} onClick={() => { if (removeTarget) void enterRestaurant('delete', { id: removeTarget.id }, copy.venueRemoved).then(() => setRemoveTarget(null)).catch(() => {}); }}>{removeTarget && busyWith('restaurant-delete', removeTarget.id) && <Loader2 className="animate-spin"/>}{copy.removeVenue.label}</Button></DialogFooter>
    </DialogContent></Dialog>
    <UploadDialog mode={account?.mode} open={uploadOpen} close={() => setUploadOpen(false)} refresh={refresh}/>
    {state && screenEditor && <ScreenDialog screen={screenEditor} state={state} statuses={statuses} busy={saving} close={() => setScreenEditor(null)} save={saveScreen}/>}
    {state && publishTarget && <PublishDialog playlist={publishTarget} state={state} statuses={statuses} now={now} busy={busyWith('publish', publishTarget.id)} close={() => setPublishTarget(null)} confirm={() => publish(publishTarget)}/>}
    <PreviewDialog media={preview} close={() => setPreview(null)}/>
    <ConnectionDialog token={connection} mode={account?.mode} close={() => setConnection('')}/>
    <ConfirmDialog request={confirmation} busy={confirming} close={() => setConfirmation(null)}/>
    <HelpDialog open={helpOpen} change={setHelpOpen}/>
  </SidebarProvider>;
}

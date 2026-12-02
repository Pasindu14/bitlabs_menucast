'use client';
import { createElement, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { RolloutNote, RolloutPanel, type RolloutLine } from '@/components/rollout-toast';
import { t } from '@/i18n';
import { buzz } from '@/lib/haptics';
import { isOnline, isSynced, minutesSince, playlistState } from '@/lib/status';
import type { Screen, ScreenStatus, Workspace } from '@/lib/types';

const TOAST_ID = 'rollout';
const CHECK_MS = 4000;
// Screens switch after the current item finishes and report every 30 seconds.
const GIVE_UP_MS = 3 * 60 * 1000;
type Rollout = { restaurantId: string; screenIds: string[]; startedAt: number; pairing: boolean };
const words = t.playlists.rollout;

/** A note toast: done (check) or still going (clock). */
function note(title: string, text: string, done: boolean, duration: number) {
  toast.custom(id => createElement(RolloutNote, { id, title, text, done }), { id: TOAST_ID, duration });
}

/** The version the screens are getting, when they all follow one playlist with nothing unpublished. */
function versionOf(workspace: Workspace, targets: Screen[]) {
  const ids = new Set(targets.map(s => s.playlistId));
  const playlist = ids.size === 1 ? workspace.state.playlists.find(p => p.id === targets[0].playlistId) : undefined;
  return { playlist, version: playlist && playlistState(playlist) === 'live' ? playlist.version : undefined };
}

function lineOf(screen: Screen, status: ScreenStatus | undefined, pairing: boolean, now: number): RolloutLine {
  const base = { id: screen.id, name: screen.name };
  if (!status) return { ...base, tone: 'unpaired', label: words.labels.waiting, text: pairing ? words.connecting : words.unpaired };
  if (!isOnline(status.lastSeen, now)) return { ...base, tone: 'offline', label: words.labels.waiting, text: words.offline(minutesSince(status.lastSeen, now)) };
  if (isSynced(screen, status)) return { ...base, tone: 'live', label: words.labels.live, text: words.showing };
  // The TV reports files of the version it is fetching; until it names the new one, it has not started.
  if (screen.manifest && status.version === screen.manifest.version && status.total > 0)
    return { ...base, tone: 'updating', label: words.labels.download, text: words.downloading(status.cached, status.total), progress: (status.cached / status.total) * 100 };
  return { ...base, tone: 'updating', label: words.labels.arriving, text: words.arriving };
}

/** Follows screens after a change was sent to them and says when it is really showing. */
export function useRollout(workspace: Workspace | null, refresh: () => Promise<unknown>) {
  const [rollout, setRollout] = useState<Rollout | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const finish = useCallback(() => { clearTimeout(timeout.current); setRollout(null); }, []);

  /** `fresh` is the data loaded after the change, so each screen already carries its new version. */
  const follow = useCallback((fresh: Workspace, screenIds: string[]) => {
    const online = screenIds.filter(id => isOnline(fresh.statuses.find(s => s.id === id)?.lastSeen));
    // A screen that has never reported or is switched off cannot confirm now; only wait when someone can.
    const firstConnection = screenIds.length === 1 && !fresh.statuses.some(s => s.id === screenIds[0]);
    if (!online.length && !firstConnection) {
      finish();
      const names = fresh.state.screens.filter(s => screenIds.includes(s.id)).map(s => s.name);
      note(words.sentTitle, words.sentOffline(names), true, 6000);
      return;
    }
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => {
      setRollout(null);
      note(words.slowTitle, words.slowText, false, 8000);
    }, GIVE_UP_MS);
    setRollout({ restaurantId: fresh.restaurantId, screenIds, startedAt: Date.now(), pairing: firstConnection });
  }, [finish]);

  useEffect(() => () => clearTimeout(timeout.current), []);

  const active = !!rollout;
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, CHECK_MS);
    return () => clearInterval(timer);
  }, [active, refresh]);

  useEffect(() => {
    if (!rollout || !workspace) return;
    // Switching restaurants ends the follow-up: its screens are no longer loaded.
    if (workspace.restaurantId !== rollout.restaurantId) { clearTimeout(timeout.current); toast.dismiss(TOAST_ID); queueMicrotask(() => setRollout(null)); return; }
    const targets = workspace.state.screens.filter(s => rollout.screenIds.includes(s.id));
    if (!targets.length) { clearTimeout(timeout.current); toast.dismiss(TOAST_ID); queueMicrotask(() => setRollout(null)); return; }
    const now = Date.now();
    const status = (id: string) => workspace.statuses.find(s => s.id === id);
    const done = targets.filter(s => isOnline(status(s.id)?.lastSeen, now) && isSynced(s, status(s.id)));
    const pending = targets.filter(s => !done.includes(s));
    const offline = pending.filter(s => status(s.id) && !isOnline(status(s.id)!.lastSeen, now));
    const single = targets.length === 1 ? targets[0].name : '';
    const { playlist, version } = versionOf(workspace, targets);
    if (done.length && done.length + offline.length === targets.length) {
      clearTimeout(timeout.current); buzz([12, 60, 18]);
      const title = single ? words.doneOne(single, version) : offline.length ? words.doneSome(done.length, targets.length, version) : words.doneAll(targets.length, version);
      const text = [words.changedAt(t.common.time(new Date(now))), offline.length ? words.stillWaiting(offline.map(s => s.name)) : ''].filter(Boolean).join(' · ');
      note(title, text, true, 6000);
      queueMicrotask(() => setRollout(null));
      return;
    }
    const title = playlist && version ? words.titleVersion(playlist.name, version)
      : single ? words.titleArriving(single) : playlist ? words.titleArriving(playlist.name) : words.screensArriving(targets.length);
    const aside = words.progress(done.length, targets.length, t.common.time(new Date(rollout.startedAt)));
    const lines = targets.map(s => lineOf(s, status(s.id), rollout.pairing, now));
    toast.custom(id => createElement(RolloutPanel, { id, title, aside, lines, footer: words.later }), { id: TOAST_ID, duration: Infinity });
  }, [rollout, workspace]);

  return follow;
}

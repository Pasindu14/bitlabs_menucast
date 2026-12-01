'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { buzz } from '@/lib/haptics';
import { isOnline, isSynced, plural } from '@/lib/status';
import type { Workspace } from '@/lib/types';

const TOAST_ID = 'rollout';
const CHECK_MS = 4000;
// Screens switch after the current item finishes and report every 30 seconds.
const GIVE_UP_MS = 3 * 60 * 1000;
type Rollout = { restaurantId: string; screenIds: string[] };

/** Follows screens after a change was sent to them and says when it is really showing. */
export function useRollout(workspace: Workspace | null, refresh: () => Promise<unknown>) {
  const [rollout, setRollout] = useState<Rollout | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  const finish = useCallback(() => { clearTimeout(timeout.current); setRollout(null); }, []);

  /** `fresh` is the data loaded after the change, so each screen already carries its new version. */
  const follow = useCallback((fresh: Workspace, screenIds: string[]) => {
    const online = screenIds.filter(id => isOnline(fresh.statuses.find(s => s.id === id)?.lastSeen));
    const waiting = screenIds.length - online.length;
    // A screen that has never reported or is switched off cannot confirm now; only wait when someone can.
    const firstConnection = screenIds.length === 1 && !fresh.statuses.some(s => s.id === screenIds[0]);
    if (!online.length && !firstConnection) {
      finish();
      toast.success('Sent to your screens', { id: TOAST_ID, duration: 6000, description: `${plural(waiting, 'screen is', 'screens are')} offline and will update after reconnecting.` });
      return;
    }
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => {
      setRollout(null);
      toast.message('Still updating', { id: TOAST_ID, duration: 8000, description: 'Screens finish what they are playing first. Check the Screens page in a moment.' });
    }, GIVE_UP_MS);
    setRollout({ restaurantId: fresh.restaurantId, screenIds });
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
    const status = (id: string) => workspace.statuses.find(s => s.id === id);
    const done = targets.filter(s => isOnline(status(s.id)?.lastSeen) && isSynced(s, status(s.id)));
    const pending = targets.filter(s => !done.includes(s));
    const offline = pending.filter(s => status(s.id) && !isOnline(status(s.id)!.lastSeen));
    const single = targets.length === 1 ? targets[0].name : '';
    if (done.length && done.length + offline.length === targets.length) {
      clearTimeout(timeout.current); buzz([12, 60, 18]);
      toast.success(single ? `${single} is live` : offline.length ? `${done.length} of ${targets.length} screens are live` : `All ${targets.length} screens are live`, {
        id: TOAST_ID, duration: 6000, description: offline.length ? `${plural(offline.length, 'offline screen')} will update after reconnecting.` : 'Showing your latest content.',
      });
      queueMicrotask(() => setRollout(null));
      return;
    }
    toast.loading(single ? `Updating ${single}…` : `Updating ${targets.length} screens…`, {
      id: TOAST_ID, duration: Infinity,
      description: single ? 'Waiting for the TV to confirm.' : `${done.length} of ${targets.length} showing the new content.`,
    });
  }, [rollout, workspace]);

  return follow;
}

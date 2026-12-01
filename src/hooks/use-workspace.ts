'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { adminFetch, selectedRestaurant, selectRestaurant } from '@/lib/admin-client';
import type { Workspace } from '@/lib/types';

export type LoadError = { message: string; status?: number };
/** What stays on screen while another restaurant loads. */
export type Account = Pick<Workspace, 'email' | 'mode' | 'restaurants' | 'restaurantId'>;
export type ActionResult = { id?: string; token?: string; screenId?: string };

const POLL_MS = 30000;
export const actionKey = (type: string, id = '') => `${type}:${id}`;

async function postJson<T>(url: string, body: unknown) {
  let response: Response;
  try { response = await adminFetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('Could not reach the server. Check your connection and try again.'); }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'The request could not be completed. Please try again.');
  return result as T;
}

/** The selected restaurant's data, kept fresh, plus every call that changes it. */
export function useWorkspace(onRestaurantGone: () => void) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [error, setError] = useState<LoadError | null>(null);
  const [pending, setPending] = useState<ReadonlySet<string>>(() => new Set());
  const sent = useRef(0), applied = useRef(0);
  const gone = useRef(onRestaurantGone);
  useEffect(() => { gone.current = onRestaurantGone; });

  /** Resolves with the fresh data, or null when this answer was dropped or the load failed. */
  const refresh = useCallback(async function load(): Promise<Workspace | null> {
    const restaurant = selectedRestaurant(); const mine = ++sent.current;
    try {
      const response = await adminFetch('/api/admin/state', { cache: 'no-store' }, restaurant);
      const data = await response.json().catch(() => ({}));
      // Switched while loading, or a newer answer already arrived: this one is out of date.
      if (restaurant !== selectedRestaurant() || mine < applied.current) return null;
      if (response.status === 410) { selectRestaurant(''); gone.current(); setWorkspace(null); toast.error(data.error); return load(); }
      if (!response.ok) { setError({ message: data.error || 'Your workspace could not be loaded.', status: response.status }); return null; }
      applied.current = mine;
      selectRestaurant(data.restaurantId); setWorkspace(data); setError(null);
      setAccount({ email: data.email, mode: data.mode, restaurants: data.restaurants, restaurantId: data.restaurantId });
      return data as Workspace;
    } catch {
      if (mine >= applied.current) setError({ message: 'Could not reach the server.' });
      return null;
    }
  }, []);

  // A hidden tab stops polling and catches up the moment it is shown again or the network returns.
  useEffect(() => {
    const poll = () => { if (!document.hidden) void refresh(); };
    void refresh();
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('online', poll);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', poll); window.removeEventListener('online', poll); };
  }, [refresh]);

  /** Marks `key` as in progress until `task` settles, so the matching control can show it. */
  const track = useCallback(async <T,>(key: string, task: () => Promise<T>) => {
    setPending(current => new Set(current).add(key));
    try { return await task(); }
    finally { setPending(current => { const next = new Set(current); next.delete(key); return next; }); }
  }, []);

  /** Runs one dashboard action. Success is announced on the server's reply; the data refreshes right after. */
  const action = useCallback((value: Record<string, unknown> & { type: string; id?: string }, success?: string) => track(actionKey(value.type, value.id), async () => {
    try {
      const result = await postJson<ActionResult>('/api/admin/action', value);
      if (success) toast.success(success);
      const fresh = await refresh();
      return { ...result, fresh };
    } catch (e) { toast.error((e as Error).message); throw e; }
  }), [refresh, track]);

  /** Pairing: the TV shows a short code; entering it here creates the screen and delivers its key to the TV. */
  const pairScreen = useCallback((value: Record<string, unknown>) => track(actionKey('pair'), async () => {
    try {
      const { type: _type, id: _id, pairCode, ...fields } = value; void _type; void _id;
      const result = await postJson<ActionResult>('/api/admin/pair', { ...fields, code: pairCode });
      const fresh = await refresh();
      return { ...result, fresh };
    } catch (e) { toast.error((e as Error).message); throw e; }
  }), [refresh, track]);

  /** Creating, selecting or deleting a restaurant all end by showing another one. */
  const enterRestaurant = useCallback((path: 'create' | 'select' | 'delete', body: { id?: string; name?: string }, success: string, entered?: () => void) => track(actionKey(`restaurant-${path}`, body.id), async () => {
    try {
      const { id } = await postJson<{ id: string }>(`/api/admin/restaurants/${path}`, body);
      selectRestaurant(id);
      // Clear first, so one restaurant's data is never shown under another's name. The list stays for the sidebar.
      setWorkspace(null); setAccount(current => current && { ...current, restaurantId: id }); gone.current(); entered?.();
      await refresh(); toast.success(success);
    } catch (e) { toast.error((e as Error).message); throw e; }
  }), [refresh, track]);

  return { workspace, account, error, pending, refresh, action, pairScreen, enterRestaurant };
}

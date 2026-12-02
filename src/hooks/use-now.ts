import { useSyncExternalStore } from 'react';

// One shared clock. It reads the time only in the browser after the page is up, never while the page is built.
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();
const EVERY = 30000;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => { now = Date.now(); listeners.forEach(notify => notify()); }, EVERY);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) { clearInterval(timer); timer = undefined; }
  };
}

/** The current time, refreshed every 30 seconds, so "5m ago" and "open until" stay true without a reload. */
export function useNow() {
  return useSyncExternalStore(subscribe, () => now, () => 0);
}

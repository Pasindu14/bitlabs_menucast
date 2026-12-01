import { useCallback, useSyncExternalStore } from 'react';

const CHANGED = 'menucast-view';
function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('popstate', onChange);
  return () => { window.removeEventListener(CHANGED, onChange); window.removeEventListener('popstate', onChange); };
}

/** The dashboard page named in `?view=`, so a reload stays where it was. */
export function useView<T extends string>(views: readonly T[], fallback: T) {
  const read = () => {
    const requested = new URLSearchParams(location.search).get('view') as T | null;
    return requested && views.includes(requested) ? requested : fallback;
  };
  const view = useSyncExternalStore(subscribe, read, () => fallback);
  const setView = useCallback((next: T) => {
    history.replaceState(null, '', `/?view=${encodeURIComponent(next)}`);
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [view, setView] as const;
}

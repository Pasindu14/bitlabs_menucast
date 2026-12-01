/** A short buzz for a real achievement. Works on Android browsers; others ignore it. */
export function buzz(pattern: number | number[] = 12) {
  if (typeof navigator === 'undefined' || !navigator.vibrate || !navigator.userActivation?.hasBeenActive) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  navigator.vibrate(pattern);
}

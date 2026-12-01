/**
 * In-memory fixed-window limiter. It protects one server instance; the database keeps its own limit
 * for callers that skip this server.
 */
export function createRateLimiter(limit: number, windowMs: number, now: () => number = Date.now) {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return function allow(key: string) {
    const time = now();
    if (windows.size > 10000) for (const [k, w] of windows) if (w.resetAt <= time) windows.delete(k);
    const window = windows.get(key);
    if (!window || window.resetAt <= time) { windows.set(key, { count: 1, resetAt: time + windowMs }); return true; }
    if (window.count >= limit) return false;
    window.count++;
    return true;
  };
}

/** The address set by the hosting proxy (Vercel or Caddy). */
export const clientAddress = (request: Request) => request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';

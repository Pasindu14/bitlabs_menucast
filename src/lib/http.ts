import { AppError } from './server-store';
import { ZodError } from 'zod';
export const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
export function failure(error: unknown) {
  if (error instanceof ZodError) return json({ error: error.issues.map(i => i.message).join(' ') }, 400);
  if (error instanceof AppError) return json({ error: error.message }, error.status);
  console.error('MenuCast request failed', error instanceof Error ? error.message : 'Unknown error');
  return json({ error: 'The request could not be completed. Please try again.' }, 500);
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin) return;
  // Compare with the host the browser actually used: request.url can be normalised (127.0.0.1 becomes localhost) or rewritten by a proxy.
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || new URL(request.url).host;
  let originHost = '';
  try { originHost = new URL(origin).host; } catch { /* "null" or malformed origins are rejected below */ }
  if (!originHost || originHost !== host) throw new AppError('Cross-origin request rejected.', 403);
}
export function binary(buffer: Buffer, mime: string, request: Request) {
  const safeMime = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'video/mp4', 'video/webm'].includes(mime) ? mime : 'application/octet-stream';
  const headers: Record<string, string> = { 'Content-Type': safeMime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" };
  const range = request.headers.get('range');
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buffer.length}` } });
    const start = match[1] ? Number(match[1]) : Math.max(0, buffer.length - Number(match[2]));
    const end = match[1] && match[2] ? Math.min(Number(match[2]), buffer.length - 1) : buffer.length - 1;
    if (start > end || start >= buffer.length) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buffer.length}` } });
    return new Response(new Uint8Array(buffer.subarray(start, end + 1)), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${buffer.length}`, 'Content-Length': String(end - start + 1) } });
  }
  return new Response(new Uint8Array(buffer), { headers: { ...headers, 'Content-Length': String(buffer.length) } });
}

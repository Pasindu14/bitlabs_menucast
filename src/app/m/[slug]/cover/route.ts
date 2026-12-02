import { readFile } from 'node:fs/promises';
import { readLocalSnapshot } from '@/lib/public-menu';

/** Local demo only: the cover photo of a published menu (cloud menus use the public storage URL instead). */
export async function GET(_request: Request, { params }: RouteContext<'/m/[slug]/cover'>) {
  const snapshot = await readLocalSnapshot((await params).slug);
  if (!snapshot?.coverPath) return new Response('Not found', { status: 404 });
  try {
    return new Response(new Uint8Array(await readFile(snapshot.coverPath)), { headers: { 'Content-Type': snapshot.coverMime || 'application/octet-stream', 'Cache-Control': 'public, max-age=300' } });
  } catch { return new Response('Not found', { status: 404 }); }
}

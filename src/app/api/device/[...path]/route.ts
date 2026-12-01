import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { clientAddress, createRateLimiter } from '@/lib/rate-limit';
import { AppError, BUCKET, pairPoll, pairStart, dataRoot, demoFile, deviceClient, deviceManifest, realtimeTopic, saveStatus, hash } from '@/lib/server-store';
import { binary, failure, json } from '@/lib/http';
// Generous for a restaurant full of TVs (each asks about once per 15 minutes), tight for a flood.
const allowPairing = createRateLimiter(30, 15 * 60 * 1000);
export async function GET(request: Request, route: { params: Promise<{ path: string[] }> }) {
  try {
    const parts = (await route.params).path;
    if (parts[0] === 'config') {
      // Public project values plus this screen's push channel. Works before anything is published.
      const token = request.headers.get('authorization')?.replace(/^Bearer /, '') || '';
      if (!/^[a-f0-9]{64}$/.test(token)) throw new AppError('Invalid screen key.', 401);
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      return json(url && key ? { realtime: { url, key, topic: realtimeTopic(hash(token)) } } : { realtime: null });
    }
    const device = await deviceManifest(request);
    if (parts[0] === 'manifest') return json(device.manifest);
    if (parts[0] === 'media-url') {
      const media = device.manifest.items.find(m => m.id === parts[1]); if (!media) throw new AppError('This media is not assigned to the screen.', 403);
      if (device.mode === 'cloud' && !media.demo) {
        // Large files go straight from Storage to the TV, never through this server.
        const { data, error } = await deviceClient(device.token).storage.from(BUCKET).createSignedUrl(media.storagePath, 3600);
        if (error || !data) throw new AppError(error?.message || 'Media is unavailable.', 403);
        return json({ url: data.signedUrl, direct: true });
      }
      return json({ url: `/api/device/media/${encodeURIComponent(media.id)}`, direct: false });
    }
    if (parts[0] === 'media') {
      const media = device.manifest.items.find(m => m.id === parts[1]); if (!media) throw new AppError('This media is not assigned to the screen.', 403);
      if (media.demo) return binary(await demoFile(media.storagePath), 'image/svg+xml', request);
      if (device.mode === 'cloud') { const { data, error } = await deviceClient(device.token).storage.from(BUCKET).download(media.storagePath); if (error) throw new AppError(error.message, 403); return binary(Buffer.from(await data.arrayBuffer()), media.mime, request); }
      return binary(await readFile(path.join(dataRoot, 'media', media.id)), media.mime, request);
    }
    throw new AppError('Not found.', 404);
  } catch (error) { return failure(error); }
}
export async function POST(request: Request, route: { params: Promise<{ path: string[] }> }) {
  const parts = (await route.params).path;
  // Pairing runs before the TV has a screen key, so these two calls are unauthenticated by design.
  if (parts[0] === 'pair' && parts[1] === 'start') {
    try {
      if (!allowPairing(clientAddress(request))) throw new AppError('Too many pairing requests. Try again shortly.', 429);
      return json(await pairStart(request));
    } catch (error) { return failure(error); }
  }
  if (parts[0] === 'pair' && parts[1] === 'poll') { try { const value = z.object({ code: z.string().max(12), secret: z.string().regex(/^[a-f0-9]{64}$/) }).parse(await request.json()); return json(await pairPoll(request, value.code, value.secret)); } catch (error) { return failure(error); } }
  try { const value = z.object({ version: z.string().max(100), state: z.string().max(40), cached: z.number().int().min(0).max(100), total: z.number().int().min(0).max(100), persistent: z.boolean(), error: z.string().max(300).optional() }).parse(await request.json()); await saveStatus(request, value); return json({ ok: true }); }
  catch (error) { return failure(error); }
}

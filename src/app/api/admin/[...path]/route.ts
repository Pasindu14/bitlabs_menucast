import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { activity, AppError, BUCKET, context, createRestaurant, dataRoot, deleteRestaurant, demoFile, detectMime, getStatuses, hash, listRestaurants, MAX_UPLOAD, mutate, notifyScreens, pairCheck, pairClaim, readState, removeStatuses, withRestaurantCookie } from '@/lib/server-store';
import { applyAction, actionSchema, layoutSchema } from '@/lib/actions';
import { publishMenu } from '@/lib/menu-publish';
import { ORIENTATIONS } from '@/lib/types';
import { binary, failure, json, sameOrigin } from '@/lib/http';
import { FITS, type Media } from '@/lib/types';

// The browser may reuse a media redirect until shortly before the signed link expires.
const SIGNED_URL_SECONDS = 3600;
export async function GET(request: Request, route: { params: Promise<{ path: string[] }> }) {
  try {
    const ctx = await context(request); const parts = (await route.params).path;
    const state = await readState(ctx);
    if (parts[0] === 'state') {
      const [statuses, restaurants] = await Promise.all([getStatuses(ctx, state.screens.map(s => s.id)), listRestaurants(ctx)]);
      return json({ state, statuses, mode: ctx.mode, email: ctx.email, restaurants, restaurantId: ctx.workspaceId });
    }
    if (parts[0] === 'media') {
      const media = state.media.find(m => m.id === parts[1]); if (!media) throw new AppError('Media not found.', 404);
      if (media.demo) return binary(await demoFile(media.storagePath), 'image/svg+xml', request);
      if (ctx.mode === 'cloud') { const { data, error } = await ctx.client.storage.from(BUCKET).createSignedUrl(media.storagePath, SIGNED_URL_SECONDS); if (error || !data) throw new AppError(error?.message || 'Media is unavailable.'); return new Response(null, { status: 302, headers: { Location: data.signedUrl, 'Cache-Control': `private, max-age=${SIGNED_URL_SECONDS - 600}` } }); }
      return binary(await readFile(path.join(dataRoot, 'media', media.id)), media.mime, request);
    }
    throw new AppError('Not found.', 404);
  } catch (error) { return failure(error); }
}
export async function POST(request: Request, route: { params: Promise<{ path: string[] }> }) {
  try {
    sameOrigin(request); const ctx = await context(request); const parts = (await route.params).path;
    if (parts[0] === 'restaurants') {
      // The superadmin account owns every restaurant; the selection lives in a cookie and scopes all other calls.
      const all = await listRestaurants(ctx);
      if (parts[1] === 'create') {
        const { name } = z.object({ name: z.string().trim().min(1).max(80) }).parse(await request.json());
        const id = await createRestaurant(ctx, name); return withRestaurantCookie(json({ id }, 201), request, id);
      }
      if (parts[1] === 'select') {
        const { id } = z.object({ id: z.string().max(40) }).parse(await request.json());
        if (!all.some(r => r.id === id)) throw new AppError('Restaurant not found.', 404);
        return withRestaurantCookie(json({ id }), request, id);
      }
      if (parts[1] === 'delete') {
        const { id } = z.object({ id: z.string().max(40) }).parse(await request.json());
        const next = await deleteRestaurant(ctx, id); return withRestaurantCookie(json({ id: next }), request, next);
      }
      throw new AppError('Not found.', 404);
    }
    if (parts[0] === 'pair') {
      // Connect a TV that is showing a pairing code: create the screen here, then hand its key to the TV.
      const input = z.object({ code: z.string().min(4).max(12), name: z.string().trim().min(1).max(80), location: z.string().max(100), playlistId: z.string().min(1).max(100), layout: layoutSchema.nullable().optional(), fit: z.enum(FITS), muted: z.boolean(), orientation: z.enum(ORIENTATIONS).optional() }).parse(await request.json());
      await pairCheck(ctx, input.code);
      const result = await mutate(ctx, state => applyAction(state, { type: 'createScreen', name: input.name, location: input.location, playlistId: input.playlistId, layout: input.layout, fit: input.fit, muted: input.muted, orientation: input.orientation })) as { token: string; screenId: string };
      try { await pairClaim(ctx, input.code, result.token); }
      catch (error) { await mutate(ctx, state => applyAction(state, { type: 'deleteScreen', id: result.screenId })).catch(() => {}); throw error; }
      return json({ screenId: result.screenId }, 201);
    }
    if (parts[0] === 'menu' && parts[1] === 'publish') {
      const { menu } = z.object({ menu: z.unknown() }).parse(await request.json());
      return json(await publishMenu(ctx, menu));
    }
    if (parts[0] === 'action') {
      const action = actionSchema.parse(await request.json());
      const removedMedia = action.type === 'deleteMedia' ? (await readState(ctx)).media.find(m => m.id === action.id) : undefined;
      let changed: string[] = [];
      const result = await mutate(ctx, state => {
        const before = new Map(state.screens.map(s => [s.id, s.manifest?.version]));
        const value = applyAction(state, action);
        changed = state.screens.filter(s => s.manifest && before.get(s.id) !== s.manifest.version).map(s => s.tokenHash);
        return value;
      });
      if (ctx.mode === 'cloud') await notifyScreens(changed);
      if (action.type === 'deleteScreen') await removeStatuses(ctx, [action.id]);
      if (removedMedia && !removedMedia.demo) {
        if (ctx.mode === 'cloud') {
          const { error } = await ctx.client.storage.from(BUCKET).remove([removedMedia.storagePath]);
          if (error) console.error('Orphaned media object needs cleanup:', removedMedia.id);
        } else if (/^[a-f0-9-]{36}$/.test(removedMedia.id)) await unlink(path.join(dataRoot, 'media', removedMedia.id)).catch(() => {});
      }
      return json(result);
    }
    if (parts[0] === 'upload' && parts[1] === 'init') {
      if (ctx.mode !== 'cloud') throw new AppError('Direct uploads are only used in cloud mode.');
      z.object({ size: z.number().int().min(1).max(MAX_UPLOAD), mime: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']) }).parse(await request.json());
      const id = randomUUID();
      const { data, error } = await ctx.client.storage.from(BUCKET).createSignedUploadUrl(`${ctx.userId}/${id}`);
      if (error || !data) throw new AppError(error?.message || 'Could not start the upload.');
      return json({ id, signedUrl: data.signedUrl });
    }
    if (parts[0] === 'upload' && parts[1] === 'complete') {
      if (ctx.mode !== 'cloud') throw new AppError('Direct uploads are only used in cloud mode.');
      const input = z.object({ id: z.uuid(), name: z.string().trim().min(1).max(200) }).parse(await request.json());
      const storagePath = `${ctx.userId}/${input.id}`;
      const remove = () => ctx.client.storage.from(BUCKET).remove([storagePath]);
      const signed = await ctx.client.storage.from(BUCKET).createSignedUrl(storagePath, 300);
      if (signed.error || !signed.data) throw new AppError('The uploaded file was not found. Please retry.', 404);
      const response = await fetch(signed.data.signedUrl, { signal: AbortSignal.timeout(120000) });
      if (!response.ok || !response.body) throw new AppError('The uploaded file could not be read. Please retry.');
      // Stream the object once for size, content signature and checksum without holding it in memory.
      const digest = createHash('sha256'); const head = new Uint8Array(12); let size = 0, headLength = 0;
      for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
        if (headLength < 12) { const take = Math.min(12 - headLength, chunk.length); head.set(chunk.subarray(0, take), headLength); headLength += take; }
        size += chunk.length; if (size > MAX_UPLOAD) break; digest.update(chunk);
      }
      const mime = detectMime(head);
      if (!size || size > MAX_UPLOAD || !mime) { await remove(); throw new AppError(size > MAX_UPLOAD ? 'The upload limit is 100 MB per file.' : 'Supported files: JPG, PNG, WebP, MP4, and WebM.'); }
      const media: Media = { id: input.id, name: input.name.replace(/\.[^.]+$/, '').slice(0, 100) || 'Untitled', type: mime.startsWith('video') ? 'video' : 'image', mime, size, sha256: digest.digest('hex'), storagePath, createdAt: new Date().toISOString() };
      try { await mutate(ctx, state => { if (state.media.some(m => m.id === media.id)) throw new AppError('This upload was already added.', 409); state.media.unshift(media); activity(state, `Uploaded “${media.name}”.`); }); }
      catch (error) { if (!(error instanceof AppError && error.status === 409)) await remove(); throw error; }
      return json(media, 201);
    }
    if (parts[0] === 'upload') {
      const max = MAX_UPLOAD;
      if (Number(request.headers.get('content-length')) > max + 1024 * 1024) throw new AppError('The upload limit is 100 MB per file.', 413);
      const form = await request.formData(); const file = form.get('file');
      if (!(file instanceof File) || !file.size || file.size > max) throw new AppError('Choose a file between 1 byte and 100 MB.');
      const buffer = Buffer.from(await file.arrayBuffer());
      const mime = detectMime(buffer.subarray(0, 12));
      if (!mime) throw new AppError('Supported files: JPG, PNG, WebP, MP4, and WebM.');
      const id = randomUUID(); const storagePath = `${ctx.userId}/${id}`;
      const media: Media = { id, name: file.name.replace(/\.[^.]+$/, '').slice(0, 100), type: mime.startsWith('video') ? 'video' : 'image', mime, size: buffer.length, sha256: hash(buffer), storagePath, createdAt: new Date().toISOString() };
      if (ctx.mode === 'cloud') { const { error } = await ctx.client.storage.from(BUCKET).upload(storagePath, buffer, { contentType: mime, upsert: false }); if (error) throw new AppError(error.message); }
      else { await mkdir(path.join(dataRoot, 'media'), { recursive: true }); await writeFile(path.join(dataRoot, 'media', id), buffer); }
      try { await mutate(ctx, state => { state.media.unshift(media); activity(state, `Uploaded “${media.name}”.`); }); }
      catch (error) { if (ctx.mode === 'cloud') await ctx.client.storage.from(BUCKET).remove([storagePath]); else await unlink(path.join(dataRoot, 'media', id)); throw error; }
      return json(media, 201);
    }
    throw new AppError('Not found.', 404);
  } catch (error) { return failure(error); }
}

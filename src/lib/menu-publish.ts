import 'server-only';
import { mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { activity, AppError, BUCKET, dataRoot, dbError, mutate, readState } from './server-store';
import { buildPublicMenu, menuDraftSchema, SLUG, slugify, type MenuDraft } from './menu';
import { localMenuFile, menuTag, readLocalSnapshot } from './public-menu';

/** Public bucket for menu pictures (the cover); TV media stay private in BUCKET. */
export const MENU_BUCKET = 'menucast-menu';
type Ctx = Parameters<typeof readState>[0];

/** Saves the draft and makes it the live guest menu at /m/<slug>. The link never changes once it has been published. */
export async function publishMenu(ctx: Ctx, input: unknown) {
  const draft = menuDraftSchema.parse(input) as MenuDraft;
  const state = await readState(ctx);
  const workspaceId = ctx.workspaceId!;
  const locked = state.menu?.publishedAt ? state.menu.slug : '';
  const slug = locked || draft.slug || slugify(state.settings.name) || `menu-${workspaceId.slice(0, 6)}`;
  if (!SLUG.test(slug)) throw new AppError('The link needs 3–48 lowercase letters, numbers or dashes.');
  if (!draft.items.some(item => !item.hidden)) throw new AppError('Add at least one dish before you publish.');

  const cover = draft.coverMediaId ? state.media.find(m => m.id === draft.coverMediaId && m.type === 'image') : undefined;
  if (draft.coverMediaId && !cover) throw new AppError('The cover photo is no longer in the media library. Pick another one.');
  const publishedAt = new Date().toISOString();

  if (ctx.mode === 'cloud') {
    let coverUrl: string | undefined;
    if (cover && !cover.demo) {
      // Copy the photo into the public menu bucket once; the file name carries the media id, so it never goes stale.
      const target = `${ctx.userId}/${workspaceId}/${cover.id}`;
      const copied = await ctx.client.storage.from(BUCKET).copy(cover.storagePath, target, { destinationBucket: MENU_BUCKET });
      if (copied.error && !/exist/i.test(copied.error.message)) throw new AppError(`The cover photo could not be published: ${copied.error.message}`);
      coverUrl = ctx.client.storage.from(MENU_BUCKET).getPublicUrl(target).data.publicUrl;
    }
    const menu = buildPublicMenu(draft, state.settings.name, slug, coverUrl, publishedAt);
    const { error } = await ctx.client.from('menucast_public_menus').upsert({ slug, workspace_id: workspaceId, owner_id: ctx.userId, data: menu, published_at: publishedAt }, { onConflict: 'workspace_id' });
    if (error) {
      if (error.code === '23505') throw new AppError('That link is already used by another venue. Pick another one.', 409);
      dbError(error.message);
    }
  } else {
    // Local demo: one JSON file per slug, remembering which restaurant owns it.
    await mkdir(path.dirname(localMenuFile(slug)), { recursive: true });
    const existing = await readLocalSnapshot(slug);
    if (existing && existing.workspaceId !== workspaceId) throw new AppError('That link is already used by another venue. Pick another one.', 409);
    const menu = buildPublicMenu(draft, state.settings.name, slug, cover ? `/m/${slug}/cover?v=${cover.id}` : undefined, publishedAt);
    const coverPath = cover ? (cover.demo ? path.join(process.cwd(), 'public', cover.storagePath) : path.join(dataRoot, 'media', cover.id)) : undefined;
    const temp = path.join(path.dirname(localMenuFile(slug)), `${randomUUID()}.tmp`);
    await writeFile(temp, JSON.stringify({ workspaceId, coverPath, coverMime: cover?.mime, menu }));
    await rename(temp, localMenuFile(slug));
    // A restaurant has one live link: drop any older file it owned under another slug.
    for (const name of await readdir(path.dirname(localMenuFile(slug))).catch(() => [] as string[])) {
      if (!name.endsWith('.json') || name === `${slug}.json`) continue;
      const other = JSON.parse(await readFile(path.join(path.dirname(localMenuFile(slug)), name), 'utf8').catch(() => '{}')) as { workspaceId?: string };
      if (other.workspaceId === workspaceId) await unlink(path.join(path.dirname(localMenuFile(slug)), name)).catch(() => {});
    }
  }

  await mutate(ctx, current => {
    current.menu = { ...draft, slug, updatedAt: publishedAt, publishedAt };
    activity(current, 'Published the menu for guests.');
  });
  // Guests see the new menu on their next load.
  revalidateTag(menuTag(slug), { expire: 0 });
  return { slug, publishedAt };
}

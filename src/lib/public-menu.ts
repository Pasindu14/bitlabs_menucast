import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { cacheLife, cacheTag } from 'next/cache';
import { createClient } from '@supabase/supabase-js';
import { SLUG, type PublicMenu } from './menu';

/** Published guest menus. Cloud: a public RPC by slug. Local demo: .menucast/menus/<slug>.json. */
export const menuTag = (slug: string) => `menu:${slug}`;
export const localMenuFile = (slug: string) => path.join(process.cwd(), '.menucast', 'menus', `${slug}.json`);
type LocalSnapshot = { workspaceId: string; coverPath?: string; coverMime?: string; menu: PublicMenu };

export async function readLocalSnapshot(slug: string): Promise<LocalSnapshot | null> {
  if (process.env.MENUCAST_LOCAL_DEMO !== 'true' || !SLUG.test(slug)) return null;
  try { return JSON.parse(await readFile(localMenuFile(slug), 'utf8')) as LocalSnapshot; } catch { return null; }
}

/** Cached until the owner publishes again (publishing expires the tag). */
export async function getPublicMenu(slug: string): Promise<PublicMenu | null> {
  'use cache';
  cacheTag(menuTag(slug));
  cacheLife('days');
  if (!SLUG.test(slug)) return null;
  const local = await readLocalSnapshot(slug);
  if (local) return local.menu;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.rpc('menucast_public_menu', { p_slug: slug });
  // Throwing keeps a temporary failure out of the cache; the page shows a friendly note instead.
  if (error) throw new Error(`Public menu lookup failed: ${error.message}`);
  return (data as PublicMenu | null) ?? null;
}

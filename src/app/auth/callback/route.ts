import { createClient } from '@/utils/supabase/server';
import { NextResponse } from 'next/server';
export async function GET(request: Request) {
  const url = new URL(request.url); const code = url.searchParams.get('code');
  const next = url.searchParams.get('next') === '/account/password' ? '/account/password' : '/';
  if (code) { const { error } = await (await createClient()).auth.exchangeCodeForSession(code); if (!error) return NextResponse.redirect(new URL(next, url.origin)); }
  return NextResponse.redirect(new URL('/login', url.origin));
}

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  let signedIn = false;
  if (request.cookies.getAll().some(cookie => cookie.name.startsWith('sb-'))) {
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values) {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    // Validating claims also refreshes expired access tokens through the cookie adapter.
    const { data } = await supabase.auth.getClaims();
    signedIn = !!data?.claims?.sub;
    response.headers.set('Cache-Control', 'private, no-store');
  }
  // The dashboard is for signed-in users only; signed-in users skip the login form.
  const { pathname } = request.nextUrl;
  if (pathname === '/' && !signedIn) return redirect(request, '/login', response);
  if (pathname === '/login' && signedIn) return redirect(request, '/', response);
  return response;
}

function redirect(request: NextRequest, path: string, from: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = path;
  url.search = '';
  const response = NextResponse.redirect(url);
  // Keep any refreshed or cleared auth cookies from the session check.
  from.cookies.getAll().forEach(cookie => response.cookies.set(cookie));
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

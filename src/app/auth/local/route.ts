import { LOCAL_DEMO_COOKIE, localAllowed } from '@/lib/local-access';

/** Opens the local development workspace without an account. Does nothing outside this computer. */
export async function GET(request: Request) {
  // Relative locations keep the browser on the host it used, so the cookie is sent back.
  if (!localAllowed(request)) return new Response(null, { status: 307, headers: { Location: '/login', 'Cache-Control': 'private, no-store' } });
  return new Response(null, { status: 307, headers: { Location: '/', 'Cache-Control': 'private, no-store', 'Set-Cookie': `${LOCAL_DEMO_COOKIE}=1; Path=/; HttpOnly; SameSite=Lax` } });
}

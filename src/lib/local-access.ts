/** Remembers that someone on this computer chose the local demo on the login page. */
export const LOCAL_DEMO_COOKIE = 'menucast-local';

/** The development workspace: opt-in by environment variable, and only for requests from this computer. */
export function localAllowed(request: Request) {
  const host = new URL(request.url).hostname;
  const forwarded = request.headers.get('x-forwarded-for');
  return process.env.MENUCAST_LOCAL_DEMO === 'true' && ['localhost', '127.0.0.1', '[::1]'].includes(host) && (!forwarded || ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(forwarded));
}

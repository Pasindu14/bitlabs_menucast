import type { NextConfig } from "next";

// Menu cover photos are served from the public Supabase bucket; next/image resizes them for phones.
const supabaseHost = (() => { try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').hostname; } catch { return ''; } })();

const nextConfig: NextConfig = {
  // Only the Docker image needs the self-contained server; Vercel and local builds stay as they are.
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  cacheComponents: true,
  images: { remotePatterns: supabaseHost ? [{ protocol: 'https', hostname: supabaseHost, pathname: '/storage/v1/object/public/menucast-menu/**' }] : [] },
  // Local demo uploads pass through the proxy; cloud uploads go straight to Storage.
  experimental: { proxyClientMaxBodySize: '101mb', agentUpgrade: 'security' },
  partialPrefetching: true,
  skipTrailingSlashRedirect: true,
  async rewrites() { return [{ source: '/player', destination: '/player/index.html' }, { source: '/player/', destination: '/player/index.html' }]; },
  async headers() { return [
    { source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'same-origin' }, { key: 'X-Frame-Options', value: 'DENY' }] },
    { source: '/player/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  ]; },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

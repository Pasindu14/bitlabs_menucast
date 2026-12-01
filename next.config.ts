import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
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

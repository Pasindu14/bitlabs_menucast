/* GENERATED from player-src by tools/build-player.mjs. Do not edit. */
const SHELL = "menucast-shell-v24";
const MEDIA = "menucast-media-v1";
const FILES = ["/player/", "/player/index.html", "/player/player.js", "/player/player.css", "/player/schedule.js", "/player/polyfills.js", "/player/mp4box.js", "/player/manifest.webmanifest", "/player/icon.png", "/player/logo.png"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(FILES)));
});
self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
  if (event.data === "claim") event.waitUntil(self.clients.claim());
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith("menucast-shell-") && key !== SHELL) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET") return;
  if (url.pathname.startsWith("/player/media/")) {
    event.respondWith((async () => {
      const cached = await (await caches.open(MEDIA)).match(url.pathname);
      if (!cached) return new Response("Media not downloaded", { status: 404 });
      const range = event.request.headers.get("range");
      if (!range) return cached;
      const blob = await cached.blob();
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || !match[1] && !match[2]) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${blob.size}` } });
      const start = match[1] ? Number(match[1]) : Math.max(0, blob.size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(Number(match[2]), blob.size - 1) : blob.size - 1;
      if (start > end || start >= blob.size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${blob.size}` } });
      return new Response(blob.slice(start, end + 1), { status: 206, headers: { "Content-Type": cached.headers.get("Content-Type"), "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${blob.size}`, "Content-Length": String(end - start + 1) } });
    })());
    return;
  }
  if (url.pathname.startsWith("/player/")) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const cached = await cache.match(event.request, { ignoreSearch: true });
      return cached || fetch(event.request);
    })());
  }
});

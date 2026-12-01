// Makes "/player" (no slash) open without internet. The player's own worker only covers "/player/".
// It sits at the site root so that it may claim the "/player" scope, and does nothing except this redirect.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('fetch', function (event) {
  var url = new URL(event.request.url);
  if (url.origin === self.location.origin && url.pathname === '/player') event.respondWith(Response.redirect('/player/' + url.search, 302));
});

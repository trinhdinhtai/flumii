// Flumii has no offline mode: study data is never cached. The worker keeps
// one static page, shown when the app is opened (or a page is loaded) with
// no connection, in place of the browser's own error page, and the fonts
// that page is set in.

const OFFLINE_PAGE = "/mat-ket-noi.html";
const OFFLINE_FONTS = [400, 500, 600].flatMap((weight) =>
  ["latin", "vietnamese"].map((subset) => `/fonts/be-vietnam-pro-${weight}-${subset}.woff2`),
);
// Bump the version whenever mat-ket-noi.html or its fonts change, or
// installed apps keep showing the old page.
const CACHE = "flumii-mat-ket-noi-v6";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll([OFFLINE_PAGE, ...OFFLINE_FONTS])));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
      // Starts page loads while the worker boots, so it adds no delay online.
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  // The offline page's fonts come from the cache: they never change within
  // a cache version.
  const url = new URL(event.request.url);
  if (url.origin === self.location.origin && OFFLINE_FONTS.includes(url.pathname)) {
    event.respondWith(
      (async () => (await caches.match(url.pathname)) ?? fetch(event.request))(),
    );
    return;
  }
  // Only page loads; everything else goes to the network untouched.
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    (async () => {
      try {
        return (await event.preloadResponse) ?? (await fetch(event.request));
      } catch {
        return (await caches.match(OFFLINE_PAGE)) ?? Response.error();
      }
    })(),
  );
});

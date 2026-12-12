const CACHE_NAME = "thanal-offline-v1";
const CORE_ASSETS = [
  "/",
  "/app",
  "/manifest.json",
  "/assets/voices/aasha.mp3",
  "/assets/voices/neela.mp3",
  "/assets/voices/kutti.mp3",
  "/assets/voices/thanal.mp3",
  "/assets/bots/aasha-3d.png",
  "/assets/bots/neela-3d.png",
  "/assets/bots/kutti-3d.png",
  "/assets/bots/thanal-3d.png",
  "/assets/thanal-hero-cover.webp",
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(CORE_ASSETS).catch(() => undefined)
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  // Cache-first for local static assets & studio voices
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/assets/") ||
      url.pathname.endsWith(".js") ||
      url.pathname.endsWith(".css") ||
      url.pathname.endsWith(".png") ||
      url.pathname.endsWith(".webp") ||
      url.pathname.endsWith(".mp3"))
  ) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with offline cache fallback for navigation & read-only routines
  if (
    request.mode === "navigate" ||
    (url.origin === self.location.origin &&
      url.pathname.startsWith("/api/trpc/routines.list"))
  ) {
    event.respondWith(
      fetch(request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(request, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(request).then(cached => cached || caches.match("/"))
        )
    );
  }
});

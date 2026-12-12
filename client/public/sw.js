const CACHE_NAME = "thanal-offline-v2";
const CORE_ASSETS = [
  "/",
  "/app",
  "/manifest.json",
  "/assets/voices/aasha.mp3",
  "/assets/voices/neela.mp3",
  "/assets/voices/kutti.mp3",
  "/assets/voices/thanal.mp3",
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
  if (url.origin !== self.location.origin) return;

  // Cache-first ONLY for immutable audio & image assets
  if (
    url.pathname.startsWith("/assets/voices/") ||
    url.pathname.endsWith(".mp3") ||
    url.pathname.endsWith(".webp") ||
    url.pathname.endsWith(".png")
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

  // Network-first with offline cache fallback for HTML, JS, CSS & read-only routines
  if (
    request.mode === "navigate" ||
    url.pathname.startsWith("/api/trpc/routines.list")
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

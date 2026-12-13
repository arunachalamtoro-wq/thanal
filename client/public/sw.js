const CACHE_NAME = "thanal-offline-v3";
const CORE_ASSETS = [
  "/",
  "/app",
  "/manifest.json",
  "/assets/stitch/logo.png",
  "/assets/stitch/aasha.png",
  "/assets/stitch/neela.png",
  "/assets/stitch/kutti.png",
  "/assets/stitch/thanal.png",
  "/assets/voices/aasha.mp3",
  "/assets/voices/neela.mp3",
  "/assets/voices/kutti.mp3",
  "/assets/voices/thanal.mp3",
  "/assets/thanal-hero-meadow.jpg",
  "/assets/thanal-hero-cover.webp",
];

const STATIC_EXT_RE =
  /\.(?:js|css|mjs|mp3|webp|png|jpe?g|svg|woff2?|ico)$/i;

self.addEventListener("install", event => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS).catch(() => undefined))
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys =>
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

  // NEVER cache API, tRPC, OAuth, or platform runtime config responses
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/trpc/")
  ) {
    return;
  }

  // Cache-first for static app shell bundles, voices, icons, and images
  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname === "/manifest.json" ||
    STATIC_EXT_RE.test(url.pathname)
  ) {
    event.respondWith(
      caches.match(request).then(cached => {
        if (cached) return cached;
        return fetch(request).then(res => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(request, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  // Network-first with app-shell fallback for HTML navigation requests
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(res => {
          const contentType = res.headers.get("content-type") || "";
          if (res.ok && contentType.includes("text/html")) {
            const shellKey = url.pathname.startsWith("/app") ? "/app" : "/";
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(shellKey, copy));
          }
          return res;
        })
        .catch(() =>
          caches
            .match(url.pathname.startsWith("/app") ? "/app" : "/")
            .then(cached => cached || caches.match("/"))
        )
    );
  }
});

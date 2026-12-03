/* Only these public files may enter Cache Storage. No financial HTML, RSC,
   API, PDF, receipt, Supabase response, or write is ever persisted or replayed. */
const CACHE = "steuerfux-public-v1";
const PUBLIC_FILES = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png"];
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then(async (cache) => {
    for (const path of PUBLIC_FILES) {
      const response = await fetch(new Request(path, { credentials: "omit", cache: "reload" }));
      if (!response.ok || response.redirected) throw new Error("Öffentliche App-Dateien sind nicht verfügbar.");
      await cache.put(path, response);
    }
  }));
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("steuerfux-public-") && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "ACTIVATE_UPDATE") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    // Successful responses (including login redirects) are returned unchanged.
    // A failed navigation can only fall back to generic public information.
    event.respondWith(fetch(request).catch(async () => (await caches.open(CACHE)).match("/offline.html")));
    return;
  }
  if (PUBLIC_FILES.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(CACHE).then(async (cache) => (await cache.match(url.pathname)) || fetch(request)));
  }
});

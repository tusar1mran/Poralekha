/* Poralekha service worker
 *
 * - Static build assets (/_next/static, icons): cache-first.
 * - Page navigations: network-first, falling back to the cached copy (or /offline.html).
 * - The page asks us to precache every lecture / bank page so they can be read offline.
 * - /api/* and non-GET requests are never touched: progress is saved by the app itself
 *   (localStorage for guests, Firestore offline queue for signed-in users).
 *
 * Bump VERSION to drop all old caches on the next activation.
 */
const VERSION = "v1";
const STATIC_CACHE = `poralekha-static-${VERSION}`;
const PAGE_CACHE = `poralekha-pages-${VERSION}`;
const OFFLINE_URL = "/offline.html";
const NAVIGATION_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        cache.addAll([OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png", "/manifest.webmanifest"])
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("poralekha-") && key !== STATIC_CACHE && key !== PAGE_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest"
  );
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") {
    cache.put(request, response.clone());
  }
  return response;
}

async function offlineFallback() {
  const cache = await caches.open(STATIC_CACHE);
  const page = await cache.match(OFFLINE_URL);
  return (
    page ||
    new Response("অফলাইন", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } })
  );
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  const key = request.url;
  const cached = await cache.match(key, { ignoreVary: true });

  const network = fetch(request).then((response) => {
    if (response.ok && response.type === "basic") {
      cache.put(key, response.clone());
    }
    return response;
  });

  if (!cached) {
    try {
      return await network;
    } catch {
      return offlineFallback();
    }
  }

  // A cached copy exists: use it if the network fails or is slow, but keep the fetch
  // running so the cache is refreshed for next time.
  network.catch(() => undefined);
  const timeout = new Promise((resolve) => setTimeout(() => resolve(cached), NAVIGATION_TIMEOUT_MS));
  return Promise.race([network.catch(() => cached), timeout]);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request).catch(() => Response.error()));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstPage(request));
  }
});

// ---- Offline precache -------------------------------------------------------------------

const ASSET_PATTERN = /(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\\\s<>)]+?\.(?:js|css|woff2)/g;

function broadcast(message) {
  return self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
    clients.forEach((client) => client.postMessage(message));
  });
}

async function precacheAsset(assetUrl, staticCache) {
  if (await staticCache.match(assetUrl)) return;
  try {
    const response = await fetch(assetUrl);
    if (response.ok) await staticCache.put(assetUrl, response);
  } catch {
    // ignore; it will be cached the first time the page is opened online
  }
}

async function precachePage(path, pageCache, staticCache) {
  const absolute = new URL(path, self.location.origin).href;
  const response = await fetch(absolute, { credentials: "same-origin" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = await response.clone().text();
  await pageCache.put(absolute, response);

  const assets = new Set();
  for (const match of html.matchAll(ASSET_PATTERN)) {
    const path = match[0].startsWith("/_next/") ? match[0] : `/_next/${match[0]}`;
    assets.add(path);
  }
  for (const asset of assets) {
    await precacheAsset(asset, staticCache);
  }
}

async function runPrecache(urls) {
  const [pageCache, staticCache] = await Promise.all([caches.open(PAGE_CACHE), caches.open(STATIC_CACHE)]);
  const queue = [...urls];
  const total = queue.length;
  let done = 0;
  let failed = 0;

  async function worker() {
    while (queue.length > 0) {
      const path = queue.shift();
      try {
        await precachePage(path, pageCache, staticCache);
      } catch {
        failed += 1;
      }
      done += 1;
      await broadcast({ type: "PRECACHE_PROGRESS", done, total });
    }
  }

  await Promise.all([worker(), worker(), worker()]);
  await broadcast({ type: "PRECACHE_DONE", total, failed });
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || typeof data !== "object") return;

  if (data.type === "PRECACHE" && Array.isArray(data.urls)) {
    event.waitUntil(
      runPrecache(data.urls.filter((u) => typeof u === "string" && u.startsWith("/"))).catch(() =>
        broadcast({ type: "PRECACHE_DONE", total: data.urls.length, failed: data.urls.length })
      )
    );
  }
});

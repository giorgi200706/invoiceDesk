/* Invoice Desk service worker: makes the app installable and usable offline.
 * All user data is in localStorage, so offline only needs the page files.
 * - Pages (HTML): network first, cached copy when offline (fallback: the app page).
 * - Hashed build files (/_next/static/*): cache first, they never change.
 * - Other files on this site: cached copy at once, refreshed in the background.
 * The version comes from the build: PwaRegister loads "sw.js?v=<build id>", so a new build means a new
 * cache and activate deletes the old ones (hashed files no longer pile up). */
const VERSION = new URL(self.location.href).searchParams.get("v") || "0";
const CACHE = "invoice-desk-" + VERSION;
const SCOPE = new URL(self.registration.scope).pathname; // "/invoiceDesk/" or "/"
const CORE = [SCOPE, SCOPE + "app/", SCOPE + "words/", SCOPE + "signin/", SCOPE + "profile/", SCOPE + "ka/", SCOPE + "ru/", SCOPE + "manifest.webmanifest", SCOPE + "icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {})))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("invoice-desk-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page sends the files it already loaded, so the first visit is enough to work offline.
self.addEventListener("message", (event) => {
  const urls = event.data && event.data.type === "cache-urls" ? event.data.urls : null;
  if (!Array.isArray(urls)) return;
  event.waitUntil(
    caches.open(CACHE).then((c) =>
      Promise.all(
        urls
          .filter((u) => typeof u === "string" && new URL(u, self.location.href).origin === self.location.origin)
          .map((u) => c.match(u).then((hit) => hit || c.add(u).catch(() => {}))),
      ),
    ),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || (await cache.match(SCOPE + "app/")) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  const fresh = fetch(request)
    .then((res) => {
      if (res.ok) cache.put(request, res.clone());
      return res;
    })
    .catch(() => hit || Response.error());
  return hit || fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return;
  if (request.mode === "navigate") return event.respondWith(networkFirst(request));
  if (url.pathname.includes("/_next/static/")) return event.respondWith(cacheFirst(request));
  event.respondWith(staleWhileRevalidate(request));
});

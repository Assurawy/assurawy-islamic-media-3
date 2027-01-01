// Assurawy Islamic Media — service worker
//
// Deliberately conservative caching, appropriate for an app with
// authentication, payments, and per-student data:
//   - Static build assets (/_next/static/*, /icons/*, fonts) — cache-first,
//     since these are content-hashed and safe to cache aggressively.
//   - Navigations (HTML pages) — network-first, but successful responses
//     are also saved to PAGES_CACHE. Offline, a page the student already
//     visited (e.g. a lesson they opened while online) reopens from that
//     cache instead of just showing the generic offline message — the same
//     "already-loaded content stays available offline" behavior WhatsApp
//     gives you for messages you've already opened.
//   - Lesson media (video/audio/PDF/images) — cache-first with background
//     refresh, INCLUDING cross-origin files on Cloudflare R2. This is what
//     actually makes a lesson usable offline once opened: without this,
//     the HTML shell would load from cache but the video/PDF itself would
//     still need the network. Opaque (cross-origin) responses can't be
//     inspected, but they still cache and replay for playback/viewing.
//   - EVERYTHING under /api/ — always network, NEVER cached. This is
//     non-negotiable: caching auth, payment, or enrollment responses could
//     serve stale session state or double-submit a payment.

const STATIC_CACHE = "assurawy-static-v2";
const PAGES_CACHE = "assurawy-pages-v2";
const MEDIA_CACHE = "assurawy-media-v2";
const OFFLINE_URL = "/offline.html";

const PRECACHE_URLS = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
];

// Matches lesson video/audio/PDF/image files, whether served from our own
// /uploads route or from a Cloudflare R2 public URL (a different origin).
const MEDIA_PATTERN = /\.(mp4|webm|mp3|wav|m4a|ogg|aac|pdf|png|jpe?g|webp|svg)(\?.*)?$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  const keep = [STATIC_CACHE, PAGES_CACHE, MEDIA_CACHE];
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Clear user-specific offline content when an account logs out or changes.
  // Static build assets remain cached because they contain no account data.
  if (request.method === "POST" && url.origin === self.location.origin) {
    if (url.pathname === "/api/auth/logout" || url.pathname === "/api/auth/login") {
      event.waitUntil(Promise.all([caches.delete(PAGES_CACHE), caches.delete(MEDIA_CACHE)]));
    }
  }

  // Never intercept API calls — always hit the network directly.
  if (url.pathname.startsWith("/api/")) return;

  if (request.method !== "GET") return;

  // Lesson media: cache-first, works cross-origin (e.g. R2), so a video or
  // PDF a student already opened keeps working with no connection.
  if (MEDIA_PATTERN.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request, { mode: url.origin === self.location.origin ? "same-origin" : "no-cors" })
          .then((res) => {
            const clone = res.clone();
            caches.open(MEDIA_CACHE).then((cache) => cache.put(request, clone));
            return res;
          })
          .catch(() => cached); // offline and never cached — nothing we can do for this one
      })
    );
    return;
  }

  // Only same-origin beyond this point (static assets + page navigations).
  if (url.origin !== self.location.origin) return;

  // Next.js build assets and our icon set: cache-first (immutable, hashed URLs).
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            const clone = res.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
            return res;
          })
      )
    );
    return;
  }

  // Page navigations: network-first, saving successes for offline reuse,
  // falling back to the cached copy of THIS page, then the generic offline
  // page only if we've truly never seen this URL before.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(PAGES_CACHE).then((cache) => cache.put(request, clone));
          return res;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match(OFFLINE_URL)))
    );
    return;
  }
});

// --- Web Push -------------------------------------------------------------
// Payload is the JSON string built by lib/push.ts: { title, body, link, icon, tag }.
// Any push that arrives with no readable payload (or while the page can't
// parse it) still shows a generic notification — a push event MUST result in
// a notification being shown, or the browser can penalize/unsubscribe the
// service worker for "silent" pushes.
self.addEventListener("push", (event) => {
  let data = { title: "Assurawy Islamic Media", body: "You have a new update." };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    // Non-JSON payload — fall back to the default text above.
  }

  const options = {
    body: data.body,
    icon: data.icon || "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: data.tag,
    data: { link: data.link || "/dashboard" },
  };

  event.waitUntil(self.registration.showNotification(data.title, options));
});

// Clicking a notification focuses an existing tab on that URL if one is
// open, otherwise opens a new one — avoids piling up duplicate tabs for a
// student who already has the app open when a reminder lands.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.link || "/dashboard";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(targetUrl) && "focus" in client) return client.focus();
      }
      if (clients.length > 0 && "focus" in clients[0]) {
        clients[0].focus();
        return clients[0].navigate ? clients[0].navigate(targetUrl) : undefined;
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});

// The push service can invalidate a subscription and ask the browser to
// resubscribe (key rotation, expiry). Without this handler that silently
// drops the student off push until they revisit a page that resubscribes
// them manually.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    self.registration.pushManager
      .subscribe({ userVisibleOnly: true, applicationServerKey: event.oldSubscription?.options?.applicationServerKey })
      .then((newSub) =>
        fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(newSub.toJSON()),
        })
      )
      .catch(() => {
        // Best-effort — if this fails, the student will get re-subscribed
        // next time PushNotificationManager runs on a page load.
      })
  );
});

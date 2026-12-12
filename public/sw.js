const CACHE_NAME = "smart-poultry-ai-v16";
const RECENT_PUSH_TAGS = new Map();
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icons/icon.svg",
  "/icons/icon-180.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => Promise.all(
        cacheNames
          .filter((cacheName) => cacheName.startsWith("smart-poultry-ai-") && cacheName !== CACHE_NAME)
          .map((cacheName) => caches.delete(cacheName))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("/", copy));
          }
          return response;
        })
        .catch(async () => (await caches.match("/")) || Response.error())
    );
    return;
  }

  if (["script", "style", "image", "font", "manifest"].includes(request.destination)) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        });
      })
    );
  }
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: "Thông báo mới",
      body: event.data ? event.data.text() : "Bạn có thông báo mới."
    };
  }

  const title = payload.title || "Thông báo mới";
  const tag = payload.tag || "chickencare";
  const now = Date.now();
  const previousPushAt = RECENT_PUSH_TAGS.get(tag);
  if (previousPushAt && now - previousPushAt < 30000) {
    return;
  }
  RECENT_PUSH_TAGS.set(tag, now);

  for (const [recentTag, pushedAt] of RECENT_PUSH_TAGS) {
    if (now - pushedAt >= 30000) {
      RECENT_PUSH_TAGS.delete(recentTag);
    }
  }

  const options = {
    body: payload.body || "Bạn có thông báo mới.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag,
    renotify: true,
    data: {
      url: payload.url || "/?page=notifications"
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(
    event.notification.data?.url || "/?page=notifications",
    self.location.origin
  ).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        const client = clients.find((item) =>
          new URL(item.url).origin === self.location.origin
        );
        if (client) {
          return client.navigate(targetUrl).then((navigatedClient) =>
            (navigatedClient || client).focus()
          );
        }
        return self.clients.openWindow(targetUrl);
      })
  );
});

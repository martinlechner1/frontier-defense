// Stores one complete version of the game and serves only that one, so that code and data always fit
// together. A new version takes over at once. An open page keeps running, as it has loaded everything it
// needs, and update.ts reloads it when no battle is lost. The build fills in both constants.

const VERSION = "VERSION";
const FILES = ["FILES"];
const PREFIX = "frontier-defense-";
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (event) => {
  // Past the browser's own cache, which could still hold files of the last version.
  const requests = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const isOld = (name) => name.startsWith(PREFIX) && name !== CACHE;
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter(isOld).map((name) => caches.delete(name)))
    ),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(event.request, { ignoreSearch: true }))
      .then((stored) => stored ?? fetch(event.request)),
  );
});

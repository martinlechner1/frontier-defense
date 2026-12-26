// Stores complete versions of the game and serves only one of them, so that code and data always fit
// together. A new version is stored in the background and waits there, also when the game is closed and
// opened again, until the page asks for it: update.ts knows when no run is lost. Older pages have to
// understand the messages, so they must not change. The build fills in both constants.

const VERSION = "VERSION";
const FILES = ["FILES"];
const PREFIX = "frontier-defense-";
const CACHE = PREFIX + VERSION;
/** Remembers the name of the version that is served. */
const CHOICE = PREFIX + "in-use";
/**
 * Versions in which players cannot get to the update button. They do not wait until the run is over. Builds differ
 * between computers, so the names have to come from the published files.
 */
const BROKEN = ["1b499b75bad8"].map((version) => PREFIX + version);

async function inUse() {
  const choice = await (await caches.open(CHOICE)).match("name");
  const name = await choice?.text();
  // Nothing is remembered on the first visit. Pages from before that reload by themselves.
  return name && await caches.has(name) ? name : CACHE;
}

/** Serves this version from now on, and keeps only what is still needed. */
async function use(chosen) {
  await (await caches.open(CHOICE)).put("name", new Response(chosen));
  const isOld = (name) => name.startsWith(PREFIX) && ![chosen, CACHE, CHOICE].includes(name);
  await Promise.all((await caches.keys()).filter(isOld).map((name) => caches.delete(name)));
}

async function answer({ data, source }) {
  if (data === "is there an update?" && await inUse() !== CACHE) source.postMessage("update ready");
  if (data === "update") {
    await use(CACHE);
    source.postMessage("updated");
  }
}

self.addEventListener("install", (event) => {
  // Past the browser's own cache, which could still hold files of the last version.
  const requests = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(requests)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(inUse().then((name) => use(BROKEN.includes(name) ? CACHE : name)));
});

self.addEventListener("message", (event) => event.waitUntil(answer(event)));

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    inUse()
      .then((name) => caches.open(name))
      .then((cache) => cache.match(event.request, { ignoreSearch: true }))
      .then((stored) => stored ?? fetch(event.request)),
  );
});

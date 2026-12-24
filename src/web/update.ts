/** Brings new versions of the game to an open page. See static/sw.js, which stores them. */

export interface Updates {
  /** Reloads the page if a new version is waiting for it. Returns whether it does. */
  apply(): boolean;
}

/** Applies a new version at once if the page is free, and otherwise leaves it to apply(). */
export function watchForUpdates(isFree: () => boolean): Updates {
  let isReady = false;
  const updates: Updates = {
    apply() {
      if (isReady) location.reload();
      return isReady;
    },
  };
  // Missing on pages without https, such as the development server on a phone.
  const workers = navigator.serviceWorker;
  // Without a stored version, this is the first visit, and the page is up to date.
  if (!workers?.controller) return updates;
  workers.addEventListener("controllerchange", () => {
    isReady = true;
    if (isFree()) updates.apply();
  });
  // Browsers only look for a new version when a page is loaded. On phones, that can take days.
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden) return;
    const registration = await workers.getRegistration();
    // Without a connection, the stored version is good enough.
    await registration?.update().catch(() => {});
  });
  return updates;
}

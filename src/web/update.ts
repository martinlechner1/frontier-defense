/** Brings new versions of the game to an open page. See static/sw.js, which stores them. */

export interface Updates {
  /** Changes to a new version and reloads the page, if one is waiting. */
  apply(): void;
}

interface Page {
  /** Whether nothing is under way that an update could disturb. */
  isFree(): boolean;
  /** Is called when a new version waits and the page is not free. */
  offer(): void;
}

/** Applies a new version at once if the page is free, and otherwise leaves it to apply(). */
export function watchForUpdates({ isFree, offer }: Page): Updates {
  let isReady = false;
  // Missing on pages without https, such as the development server on a phone.
  const workers = navigator.serviceWorker;
  const updates: Updates = {
    // The page reloads when the answer is there.
    apply: () => isReady && workers.controller?.postMessage("update"),
  };
  // Without a stored version, this is the first visit, and the page is up to date.
  if (!workers?.controller) return updates;
  const ask = () => workers.controller?.postMessage("is there an update?");
  workers.addEventListener("message", ({ data }) => {
    if (data === "updated") location.reload();
    if (data !== "update ready") return;
    isReady = true;
    if (isFree()) updates.apply();
    else offer();
  });
  workers.addEventListener("controllerchange", ask);
  // It may have been waiting since the last visit.
  ask();
  // Browsers only look for a new version when a page is loaded. On phones, that can take days.
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden) return;
    const registration = await workers.getRegistration();
    // Without a connection, the stored version is good enough.
    await registration?.update().catch(() => {});
  });
  return updates;
}

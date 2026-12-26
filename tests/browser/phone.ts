/** Plays the finished game in real browsers that behave like phones. */

import { assert } from "@std/assert";
import { serveDir } from "@std/http/file-server";
import { type Browser, chromium, type Page, webkit } from "playwright";
import { shippedContent } from "../content/play.ts";

/** Chrome on Android, and the engine that all browsers on iPhones use. */
export const ENGINES = { chromium, webkit };

export interface Phone {
  name: string;
  /** The page without the bars of the browser. */
  page: [number, number];
  /** What the browser says about the screen. On iPhones, this stays the same when the phone is turned. */
  screen: [number, number];
  ratio: number;
}

/** Serves a folder with the finished game, or builds it first. Returns the address. */
export async function serveGame(built = Deno.args[0]) {
  const folder = built ?? await Deno.makeTempDir();
  if (!built) {
    const { success } = await new Deno.Command("deno", {
      args: ["run", "--allow-all", "--quiet", "scripts/build.ts", folder],
      stderr: "inherit",
    }).output();
    assert(success, "The build failed.");
  }
  // Fails here if there is no game, instead of later in every test.
  await Deno.stat(`${folder}/index.html`);
  const options = { port: 0, hostname: "127.0.0.1", onListen() {} };
  const server = Deno.serve(
    options,
    (request) => serveDir(request, { fsRoot: folder, quiet: true }),
  );
  return {
    url: `http://127.0.0.1:${server.addr.port}/`,
    async stop() {
      await server.shutdown();
      if (!built) await Deno.remove(folder, { recursive: true });
    },
  };
}

export async function openGame(browser: Browser, url: string, phone: Phone, start = "Skip") {
  const [width, height] = phone.page;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: phone.ratio,
    isMobile: true,
    hasTouch: true,
  });
  // The same run every time, on a screen that does not turn with the page.
  await context.addInitScript(([width, height]) => {
    Math.random = () => 0.37;
    Object.defineProperty(screen, "width", { get: () => width });
    Object.defineProperty(screen, "height", { get: () => height });
  }, phone.screen);
  context.setDefaultTimeout(10_000);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(url);
  await page.getByRole("button", { name: start }).tap();
  return { page, errors, close: () => context.close() };
}

/** Rides to the first stop. Returns the map of the battle. */
export async function startBattle(page: Page) {
  await page.locator(".stop.open").first().tap();
  const place = await page.locator("#stop-place").textContent();
  await page.getByRole("button", { name: "Ride here" }).tap();
  await page.locator("#game").waitFor();
  return shippedContent().maps.find(({ name }) => place!.includes(name))!;
}

/** What the current hint says, and a tap on what it points at. */
export async function readHint(page: Page) {
  await page.locator("#hint").waitFor();
  const text = await page.locator("#hint-text").innerText();
  const next = page.locator("#hint-next");
  const isFirst = await next.isVisible();
  const [bubble, ring] = await Promise.all(
    ["#hint", "#hint-ring"].map((part) =>
      page.locator(part).evaluate((element) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return { left, top, width, height };
      })
    ),
  );
  return {
    text,
    bubble: bubble!,
    target: isFirst ? undefined : ring!,
    async obey() {
      if (isFirst) await next.tap();
      else await page.touchscreen.tap(ring!.left + ring!.width / 2, ring!.top + ring!.height / 2);
      // The next frame shows what comes after it.
      await page.waitForFunction(
        (text) =>
          document.querySelector<HTMLElement>("#hint")!.hidden ||
          document.querySelector("#hint-text")!.textContent !== text,
        text,
      );
    },
  };
}

/** Goes on with a run right before the hideout, whose gunslingers nobody can beat, and wins it in a few seconds. */
export async function winRun(page: Page) {
  await page.evaluate(() => {
    const key = "frontier-defense-run";
    const run = JSON.parse(localStorage.getItem(key)!);
    let stop = run.stops[0];
    const path = [];
    while (stop.next.length > 0) {
      path.push(stop.id);
      stop = run.stops[stop.next[0]];
    }
    const buffs = [["calibre", 16], ["sights", 9], ["hands", 8]].flatMap(([buff, count]) =>
      Array.from({ length: Number(count) }, () => ({ tower: "gunslinger", buff }))
    );
    const tally = { battles: 9, clean: 7, stolen: 140, stopped: 1834, earned: 23410 };
    const damage = { gunslinger: 20_000, "shotgun-pete": 90_000 };
    Object.assign(run, { path, buffs, phase: "travelling", vault: 860 });
    localStorage.setItem(key, JSON.stringify({ ...run, tally: { ...tally, damage } }));
  });
  // Every frame counts as a quarter of a second, the most that the game makes up for.
  await page.addInitScript(() => {
    const request = requestAnimationFrame;
    let time = 0;
    globalThis.requestAnimationFrame = (draw) =>
      request((now) => {
        const isBattle = document.querySelector<HTMLElement>("#game")?.hidden === false;
        draw(isBattle ? time += 250 : now);
      });
  });
  await page.reload();
  const map = await startBattle(page);
  for (const spot of map.spots.slice(0, 3)) {
    await tapSpot(page, map, spot);
    await page.locator("#options").getByRole("button", { name: "Gunslinger" }).tap();
    await page.locator("#confirm").tap();
    // Until then, it may cover the next spot.
    await page.locator("#choices").waitFor({ state: "hidden" });
  }
  const wave = page.getByRole("button", { name: "Start wave" });
  const end = page.locator("#dialog");
  while (!await end.isVisible()) {
    if (await wave.isVisible()) await wave.tap({ timeout: 1000 }).catch(() => {});
    await page.waitForTimeout(20);
  }
}

/** Taps a building spot of the map. On an upright map, the trail runs from top to bottom. */
export async function tapSpot(
  page: Page,
  map: { width: number; height: number },
  { x, y }: { x: number; y: number },
) {
  const box = (await page.locator("#map").boundingBox())!;
  const isUpright = box.height > box.width;
  const scale = box.width / (isUpright ? map.height : map.width);
  const [right, down] = isUpright ? [y, x] : [x, y];
  await page.touchscreen.tap(box.x + right * scale, box.y + down * scale);
}

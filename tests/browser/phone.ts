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

export async function openGame(browser: Browser, url: string, phone: Phone) {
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
  await page.getByRole("button", { name: "Skip" }).tap();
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

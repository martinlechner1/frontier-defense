import { assert, assertEquals } from "@std/assert";
import type { Browser, Page } from "playwright";
import { overlap } from "../../src/web/bubble.ts";
import {
  ENGINES,
  openGame,
  type Phone,
  readHint,
  serveGame,
  startBattle,
  tapSpot,
  winRun,
} from "./phone.ts";

const S21: Phone = { name: "Galaxy S21", page: [360, 664], screen: [360, 800], ratio: 3 };
const PHONES: Phone[] = [
  S21,
  { ...S21, name: "Galaxy S21 without a bar", page: [360, 700] },
  { ...S21, name: "Galaxy S21 in landscape", page: [740, 304] },
  { ...S21, name: "Galaxy S21 with the desktop site", page: [980, 1808] },
  { ...S21, name: "Galaxy S21 with the desktop site in landscape", page: [980, 420] },
  { name: "Pixel", page: [412, 760], screen: [412, 915], ratio: 2.625 },
  { name: "iPhone SE", page: [375, 553], screen: [375, 667], ratio: 2 },
  { name: "iPhone 15", page: [393, 659], screen: [393, 852], ratio: 3 },
  { name: "iPhone 15 in landscape", page: [734, 343], screen: [393, 852], ratio: 3 },
];

const HINTS = [
  "Outlaws ride along here to your bank. Stop them.",
  "Tap here to build a tower.",
  "Take the Gunslinger.",
  "Now build it.",
  "One is not enough. Build another one.",
  "Now build it.",
  "Ready? Let them come.",
  "Your towers shoot by themselves.",
  "Every outlaw you stop pays. You can also build now.",
  "Tap a tower to make it stronger.",
  "Choose Level 2.",
  "Now train it.",
];

/** Watches an element for a second. */
const watch = (page: Page, selector: string) =>
  page.evaluate(async (selector) => {
    const element = document.querySelector(selector)!;
    const tops: number[] = [];
    const end = performance.now() + 1000;
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      tops.push(element.getBoundingClientRect().top);
    }
    return {
      moved: Math.max(...tops) - Math.min(...tops),
      isInside: element.getBoundingClientRect().bottom <= innerHeight + 1,
    };
  }, selector);

/** The height of a button as the player sees it, however the browser shrinks the page. */
const heightOf = (page: Page, selector: string) =>
  page.evaluate((selector) => {
    const { height } = document.querySelector(selector)!.getBoundingClientRect();
    const sides = [screen.width, screen.height];
    const width = innerWidth > innerHeight ? Math.max(...sides) : Math.min(...sides);
    return height / Math.max(1, innerWidth / width);
  }, selector);

/** The share of the map that has been drawn. */
const drawnShare = (page: Page) =>
  page.evaluate(() => {
    const map = document.querySelector<HTMLCanvasElement>("#map")!;
    const { data } = map.getContext("2d")!.getImageData(0, 0, map.width, map.height);
    let [all, drawn] = [0, 0];
    for (let i = 3; i < data.length; i += 4 * 97) {
      all++;
      if (data[i]! > 0) drawn++;
    }
    return drawn / all;
  });

async function checkScreen(page: Page, bar: string, button: string) {
  assertEquals(await watch(page, bar), { moved: 0, isInside: true });
  const height = await heightOf(page, button);
  assert(height > 40 && height < 75, `The button is ${height} high.`);
}
const checkOverworld = (page: Page) => checkScreen(page, "#journey", "#ride");
async function checkBattle(page: Page) {
  await checkScreen(page, "#side", "#start-wave");
  const share = await drawnShare(page);
  // The map may end in the middle of the last row of pixels.
  assert(share > 0.99, `Only ${share} of the map is drawn.`);
}

/** The buttons for a tower, as soon as its panel is there. */
async function labels(page: Page, title: string) {
  await page.locator("#panel-title", { hasText: title }).waitFor();
  return page.locator("#options button").allInnerTexts();
}

const game = await serveGame();
Deno.test.afterAll(game.stop);

for (const [engine, type] of Object.entries(ENGINES)) {
  let browser: Browser;
  const test = (
    name: string,
    phone: Phone,
    play: (page: Page) => Promise<void>,
    start?: string,
  ) =>
    Deno.test({
      name: `${engine}: ${name}`,
      // The browser stays open between the tests.
      sanitizeOps: false,
      sanitizeResources: false,
      async fn() {
        browser ??= await type.launch();
        const { page, errors, close } = await openGame(browser, game.url, phone, start);
        await play(page);
        assertEquals(errors, []);
        await close();
      },
    });
  Deno.test.afterAll(() => browser?.close());

  for (const phone of PHONES) {
    test(`everything stays in place, ${phone.name}`, phone, async (page) => {
      await checkOverworld(page);
      await startBattle(page);
      await checkBattle(page);
    });
  }

  test("turning the phone changes no sizes", S21, async (page) => {
    const [upright, turned] = [{ width: 360, height: 664 }, { width: 740, height: 304 }];
    for (const size of [turned, upright, turned]) {
      await page.setViewportSize(size);
      await checkOverworld(page);
    }
    await startBattle(page);
    for (const size of [upright, turned]) {
      await page.setViewportSize(size);
      await checkBattle(page);
    }
  });

  test("every tower shows its own prices (FR-009 of 007)", S21, async (page) => {
    const map = await startBattle(page);
    const [one, other] = [map.spots[0]!, map.spots[1]!];
    for (const [spot, name] of [[one, "Gunslinger"], [other, "Dynamite thrower"]] as const) {
      await tapSpot(page, map, spot);
      await page.locator("#options").getByRole("button", { name }).tap();
      await page.locator("#confirm").tap();
      await page.locator("#choices").waitFor({ state: "hidden" });
    }
    await tapSpot(page, map, one);
    assertEquals(await labels(page, "Gunslinger"), ["Level 2\n$30", "Sell\n+$35"]);
    // Without closing the panel, as the buttons have the same names.
    await tapSpot(page, map, other);
    assertEquals(await labels(page, "Dynamite thrower"), ["Level 2\n$70", "Sell\n+$84"]);
  });

  test(
    "several upgrades in a row need no new tap on the tower (FR-008 of 007)",
    S21,
    async (page) => {
      const map = await startBattle(page);
      await tapSpot(page, map, map.spots[0]!);
      await page.locator("#options").getByRole("button", { name: "Gunslinger" }).tap();
      await page.locator("#confirm").tap();
      await tapSpot(page, map, map.spots[0]!);
      for (const level of ["Level 2", "Level 3"]) {
        await page.locator("#options").getByRole("button", { name: level }).tap();
        await page.locator("#confirm").tap();
        await page.getByRole("button", { name: level }).waitFor({ state: "detached" });
      }
      assertEquals(await labels(page, "Gunslinger"), ["Sell\n+$87"]);
    },
  );

  for (
    const phone of [
      S21,
      ...PHONES.filter(({ name }) => /landscape|SE|with the desktop site$/.test(name)),
      { name: "PC", page: [1280, 720], screen: [1280, 720], ratio: 1 } satisfies Phone,
    ]
  ) {
    test(
      `the practice shows every step and covers nothing, ${phone.name} (011)`,
      phone,
      async (page) => {
        const run = () => page.evaluate(() => localStorage.getItem("frontier-defense-run"));
        const before = await run();
        const [width, height] = phone.page;
        for (const expected of HINTS) {
          await page.locator("#hint-text", { hasText: expected }).waitFor({ timeout: 60_000 });
          const { bubble, target, obey } = await readHint(page);
          const { left, top } = bubble;
          const isInside = left >= 0 && top >= 0 && left + bubble.width <= width + 1 &&
            top + bubble.height <= height + 1;
          assert(isInside, `"${expected}" is not completely visible: ${JSON.stringify(bubble)}`);
          if (target) assertEquals(overlap(bubble, target), 0, expected);
          if (await page.locator("#start-wave").isVisible()) await obey();
          // Four times as fast.
          else if (expected.startsWith("Your towers")) {
            for (const _ of [1, 2]) await page.locator("#speed").tap();
          }
        }
        await page.getByText("You are ready").waitFor();
        assertEquals(await page.locator("#vault").innerText(), "$1,000");
        await page.getByRole("button", { name: "Start your run" }).tap();
        await page.getByText("15 stops to go").waitFor();
        assertEquals(await run(), before);
        // The battles of the run are without hints (FR-007).
        await startBattle(page);
        await page.waitForTimeout(300);
        assertEquals(await page.locator("#hint").isVisible(), false);
      },
      "Show me how",
    );
  }

  test("the practice can be left at once and played again (011)", S21, async (page) => {
    const leave = page.getByRole("button", { name: "Skip practice" });
    await leave.tap();
    await page.getByText("15 stops to go").waitFor();
    await page.reload();
    // Nobody is welcomed twice.
    await page.getByRole("button", { name: "How to play" }).tap();
    await page.getByRole("button", { name: "Practice battle" }).tap();
    assertEquals((await readHint(page)).text, HINTS[0]);
    await leave.tap();
    await page.getByText("15 stops to go").waitFor();
  }, "Show me how");

  test(
    "a won run ends with a party that lasts, and then its numbers (FR-031 of 008)",
    S21,
    async (page) => {
      await winRun(page);
      const [party, dialog] = [page.locator("#celebration"), page.locator("#dialog")];
      const [goOn, newRun] = ["Continue", "New run"].map((name) =>
        page.getByRole("button", { name })
      );
      await page.getByText("The frontier is safe!").waitFor();
      assertEquals(await dialog.getByText("Outlaws stopped").count(), 0);
      // Later than any of the effects at the beginning.
      await page.waitForTimeout(4000);
      const picture = () => party.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
      /** Fails if nothing moves for ten seconds. Slow computers need more than one for a frame. */
      const checkFireworks = async () => {
        const before = await picture();
        const end = Date.now() + 10_000;
        while (await picture() === before) {
          assert(Date.now() < end, "The fireworks stand still.");
          await page.waitForTimeout(200);
        }
      };
      await checkFireworks();
      await goOn!.tap();
      await dialog.getByText("Outlaws stopped").waitFor();
      await checkFireworks();
      await newRun!.tap();
      await page.getByText("15 stops to go").waitFor();
      assertEquals(await party.isVisible(), false);
    },
  );
}

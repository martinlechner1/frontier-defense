import { assertEquals } from "@std/assert";
import { firstWaveOf, previewWave } from "../../src/sim/preview.ts";
import { contentFrom, rawFiles, withOutlaw } from "./fixtures.ts";

function content() {
  const files = rawFiles();
  withOutlaw({})(files);
  files.waves[1] = [
    { bandit: "bandit", count: 2, interval: 1, delay: 0 },
    { bandit: "outlaw", count: 1, interval: 1, delay: 0 },
    { bandit: "bandit", count: 3, interval: 1, delay: 5 },
  ];
  return contentFrom(files);
}

Deno.test("the preview adds up the groups of each type", () => {
  assertEquals(
    previewWave(content(), 2).map(({ type, count }) => [type.id, count]),
    [["bandit", 5], ["outlaw", 1]],
  );
});

Deno.test("there is no preview after the last wave", () => {
  assertEquals(previewWave(content(), 3), []);
});

Deno.test("each type has a wave in which it first appears", () => {
  assertEquals([firstWaveOf(content(), "outlaw"), firstWaveOf(content(), "bandit")], [1, 2]);
});

import { assert, assertEquals } from "@std/assert";
import { STEPS_PER_SECOND } from "../../src/sim/round.ts";
import { bestSpots, play, shippedContent } from "./play.ts";

function gunslingers(count: number) {
  const { range } = shippedContent().towers.find((t) => t.id === "gunslinger")!;
  return bestSpots(range).slice(0, count).map((spot) => ({ spot, tower: "gunslinger" }));
}

Deno.test("SC-002: a round in which nothing is built is lost before wave 10", () => {
  const round = play([]);
  assertEquals(round.phase, "lost");
  assert(round.wave < 10, `lost in wave ${round.wave}`);
});

Deno.test("a few gunslingers are not enough", () => {
  assertEquals(play(gunslingers(5)).phase, "lost");
});

// Only until the other towers exist. US2 replaces this with SC-003 and SC-004.
Deno.test("gunslingers on all spots can win for now", () => {
  assertEquals(play(gunslingers(99)).phase, "won");
});

Deno.test("SC-001: the waves of a won round take 8 to 12 minutes, without building time", () => {
  const minutes = play(gunslingers(99)).step / STEPS_PER_SECOND / 60;
  assert(minutes >= 8 && minutes <= 12, `${minutes} minutes`);
});

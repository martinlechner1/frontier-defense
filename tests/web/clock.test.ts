import { assert, assertEquals } from "@std/assert";
import { createClock } from "../../src/web/clock.ts";

function stepsAt(framesPerSecond: number, seconds: number): number {
  const clock = createClock();
  let steps = clock.advance(0);
  for (let frame = 1; frame <= framesPerSecond * seconds; frame++) {
    steps += clock.advance(frame * 1000 / framesPerSecond);
  }
  return steps;
}

for (const rate of [30, 60, 120, 144]) {
  Deno.test(`10 seconds are 600 steps at ${rate} frames per second`, () => {
    const steps = stepsAt(rate, 10);
    assert(Math.abs(steps - 600) <= 1, `${steps} steps`);
  });
}

Deno.test("the first frame only starts the clock", () => {
  assertEquals(createClock().advance(123_456), 0);
});

Deno.test("after a long gap at most 0.25 seconds are made up", () => {
  const clock = createClock();
  clock.advance(0);
  assertEquals(clock.advance(60_000), 15);
  assert(clock.advance(60_016) <= 1);
});

Deno.test("the part of a step that has passed is between 0 and 1", () => {
  const clock = createClock();
  clock.advance(0);
  clock.advance(25);
  assertEquals(Math.round(clock.partOfStep * 100), 50);
});

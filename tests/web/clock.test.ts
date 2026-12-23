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

Deno.test("a paused clock runs no steps", () => {
  const clock = createClock();
  clock.advance(0);
  clock.pause();
  assertEquals(clock.isPaused, true);
  assertEquals([clock.advance(100), clock.advance(200)], [0, 0]);
});

Deno.test("after resuming, the time of the pause is not made up", () => {
  const clock = createClock();
  clock.advance(0);
  clock.pause();
  clock.advance(5000);
  clock.resume();
  assertEquals(clock.isPaused, false);
  assertEquals(clock.advance(5100), 0);
  assertEquals(clock.advance(5200), 6);
});

Deno.test("resuming a clock that is not paused changes nothing", () => {
  const clock = createClock();
  clock.advance(0);
  clock.resume();
  assertEquals(clock.advance(100), 6);
});

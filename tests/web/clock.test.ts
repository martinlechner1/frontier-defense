import { assert, assertEquals } from "@std/assert";
import { createClock, nextSpeed } from "../../src/web/clock.ts";

function stepsAt(framesPerSecond: number, seconds: number): number {
  const clock = createClock();
  let steps = clock.advance(0);
  for (let frame = 1; frame <= framesPerSecond * seconds; frame++) {
    steps += clock.advance(frame * 1000 / framesPerSecond);
  }
  return steps;
}

for (const rate of [30, 60, 120, 144]) {
  Deno.test(`10 seconds are 1200 steps at ${rate} frames per second`, () => {
    const steps = stepsAt(rate, 10);
    assert(Math.abs(steps - 1200) <= 1, `${steps} steps`);
  });
}

Deno.test("the first frame only starts the clock", () => {
  assertEquals(createClock().advance(123_456), 0);
});

Deno.test("after a long gap at most 0.25 seconds are made up", () => {
  const clock = createClock();
  clock.advance(0);
  assertEquals(clock.advance(60_000), 30);
  assert(clock.advance(60_016) <= 2);
});

Deno.test("the part of a step that has passed is between 0 and 1", () => {
  const clock = createClock();
  clock.advance(0);
  clock.advance(12.5);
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
  assertEquals(clock.advance(5200), 12);
});

Deno.test("resuming a clock that is not paused changes nothing", () => {
  const clock = createClock();
  clock.advance(0);
  clock.resume();
  assertEquals(clock.advance(100), 12);
});

Deno.test("at 2x and 4x speed, two and four times as many steps are due", () => {
  const clock = createClock();
  clock.speed = 2;
  clock.advance(0);
  assertEquals(clock.advance(100), 24);
  clock.speed = 4;
  assertEquals(clock.advance(200), 48);
  clock.speed = 1;
  assertEquals(clock.advance(300), 12);
});

Deno.test("switching the speed does not lose or add time", () => {
  const clock = createClock();
  clock.advance(0);
  clock.advance(12.5);
  const before = clock.partOfStep;
  clock.speed = 2;
  assertEquals(clock.partOfStep, before);
});

Deno.test("a pause keeps the speed", () => {
  const clock = createClock();
  clock.speed = 2;
  clock.advance(0);
  clock.pause();
  clock.resume();
  assertEquals(clock.speed, 2);
  clock.advance(1000);
  assertEquals(clock.advance(1100), 24);
});

Deno.test("the speed goes from 1x to 2x, 4x and back to 1x", () => {
  assertEquals([nextSpeed(1), nextSpeed(2), nextSpeed(4)], [2, 4, 1]);
});
